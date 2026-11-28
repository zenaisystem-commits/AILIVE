import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {cpSync,mkdtempSync,rmSync,existsSync,readFileSync,readdirSync,renameSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
const root=resolve(import.meta.dirname,'..'),token='alpha-local-test-0123456789';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function start(target,args=['--alpha'],extra={}){
 const child=spawn(process.execPath,args[0]==='--supervised-observe'?['tools/alpha-watchdog.mjs']:['launcher.mjs',...args],{cwd:target,env:{...process.env,ALW_WORLD_DB:'',ALW_SIM_TOKEN:token,ALW_OPEN_BROWSER:'0',ALW_SANDBOX_PORT:'0',ALW_AUTO_TICK_MS:'60000',ALW_AI_ENABLED:'1',GEMINI_API_KEY:'unused-test-key',...extra},stdio:['ignore','pipe','pipe']});
 let output='',exited=false;child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
 const completion=new Promise(r=>child.on('close',(code,signal)=>{exited=true;r({code,signal,output});}));
 return {completion,async ready(){for(let i=0;i<200;i++){const port=/Oberflaeche: http:\/\/127\.0\.0\.1:(\d+)/.exec(output);if(port)return 'http://127.0.0.1:'+port[1];if(exited)throw Error(output);await wait(100);}throw Error('ALPHA_START_TIMEOUT');},async stop(signal='SIGTERM'){if(!exited)child.kill(signal);return completion;}};
}
async function request(base,path,body,auth=true){const res=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(auth?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,data:await res.json()};}
test('real alpha launch, isolated persistent profile, authenticated inspector, crash after commit, restart and verified backup restore', {timeout:90_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-alpha-launch-')),target=join(dir,'app'),processes=[];
 try{
  cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|docs|data|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
  const {alphaManifest,alphaMarkerName}=await import('../simulation/sandbox-web/alpha-home-save.mjs');const incomplete=join(target,'simulation/data/alpha-home-v1');mkdirSync(incomplete,{recursive:true});writeFileSync(join(incomplete,alphaMarkerName),JSON.stringify(alphaManifest()));
  const first=start(target);processes.push(first);const base=await first.ready();
  const state=()=>request(base,'/api/state').then(r=>r.data);
  const initial=await state();assert.equal(initial.world.alphaHomeProfile,'ALPHA_HOME_V1');assert.equal(initial.world.residents.length,6);assert.equal(initial.world.governance,null);assert.equal(initial.world.ai.mindActive,false);
  assert.deepEqual(initial.world.garden.plots.map(p=>p.cropCycle),['adaptive','adaptive']);
  assert.deepEqual(initial.world.garden.advanced,{jobs:[],seedStock:{lettuce:1,radish:1,carrot:1}});assert.equal(initial.world.freeSeeds,6);assert.equal(initial.world.genericSeeds,3);
  assert.equal(initial.world.maintenance.tools.length,5);assert.equal(initial.world.maintenance.materials.length,4);
  assert.deepEqual(initial.world.garden.produce,{});assert.deepEqual(initial.world.produceStock,[]);
  assert.ok(initial.world.gardenPlants.every(p=>p.plantedAt===null));
  assert.ok(initial.world.gardenPlants.every(p=>p.plantedAt===null&&p.progress===0));
  assert.equal((await fetch(base+'/render/crop-art.mjs')).status,200);
  assert.equal((await request(base,'/api/alpha/resident?personId=nora',undefined,false)).status,401);
  const own=await request(base,'/api/alpha/resident?personId=nora');assert.equal(own.status,200);assert.equal(own.data.personId,'nora');assert.equal(Object.keys(own.data.interests).length,4);
  assert.ok(own.data.activity);assert.equal(own.data.relationships.length,5);assert.ok(own.data.relationships.every(r=>r.partnerId!=='nora'));assert.ok(Array.isArray(own.data.contacts));assert.ok(Array.isArray(own.data.outcomes));
  const tim=await request(base,'/api/alpha/resident?personId=tim');assert.equal(tim.data.personId,'tim');assert.ok(tim.data.relationships.every(r=>r.partnerId!=='tim'));assert.ok(!('ownerId' in tim.data.relationships[0]));
  assert.equal((await request(base,'/api/alpha/resident?personId=unknown')).status,404);
  assert.equal((await request(base,'/api/clock',{running:false})).status,200);
  assert.equal((await request(base,'/api/advance',{minutes:10,expectedVersion:initial.world.version})).status,200);
  const before=await state(),proof=(await request(base,'/api/verify')).data.verification;
  assert.equal(before.world.simMinute,initial.world.simMinute+10);
  const db=join(target,'simulation','data','alpha-home-v1','world.sqlite');assert.ok(existsSync(db));assert.ok(!existsSync(join(target,'simulation','data','world.sqlite')));
  const second=start(target);processes.push(second);const duplicate=await second.completion;assert.notEqual(duplicate.code,0);assert.match(duplicate.output,/ALPHA_OPERATION_LOCKED/);
  const directAdmin=spawnSync(process.execPath,['simulation/scripts/alpha-save-admin.mjs','backup'],{cwd:target,encoding:'utf8'});assert.notEqual(directAdmin.status,0);assert.match(directAdmin.stderr,/ALPHA_OPERATION_LOCKED/);
  assert.equal((await first.stop('SIGKILL')).signal,'SIGKILL');
  // In production the user must inspect all processes before removing a stale lease.
  // Here we know the only direct child has been reaped (no sidecar).
  const lockedAfterCrash=await start(target).completion;assert.match(lockedAfterCrash.output,/ALPHA_OPERATION_LOCKED/);
  rmSync(join(target,'.alpha-operation.lock'),{recursive:true});
  const resume=start(target);processes.push(resume);const base2=await resume.ready();
  const after=(await request(base2,'/api/state')).data;
  assert.deepEqual(after.world.maintenance,before.world.maintenance);assert.deepEqual(after.world.garden.advanced,before.world.garden.advanced);assert.deepEqual(after.world.garden.produce,before.world.garden.produce);assert.equal(after.world.version,before.world.version);assert.equal(after.world.simMinute,before.world.simMinute);assert.deepEqual((await request(base2,'/api/verify')).data.verification,proof);
  assert.equal((await resume.stop()).code,0);
  const legacy=start(target,['--start'],{ALW_WORLD_DB:db});processes.push(legacy);const refused=await legacy.completion;assert.notEqual(refused.code,0);assert.match(refused.output,/ALPHA_SAVE_REQUIRES_ALPHA_LAUNCHER/);
  assert.ok(readFileSync(join(target,'simulation','data','alpha-home-v1','alpha-home-profile.json'),'utf8').includes('ALPHA_HOME_V1'));
  const admin=(...args)=>spawnSync('bash',['Starten.command','--'+args[0],...args.slice(1)],{cwd:target,encoding:'utf8',timeout:30000});
  const backup=admin('backup');assert.equal(backup.status,0,backup.stderr);const data=join(target,'simulation','data');
  const [name]=readdirSync(join(data,'alpha-backups'));assert.ok(name);assert.match(name,/^backup-/);assert.equal(readdirSync(join(data,'alpha-backups')).length,1);
  const refusedRestore=admin('restore',name);assert.notEqual(refusedRestore.status,0);assert.match(refusedRestore.stderr,/ALPHA_RESTORE_TARGET_EXISTS/);
  const active=join(data,'alpha-home-v1');renameSync(active,join(data,'alpha-old-test'));
  const manifest=join(data,'alpha-backups',name,'backup-manifest.json'),savedManifest=readFileSync(manifest);
  writeFileSync(manifest,JSON.stringify({...JSON.parse(savedManifest),digest:'0'.repeat(64)}));
  const tampered=admin('restore',name);assert.notEqual(tampered.status,0);assert.match(tampered.stderr,/ALPHA_BACKUP_DIGEST_MISMATCH/);assert.ok(!existsSync(active));
  writeFileSync(manifest,savedManifest);
  const m=JSON.parse(savedManifest);assert.equal(m.format,2);assert.equal(Object.keys(m.files).length,3);
  const keyPath=join(data,'alpha-backups',name,'.alw-world-checkpoint.key'),originalKey=readFileSync(keyPath);const changedKey=Buffer.from(originalKey);changedKey[0]^=1;writeFileSync(keyPath,changedKey);
  const badKey=admin('restore',name);assert.notEqual(badKey.status,0);assert.match(badKey.stderr,/ALPHA_BACKUP_DIGEST_MISMATCH/);assert.ok(!existsSync(active));assert.ok(!readdirSync(data).some(n=>n.startsWith('.restore-pending-')));writeFileSync(keyPath,originalKey);
  const restored=admin('restore',name);assert.equal(restored.status,0,restored.stderr);
  // Historical v1 backups remain restorable; the existing proof is still required.
  renameSync(active,join(data,'alpha-restored-v2'));const legacyManifest={...m,format:1};delete legacyManifest.files;writeFileSync(manifest,JSON.stringify(legacyManifest));const legacyRestore=admin('restore',name);assert.equal(legacyRestore.status,0,legacyRestore.stderr);writeFileSync(manifest,savedManifest);
  // Simulated interruption at the two filesystem commit boundaries.
  const journal=join(data,'.restore-transaction.json'),stage=join(data,'.restore-pending-ABC123'),preserved='alpha-preserved-2026-11-25T00-00-00-000Z-12345678-1234-1234-1234-123456789abc';
  mkdirSync(stage);for(const n of Object.keys(m.files))cpSync(join(data,'alpha-backups',name,n),join(stage,n));
  writeFileSync(journal,JSON.stringify({schema:1,backup:name,stage:'.restore-pending-ABC123',preserved,hashes:m.files}));
  renameSync(active,join(data,preserved));const blocked=admin('offline');assert.notEqual(blocked.status,0);assert.match(blocked.stderr,/ALPHA_RESTORE_PENDING/);assert.ok(!existsSync(active));
  const badStage=join(stage,'world.sqlite'),originalStage=readFileSync(badStage);writeFileSync(badStage,'bad');assert.notEqual(admin('finish-restore').status,0);assert.ok(!existsSync(active));assert.ok(existsSync(journal));writeFileSync(badStage,originalStage);
  const continued=admin('finish-restore');assert.equal(continued.status,0,continued.stderr);assert.ok(existsSync(join(data,preserved)));assert.ok(!existsSync(journal));assert.ok(readFileSync(join(active,'world.sqlite')).equals(originalStage));
  writeFileSync(journal,JSON.stringify({schema:1,backup:name,stage:'.restore-pending-ABC123',preserved,hashes:m.files}));const committed=admin('finish-restore');assert.equal(committed.status,0,committed.stderr);assert.ok(!existsSync(journal));
  const next=start(target);processes.push(next);const base3=await next.ready();assert.deepEqual((await request(base3,'/api/verify')).data.verification,proof);assert.equal((await next.stop()).code,0);
 }finally{for(const p of processes)await p.stop();rmSync(dir,{recursive:true,force:true});}
});

test('unassisted observation launcher advances automatically, blocks HTTP writes and persists a restartable journal', {timeout:90_000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-alpha-observe-')),target=join(dir,'app'),processes=[];
 try{
  cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|docs|data|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
  const first=start(target,['--supervised-observe'],{ALW_AUTO_TICK_MS:'100'});processes.push(first);const base=await first.ready();
  const initial=(await request(base,'/api/state')).data;assert.equal(initial.clock.observationOnly,true);assert.equal(initial.world.residents.length,6);
  for(const [path,body] of [['/api/clock',{running:false}],['/api/advance',{minutes:1}],['/api/cognition/heartbeat',{active:true}],['/api/local/move',{}]]){const r=await request(base,path,body);assert.equal(r.status,403);assert.equal(r.data.error,'OBSERVATION_READ_ONLY');}
  await wait(5600);const progress=(await request(base,'/api/state')).data;assert.ok(progress.world.simMinute>initial.world.simMinute);
  assert.equal((await first.stop()).code,0);
  const watchdogParent=join(target,'logs','alpha-watchdog');const [watchdogRun]=readdirSync(watchdogParent);const watchdogRecords=readFileSync(join(watchdogParent,watchdogRun,'watchdog.jsonl'),'utf8').trim().split('\n').map(JSON.parse);assert.ok(watchdogRecords.some(r=>r.kind==='HEARTBEAT'));assert.equal(watchdogRecords.at(-1).reason,'OPERATOR_STOP');assert.equal(watchdogRecords.at(-1).clean,true);
  const parent=join(target,'logs','alpha-observation');const runs=readdirSync(parent);assert.equal(runs.length,1);
  const {summarizeObservation}=await import('./alpha-observation-report.mjs');const evidence=await summarizeObservation(join(parent,runs[0]));assert.equal(evidence.status,'CLOSED');assert.ok(evidence.samples>=3);assert.ok(evidence.endMinute>=progress.world.simMinute);assert.equal(Object.keys(evidence.residents).length,6);
  const auto=JSON.parse(readFileSync(join(watchdogParent,watchdogRun,'abschluss.json'),'utf8'));assert.equal(auto.supervisor.clean,true);assert.deepEqual(auto.observation,evidence);assert.equal(auto.supervisor.finalState.minute,evidence.endMinute);assert.equal(auto.supervisor.finalState.version,evidence.endVersion);assert.equal(auto.supervisor.finalState.checkpointVersion,evidence.endVersion);const status=JSON.parse(readFileSync(join(watchdogParent,watchdogRun,'status.json'),'utf8'));assert.equal(status.phase,'ended');assert.equal(status.clean,true);
  const resume=start(target);processes.push(resume);const resumed=await resume.ready();const state=(await request(resumed,'/api/state')).data;assert.equal(state.world.simMinute,evidence.endMinute);assert.equal(state.world.version,evidence.endVersion);const proof=(await request(resumed,'/api/verify')).data.verification;assert.ok(proof);assert.equal((await resume.stop()).code,0);
  renameSync(join(target,'simulation','data','alpha-home-v1'),join(target,'simulation','data','observed-test'));
  const reference=start(target);processes.push(reference);const referenceBase=await reference.ready();const refInitial=(await request(referenceBase,'/api/state')).data;
  assert.equal(refInitial.world.simMinute,evidence.startMinute);assert.equal((await request(referenceBase,'/api/clock',{running:false})).status,200);
  let remaining=evidence.endMinute-evidence.startMinute;while(remaining>0){const state=(await request(referenceBase,'/api/state')).data;const minutes=Math.min(remaining,30);assert.equal((await request(referenceBase,'/api/advance',{minutes,expectedVersion:state.world.version})).status,200);remaining-=minutes;}
  assert.deepEqual((await request(referenceBase,'/api/verify')).data.verification,proof);assert.equal((await reference.stop()).code,0);
 }finally{for(const p of processes)await p.stop();rmSync(dir,{recursive:true,force:true});}
});

test('external watchdog stops a genuinely frozen Alpha process and preserves committed world', {timeout:60_000,skip:process.platform==='win32'},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-alpha-freeze-')),target=join(dir,'app'),processes=[];
 let supervisor,pid;
 try{
  cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|docs|data|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
  writeFileSync(join(target,'watchdog-test-entry.mjs'),`import {supervise} from './tools/alpha-watchdog.mjs';const result=await supervise({root:process.cwd(),startupMs:15000,heartbeatMs:7500,progressMs:20000,killGraceMs:250,pollMs:50});process.exitCode=result.code;`);
  supervisor=spawn(process.execPath,['watchdog-test-entry.mjs'],{cwd:target,env:{...process.env,ALW_WORLD_DB:'',ALW_SIM_TOKEN:token,ALW_OPEN_BROWSER:'0',ALW_SANDBOX_PORT:'0',ALW_AUTO_TICK_MS:'100',ALW_ALPHA_DEVELOPER:'1',RADIUM_API_KEY:''},stdio:['ignore','pipe','pipe']});
  let output='';supervisor.stdout.on('data',d=>output+=d);supervisor.stderr.on('data',d=>output+=d);
  const completion=new Promise(r=>supervisor.once('close',(code,signal)=>r({code,signal})));
  let port;for(let i=0;i<200&&!port;i++){port=/Oberflaeche: http:\/\/127\.0\.0\.1:(\d+)/.exec(output)?.[1];if(!port)await wait(50);}assert.ok(port,output);
  const watchdogParent=join(target,'logs','alpha-watchdog'),[run]=readdirSync(watchdogParent),log=join(watchdogParent,run,'watchdog.jsonl');
  const records=()=>readFileSync(log,'utf8').trim().split('\n').map(JSON.parse);pid=records().find(r=>r.kind==='CHILD_STARTED').pid;assert.ok(pid);
  await wait(1000);const before=(await request('http://127.0.0.1:'+port,'/api/state')).data;assert.ok(before.world.simMinute>480);
  process.kill(pid,'SIGSTOP');const stopped=await completion;assert.equal(stopped.code,1);
  const end=records().at(-1);assert.equal(end.reason,'HEARTBEAT_TIMEOUT');assert.equal(end.signal,'SIGKILL');pid=null;
  const auto=JSON.parse(readFileSync(join(watchdogParent,run,'abschluss.json'),'utf8'));assert.equal(auto.supervisor.reason,'HEARTBEAT_TIMEOUT');assert.equal(auto.supervisor.clean,false);assert.equal(auto.observation.status,'PARTIAL_OR_ERROR');
  const dev=JSON.parse(readFileSync(join(watchdogParent,run,'developer','HEARTBEAT_TIMEOUT.json'),'utf8'));assert.equal(dev.status,'NO_RADIUM_KEY');assert.equal(dev.event.code,'HEARTBEAT_TIMEOUT');
  const resume=start(target);processes.push(resume);const base=await resume.ready();const after=(await request(base,'/api/state')).data;assert.ok(after.world.version>=before.world.version);assert.ok(after.world.simMinute>=before.world.simMinute);assert.ok((await request(base,'/api/verify')).data.verification);assert.equal((await resume.stop()).code,0);
 }finally{if(pid)try{process.kill(pid,'SIGKILL');}catch{}if(supervisor&&supervisor.exitCode===null&&supervisor.signalCode===null)supervisor.kill('SIGKILL');for(const p of processes)await p.stop();rmSync(dir,{recursive:true,force:true});}
});
