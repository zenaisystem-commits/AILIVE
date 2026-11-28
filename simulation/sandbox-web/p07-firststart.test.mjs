import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,readFileSync,writeFileSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {createSandboxServer} from './server.mjs';
import {acquireWorldWriter} from './world-writer.mjs';

const root=resolve(import.meta.dirname,'../..');
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
function launch(databaseFile,args=[],projectRoot=root){
 const child=spawn(process.execPath,['launcher.mjs',...args],{
  cwd:projectRoot,
  env:{...process.env,ALW_LOG_DIR:join(resolve(databaseFile,'..'),'logs'),ALW_WORLD_DB:databaseFile,ALW_SANDBOX_PORT:'0',ALW_AUTO_TICK_MS:'0',ALW_OPEN_BROWSER:'0',ALW_SIM_TOKEN:'local-test-token-123456789',ALW_API_KEY:'',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:''},
  stdio:['ignore','pipe','pipe']});
 let logs='',closed=false;
 const completion=new Promise(resolve=>child.on('close',(code,signal)=>{closed=true;resolve({code,signal,logs})}));
 child.stdout.on('data',data=>logs+=data.toString());
 child.stderr.on('data',data=>logs+=data.toString());
 const ready=new Promise((resolveReady,reject)=>{
  const match=()=>{
   const m=logs.match(/Oberflaeche: http:\/\/127\.0\.0\.1:(\d+)/);
   if(m){resolveReady(Number(m[1]));return true;}
   return false;
  };
  const onData=()=>match();
  child.stdout.on('data',onData);
  completion.then(result=>{if(!match())reject(Error(`Launcher exited before readiness: ${result.code}: ${result.logs.slice(0,1500)}`));});
 });
 ready.catch(()=>{}); // Expected failure launches are checked through completion instead.
 return {child,ready,completion,stop:async()=>{
  if(!closed)child.kill('SIGTERM');
  return await completion;
 }};
}
const get=async(port,path,auth=false)=>{
 const response=await fetch(`http://127.0.0.1:${port}${path}`,auth?{headers:{Authorization:'Bearer local-test-token-123456789'}}:{});
 return {status:response.status,data:await response.json()};
};

test('explicit P07 first start persists same journal across normal restart; never replaces existing DB', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p07-firststart-')),db=join(dir,'nested','world.sqlite');
 let first,second,third;
 try{
  first=launch(db,['--create-p07']);
  const port=await first.ready;
  const initial=await get(port,'/api/state');
  assert.equal(initial.data.world.layoutId,'P07');
  assert.equal(initial.data.world.verificationRun,false);
  assert.equal(existsSync(db),true);
  const resp=await fetch(`http://127.0.0.1:${port}/api/advance`,{
   method:'POST',headers:{Authorization:'Bearer local-test-token-123456789','Content-Type':'application/json'},
   body:JSON.stringify({minutes:5,expectedVersion:initial.data.world.version})});
  assert.equal(resp.status,200,JSON.stringify(await resp.json()));
  const before=await get(port,'/api/state');
  await first.stop();first=null;
  second=launch(db);
  const port2=await second.ready;
  const reopened=await get(port2,'/api/state');
  assert.equal(reopened.data.world.layoutId,'P07');
  assert.equal(reopened.data.world.version,before.data.world.version);
  assert.equal(reopened.data.world.simMinute,before.data.world.simMinute);
  await second.stop();second=null;
  const oldHash=hash(db);
  third=launch(db,['--create-p07']);
  const rejected=await third.completion;third=null;
  assert.equal(rejected.code,1);
  assert.match(rejected.logs,/WORLD_ALREADY_EXISTS/);
  assert.equal(hash(db),oldHash);
 }finally{
  for(const proc of [first,second,third])if(proc)await proc.stop();
  rmSync(dir,{recursive:true,force:true});
 }
});

