import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from './server.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';

const token='frame-cache-regression-123456789';

test('verified frame cache is detached per caller and invalidated by each committed world version',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07',token});
 try{
  const first=app.world.frame(),second=app.world.frame();
  assert.deepEqual(first,second);
  first.residents[0].name='MUTATED BY CALLER';
  first.localDoors=Object.assign(first.localDoors??{}, {example:false});
  assert.deepEqual(app.world.frame(),second,'one caller cannot corrupt a reused public projection');
  app.advance(2);
  const after=app.world.frame();
  assert.equal(after.simMinute,second.simMinute+2);
  assert.ok(after.worldVersion>second.worldVersion);
  assert.notDeepEqual(after,second,'new journal events invalidate the cached version');
  assert.deepEqual(app.world.frame(),after);
 }finally{await app.stop();}
});

test('same-version out-of-band JSON corruption is never concealed by the frame cache',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-frame-cache-'));
 const databaseFile=join(dir,'world.sqlite');
 let app;
 try{
  app=createSandboxServer({databaseFile,port:0,layoutRevision:'P07',token});
  app.world.frame(); app.world.frame();
  const other=new DatabaseSync(databaseFile);
  try{
   other.prepare('UPDATE worlds SET state_json=? WHERE world_id=?').run('{}','ai-living-world-main');
  }finally{other.close();}
  assert.throws(()=>app.world.frame(),/CORRUPT_STATE|Projection corrupted/);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('trusted mutable load is a detached clone of the validated read-only projection',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-load-cache-'));
 const databaseFile=join(dir,'world.sqlite');
 const app=createSandboxServer({databaseFile,port:0,layoutRevision:'P07',token});
 let peer;
 try{
  const {WorldStore}=await import('../adapters/sqlite.mjs');
  peer=new WorldStore(databaseFile);
  const read=peer.readProjection('ai-living-world-main');
  const first=peer.load('ai-living-world-main');
  first.scheduler.processedTasks=-42;
  first.people.nora.name='OVERRIDE';
  const second=peer.load('ai-living-world-main');
  assert.equal(second.scheduler.processedTasks,read.scheduler.processedTasks);
  assert.equal(second.people.nora.name,read.people.nora.name);
  assert.ok(Object.isFrozen(read));
  assert.deepEqual(peer.readProjection('ai-living-world-main'),read);
 }finally{peer?.close();await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('a writer-scoped projection sees new commits and discards state on outer rollback',()=>{
 const core=createLivingCore();
 try{
  const world=core.createWorld(makeHouseSeed(17,'everyday',4,3,'P07'));
  const initial=world.frame();
  const advance=()=>world.advance({expectedVersion:initial.worldVersion,minutes:1,
   idempotencyKey:'frame-cache-rollback-minute'},{includeSnapshot:false});
  assert.throws(()=>core.runHostTransaction(()=>{
   assert.deepEqual(world.frame(),initial);
   advance();
   assert.equal(world.frame().simMinute,initial.simMinute+1);
   throw new Error('rollback test minute');
  }),/rollback test minute/);
  assert.deepEqual(world.frame(),initial);
  core.runHostTransaction(advance);
  assert.equal(world.frame().simMinute,initial.simMinute+1);
  assert.ok(world.verify().stateHash);
 }finally{core.close();}
});
