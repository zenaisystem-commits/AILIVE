#!/usr/bin/env node
/** Branch a test checkpoint into an isolated temporary SQLite copy; never edit the input. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {DatabaseSync,backup} from 'node:sqlite';
import {createSandboxServer} from '../sandbox-web/server.mjs';
const [source,seedArg='17',minutesArg='240']=process.argv.slice(2);
const seed=Number(seedArg),minutes=Number(minutesArg);
assert.ok(source&&Number.isSafeInteger(seed)&&seed>=0&&seed<=1000000&&Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=4320);
const dir=mkdtempSync(join(tmpdir(),'alw-water-recovery-')),databaseFile=join(dir,'world.sqlite');
const config={databaseFile,port:0,seed,layoutRevision:'P07',enableGovernance:true,autoDevelopment:true,foundingDraw:seed%6,verificationRun:true};
let app,elapsed=0;const samples=[];
function sample(w){const f=w.frame(),water=w.waterState(),care=w.careState(),p=w.propertyState();
 assert.equal(w.founderAuthorityState()?.ruleVersion,2);
 assert.equal(water.config.openingWater+water.recharged,water.waterAvailable+water.canisterWater+water.deposited);
 return {minute:f.simMinute,version:f.worldVersion,tank:care.waterRemaining,well:water.waterAvailable,carried:water.canisterWater,custody:p.items['water-canister'].location,task:water.task,block:water.block,candidates:water.candidates,relayCandidates:water.relayCandidates,deposited:water.deposited,waterHistory:water.history.slice(-12),handover:p.history.filter(h=>h.kind==='HANDOVER'&&h.itemId==='water-canister')};}
try{
 const input=new DatabaseSync(resolve(source),{readOnly:true});try{await backup(input,databaseFile);}finally{input.close();}
 app=createSandboxServer(config);const initial=app.world.verify();samples.push(sample(app.world));console.error(JSON.stringify(samples[0]));
 while(elapsed<minutes){const n=Math.min(30,minutes-elapsed);app.advance(n);elapsed+=n;samples.push(sample(app.world));console.error(JSON.stringify(samples.at(-1)));}
 const before=app.world.verify();await app.stop();app=null;app=createSandboxServer(config);const after=app.world.verify();assert.deepEqual(after,before);assert.deepEqual(sample(app.world),samples.at(-1));
 console.log(JSON.stringify({result:'PASS_INTEGRITY',seed,minutes,elapsed,initial,after,samples}));
}catch(e){console.log(JSON.stringify({result:'FAIL',seed,minutes,elapsed,error:String(e.stack??e),samples}));process.exitCode=1;}finally{try{if(app)await app.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
