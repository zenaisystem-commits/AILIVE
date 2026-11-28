import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {cpSync,mkdtempSync,rmSync,existsSync,readFileSync,readdirSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import {createLiveDiagnostics} from './live-diagnostics.mjs';

const root=resolve(import.meta.dirname,'..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function launch(cwd,token,{mode='--legacy',environment={}}={}){
 const child=spawn('bash',['tools/commands/research-fixture.sh',mode],{cwd,env:{...process.env,
  ALW_AI_ENABLED:'0',ALW_SIM_TOKEN:token,ALW_SANDBOX_PORT:'0',ALW_AUTO_TICK_MS:'500',ALW_OPEN_BROWSER:'0',
  ALW_LOG_INTERVAL_SEC:'5',ALW_LOG_DIR:join(cwd,'logs'),ALW_WORLD_DB:'',...environment},stdio:['ignore','pipe','pipe']});
 let output='';let exited=false;
 const completion=new Promise(resolve=>child.on('close',(code,signal)=>{exited=true;resolve({code,signal,output})}));
 const capture=d=>output+=String(d);
 child.stdout.on('data',capture);child.stderr.on('data',capture);
 const ready=(async()=>{
  for(let i=0;i<140;i++){
   const found=output.match(/Oberflaeche: http:\/\/127\.0\.0\.1:(\d+)/);
   if(found)return Number(found[1]);
   if(exited)throw Error('Startup ended early: '+output.slice(-2000));
   await sleep(100);
  }
  throw Error('Startup timeout: '+output.slice(-2000));
 })();
 return {ready,completion,stop:async()=>{
  if(!exited)child.kill('SIGINT');
  return await completion;
 }};
}

test('diagnostics keep token out of logs, including console warnings',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-diag-unit-'));
 try{
  const token='private-test-token-1234567';
  const d=createLiveDiagnostics({root:dir,directory:join(dir,'logs'),token});
  d.write('TEST',{token});
  console.warn('Testwarnung mit geheimem Wert',token);
  d.close();
  const log=readFileSync(d.path,'utf8');
  assert.match(log,/SESSION_ENDED/);
  assert.match(log,/REDACTED/);
  assert.doesNotMatch(log,new RegExp(token));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Explicit legacy Mac start resumes the journal and the Radium preview uses its own world', {timeout:80_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-mac-live-'));
 const target=join(dir,'app');const token='top-secret-mac-demo-123';
 // Genuine extracted distribution layout, but no developer databases or credentials.
 cpSync(root,target,{recursive:true,filter:path=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|docs|frontend|backend|memory|data|test-reports|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,path))&&!path.endsWith('.env.local')});
 const db=join(target,'simulation','data','world.sqlite');
 const spawned=[];
 try{
  assert.equal(existsSync(db),false);
  const first=launch(target,token);spawned.push(first);
  const port=await first.ready;
  const url=`http://127.0.0.1:${port}`;
  const initial=await fetch(url+'/api/state').then(r=>r.json());
  assert.equal(initial.ok,true);
  assert.match(initial.world.house.layoutRevision,/P07/);
  const needPolicy=async base=>(await (await fetch(base+'/api/settlement/development',
   {headers:{Authorization:`Bearer ${token}`}})).json()).development.needDecisions;
  assert.equal((await needPolicy(url)).enabled,false,'P16 food and housing policies remain opt-in in the normal launcher');
  const dashboard=await fetch(url+'/').then(r=>r.text());
  assert.match(dashboard,/AI Living World/);
  assert.equal((await fetch(url+'/dashboard.js')).status,200);
  await sleep(2000);
  const after=await fetch(url+'/api/state').then(r=>r.json());
  assert.ok(after.world.simMinute>initial.world.simMinute,'automatic clock must actually advance');
  const done=await first.stop();
  assert.equal(done.code,0,done.output.slice(-1000));
  assert.equal(existsSync(db),true);
  const keyFile=join(target,'simulation','data','.alw-world-checkpoint.key');
  assert.equal(existsSync(keyFile),true,'persistent world must have its own external integrity key');
  const logFiles=readdirSync(join(target,'logs')).filter(x=>x.endsWith('.jsonl'));
  assert.equal(logFiles.length,1);
  const log=readFileSync(join(target,'logs',logFiles[0]),'utf8');
  assert.match(log,/WORLD_OPENING/);assert.match(log,/WORLD_OPENED/);
  assert.match(log,/SERVER_READY/);assert.match(log,/SAMPLE/);assert.match(log,/SESSION_ENDED/);
  assert.match(log,/WORLD_CHECKPOINT_SEALED/,'a clean stop must commit a checkpoint attestation');
  assert.match(log,/"kind":"PERFORMANCE"/, 'real simulated ticks have host-local profiling');
  assert.match(log,/"optionalTaskSelections":\{/, 'optional-task arbitration is measurable in live logs');
  assert.doesNotMatch(log,new RegExp(token));
  assert.match(done.output,/Diagnose-Log:/);

  const restart=launch(target,token);spawned.push(restart);
  const port2=await restart.ready;
  const resumed=await fetch(`http://127.0.0.1:${port2}/api/state`).then(r=>r.json());
  assert.equal((await needPolicy(`http://127.0.0.1:${port2}`)).enabled,false);
  assert.equal(resumed.world.id,after.world.id);
  assert.ok(resumed.world.simMinute>=after.world.simMinute,'same persistent journal, not a second world');
  assert.ok(resumed.world.version>=after.world.version);
  const second=await restart.stop();
  assert.equal(second.code,0,second.output.slice(-1000));
  assert.match(second.output,/Vorhandenen Spielstand fortsetzen/);
  const sessions=readdirSync(join(target,'logs')).filter(x=>x.endsWith('.jsonl'));
  assert.equal(sessions.length,2);
  const restartLog=readFileSync(join(target,'logs',sessions.find(x=>x!==logFiles[0])),'utf8');
  const reopened=restartLog.split('\n').filter(Boolean).map(row=>JSON.parse(row)).find(row=>row.kind==='WORLD_OPENED');
  assert.ok(reopened?.worldVersion>=initial.world.version);
  assert.ok(Number.isFinite(reopened?.elapsedMs)&&reopened.elapsedMs>=0);
  assert.doesNotMatch(restartLog,new RegExp(token));

  const beforePreview=readFileSync(db);
  const radium=launch(target,token,{mode:'--radium-preview',environment:{
   ALW_WORLD_DB:db,ALW_MAX_DAILY_RADIUM_DECISIONS:'0',RADIUM_API_KEY:''}});
  spawned.push(radium);
  const previewPort=await radium.ready;
  const preview=await fetch(`http://127.0.0.1:${previewPort}/api/state`).then(response=>response.json());
  assert.equal(preview.world.radiumPreview,true);
  assert.equal(preview.world.verificationRun,true);
  assert.equal((await radium.stop()).code,0);
  assert.deepEqual(readFileSync(db),beforePreview,'Radium preview cannot write to a configured regular save');
 }finally{for(const process of spawned)await process.stop();rmSync(dir,{recursive:true,force:true});}
});


test('Mac starter refuses tampered runtime without rewriting the release fingerprint or creating a world',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-start-guard-'));
 const target=join(dir,'app');
 try{
  cpSync(root,target,{recursive:true,filter:path=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|docs|frontend|backend|memory|data|test-reports|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,path))&&!path.endsWith('.env.local')});
  const fingerprint=join(target,'simulation','runtime-build-fingerprint.json');
  const before=readFileSync(fingerprint);
  appendFileSync(join(target,'simulation','dist','core','domain-v2.js'),'\n// deliberate tamper\n');
  const run=spawnSync('bash',['Starten.command','--run'],{cwd:target,encoding:'utf8',timeout:15000,
    env:{...process.env,ALW_AI_ENABLED:'0',ALW_WORLD_DB:'',ALW_OPEN_BROWSER:'0'}});
  assert.notEqual(run.status,0,run.stdout+run.stderr);
  assert.match(run.stdout+run.stderr,/BUILD_CHECK_FAILED|FEHLER: Quellcode und Runtime/);
  assert.deepEqual(readFileSync(fingerprint),before);
  assert.equal(existsSync(join(target,'simulation','data','world.sqlite')),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