test('existing P06 and preexisting files are refused byte-for-byte by P07 first start',{timeout:60000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p07-protect-'));
 try{
  const db=join(dir,'old-world.sqlite');
  const app=createSandboxServer({databaseFile:db,port:0,seed:17,token:'test-token-123456789'});
  await app.start();await app.stop();
  const before=hash(db),runner=launch(db,['--create-p07']);
  const result=await runner.completion;
  assert.equal(result.code,1);
  assert.match(result.logs,/WORLD_ALREADY_EXISTS/);
  assert.equal(hash(db),before);
  const blocked=join(dir,'already-present.sqlite');
  writeFileSync(blocked,'keep-me-safe');
  const original=hash(blocked);
  const runner2=launch(blocked,['--create-p07']);
  const result2=await runner2.completion;
  assert.equal(result2.code,1);
  assert.equal(hash(blocked),original);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('one operating lease protects the P07 save; a crashed writer requires verified manual recovery',{timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p07-writer-')),target=join(dir,'app'),db=join(dir,'world.sqlite');
 const lock=join(target,'.alpha-operation.lock');
 let first,second,blocked,reopened;
 try{
  // The crash intentionally leaves a project-wide lease behind. Never delete
  // the real project's lease: create a disposable project for this test.
  cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:\.ai-living-world|node_modules|logs|test-reports|data|\.git|\.alpha-operation.lock|\.alpha-releases)(?:\/|$)/.test(relative(root,p))&&!p.endsWith('.env.local')});
  first=launch(db,['--create-p07'],target);
  const port=await first.ready;
  const before=(await get(port,'/api/state')).data.world;
  const verified=await get(port,'/api/verify',true);assert.equal(verified.status,200);
  const proof=verified.data.verification;assert.ok(proof.stateHash);
  assert.equal(JSON.parse(readFileSync(join(lock,'owner.json'),'utf8')).pid,first.child.pid);
  second=launch(db,[],target);
  const rejected=await second.completion;
  assert.equal(rejected.code,1);
  assert.match(rejected.logs,/ALPHA_OPERATION_LOCKED/);
  first.child.kill('SIGKILL');
  assert.equal((await first.completion).signal,'SIGKILL');
  const saved=hash(db);
  blocked=launch(db,[],target);
  const refusal=await blocked.completion;
  assert.equal(refusal.code,1);
  assert.match(refusal.logs,/ALPHA_OPERATION_LOCKED/);
  assert.equal(hash(db),saved);
  // Only our reaped child owned this isolated lease. No production recovery
  // is automated, and the shared project lock is never touched.
  assert.equal(JSON.parse(readFileSync(join(lock,'owner.json'),'utf8')).pid,first.child.pid);
  assert.throws(()=>process.kill(first.child.pid,0),{code:'ESRCH'});
  rmSync(lock,{recursive:true});
  reopened=launch(db,[],target);
  const afterPort=await reopened.ready;
  const after=(await get(afterPort,'/api/state')).data.world;
  assert.equal(after.version,before.version);
  assert.equal(after.simMinute,before.simMinute);
  const afterVerified=await get(afterPort,'/api/verify',true);assert.equal(afterVerified.status,200);
  assert.deepEqual(afterVerified.data.verification,proof);
  assert.equal((await reopened.stop()).code,0);
  assert.equal(existsSync(lock),false);
 }finally{
  for(const child of [first,second,blocked,reopened])if(child)await child.stop();
  rmSync(dir,{recursive:true,force:true});
 }
});

test('SQLite writer reservation independently rejects a competing process and releases normally',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-p07-sqlite-lock-')),db=join(dir,'world.sqlite');
 const moduleUrl=new URL('./world-writer.mjs',import.meta.url).href;
 const script=`import {acquireWorldWriter} from ${JSON.stringify(moduleUrl)}; const lock=acquireWorldWriter(process.argv[1]); lock.release();`;
 const attempt=()=>spawnSync(process.execPath,['--input-type=module','-e',script,db],{encoding:'utf8',timeout:15000});
 let writer;
 try{
  writer=acquireWorldWriter(db);
  const blocked=attempt();assert.equal(blocked.status,1);assert.match(blocked.stderr,/WORLD_WRITER_IN_USE/);
  writer.release();writer=null;
  const allowed=attempt();assert.equal(allowed.status,0,allowed.stderr);
 }finally{writer?.release();rmSync(dir,{recursive:true,force:true});}
});


test('functional --create-world entrypoint uses the single canonical journal and refuses overwrite', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-one-world-create-')),db=join(dir,'world.sqlite');
 let app;
 try{
  app=launch(db,['--create-world']);
  const state=(await get(await app.ready,'/api/state')).data.world;
  assert.equal(state.id,'ai-living-world-main');
  assert.equal(state.layoutId,'P07','P07 is a persisted geometry schema, not a world identifier');
  await app.stop();app=null;
  const before=hash(db);
  app=launch(db,['--create-world']);
  const declined=await app.completion;app=null;
  assert.equal(declined.code,1);
  assert.match(declined.logs,/WORLD_ALREADY_EXISTS/);
  assert.equal(hash(db),before);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
