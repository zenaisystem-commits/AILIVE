import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,existsSync,writeFileSync,readFileSync,cpSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {acquireOperation,joinOperation,operationEnvironment,operationTokenKey} from './operation-lock.mjs';
const root=resolve(import.meta.dirname,'..');
function fixture(t){const d=mkdtempSync(join(tmpdir(),'alw-operation-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;}
test('exclusive owner, delegated child, no release by child, stale token rejected',t=>{
 const dir=fixture(t),owner=acquireOperation(dir),env=operationEnvironment({},owner);
 assert.throws(()=>joinOperation(dir,{}),/ALPHA_OPERATION_LOCKED/);
 const child=joinOperation(dir,env);child();assert.ok(existsSync(join(dir,'.alpha-operation.lock','owner.json')));
 assert.throws(()=>joinOperation(dir,{[operationTokenKey]:'forged'}),/LEASE_INVALID/);
 owner();assert.throws(()=>joinOperation(dir,env),/LEASE_INVALID/);
 const next=joinOperation(dir,{});next();assert.ok(!existsSync(join(dir,'.alpha-operation.lock')));
});
test('lease with dead owner is refused and preserved',t=>{
 const dir=fixture(t),lease=acquireOperation(dir),file=join(dir,'.alpha-operation.lock','owner.json');
 const record=JSON.parse(readFileSync(file,'utf8'));record.pid=2147483647;writeFileSync(file,JSON.stringify(record));
 assert.throws(()=>joinOperation(dir,operationEnvironment({},lease)),/LEASE_INVALID/);assert.ok(existsSync(file));
});
test('public and direct world paths reject busy operation; engine CLI is no longer a start path',t=>{
 const dir=fixture(t),target=join(dir,'app');cpSync(root,target,{recursive:true,filter:p=>!/(?:^|\/)(?:data|logs|docs|node_modules|\.ai-living-world|\.alpha-operation.lock|\.alpha-releases|test-reports|__pycache__)(?:\/|$)/.test(relative(root,p))});
 const env={...process.env,ALW_OPEN_BROWSER:'0',ALW_SANDBOX_PORT:'0',ALW_WORLD_DB:'',GEMINI_API_KEY:'',RADIUM_API_KEY:''};delete env[operationTokenKey];
 const run=(cmd,args,extra={})=>spawnSync(cmd,args,{cwd:target,env:{...env,...extra},encoding:'utf8',timeout:10000});
 const owner=acquireOperation(target);
 try{
  for(const [cmd,args] of [[process.execPath,['launcher.mjs','--alpha']],[process.execPath,['tools/alpha-watchdog.mjs']],[process.execPath,['simulation/scripts/alpha-save-admin.mjs','backup']],['bash',['Starten.command','--run']],['bash',['Starten.command','--offline']],['bash',['tools/commands/research-fixture.sh','--legacy']]]){
   const r=run(cmd,args);assert.notEqual(r.status,0,r.stdout+r.stderr);assert.match(r.stderr,/ALPHA_OPERATION_LOCKED/);
  }
  const forged=run(process.execPath,['launcher.mjs','--alpha'],{[operationTokenKey]:'fake'});assert.match(forged.stderr,/LEASE_INVALID/);
  const direct=run(process.execPath,['simulation/sandbox-web/server.mjs']);assert.equal(direct.status,2);assert.match(direct.stderr,/DIRECT_ENGINE_START_DISABLED/);
  assert.ok(!existsSync(join(target,'simulation/data')));
 }finally{owner();}
 mkdirSync(join(target,'simulation/data'),{recursive:true});writeFileSync(join(target,'simulation/data/.restore-transaction.json'),'{}');
 const pending=run(process.execPath,['launcher.mjs','--alpha']);assert.notEqual(pending.status,0);assert.match(pending.stderr,/ALPHA_RESTORE_PENDING/);
 assert.ok(!existsSync(join(target,'simulation/data/alpha-home-v1')));assert.ok(!existsSync(join(target,'.alpha-operation.lock')));
});
