// Usage: node simulation/tests/benchmark-checkpoint-suffix.mjs /path/to/reference/AI_Living_World
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {WorldStore,digest} from '../adapters/sqlite.mjs';
const ref=process.argv[2];if(!ref)throw Error('Reference project root required');
const {WorldStore:Reference}=await import(pathToFileURL(resolve(ref,'simulation/adapters/sqlite.mjs')).href);
const dir=mkdtempSync(join(tmpdir(),'alw-suffix-bench-')),databaseFile=join(dir,'world.sqlite');
const key=Buffer.alloc(48,0x7b),opts={databaseFile,port:0,seed:17,layoutRevision:'P07'};
let app,writer,old,current;
try{
 app=createSandboxServer(opts);app.advance(2);await app.stop();app=null;
 writer=new WorldStore(databaseFile,{checkpointKey:key});const id=writer.db.prepare('SELECT world_id FROM worlds').get().world_id;
 const cp=writer.createVerifiedCheckpoint(id);writer.close();writer=null;
 app=createSandboxServer(opts);app.advance(30);await app.stop();app=null;
 old=new Reference(databaseFile,{checkpointKey:key});current=new WorldStore(databaseFile,{checkpointKey:key});
 const strict=current.verify(id),expected=old.restoreVerifiedCheckpoint(id),actual=current.restoreVerifiedCheckpoint(id);
 assert.deepEqual(actual,expected);assert.equal(digest(actual.state),strict.stateHash);assert.deepEqual(actual.state,current.load(id));
 const samples={before:[],after:[]};
 for(let i=0;i<7;i++)for(const name of i%2?['after','before']:['before','after']){
  const store=name==='before'?old:current,start=performance.now(),result=store.restoreVerifiedCheckpoint(id);
  samples[name].push(performance.now()-start);assert.deepEqual(result,expected);
 }
 const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
 console.log(JSON.stringify({node:process.version,seed:17,checkpointVersion:cp.seq,suffixEvents:actual.eventsReplayed,strict,samplesMs:samples,medianMs:{before:median(samples.before),after:median(samples.after)},identical:true},null,2));
}finally{if(app)await app.stop();for(const store of [writer,old,current])if(store)store.close();rmSync(dir,{recursive:true,force:true});}
