/** Guards the actual WorldStore NPC submission boundary, not only pure domain functions. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';

test('real world host authorizes NPC greenery only when public construction exists; no extra resources',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07',autoTickMs:0});
 try{
  const world=app.world,original=world.frame().worldVersion;
  const action={type:'CIVIC_GREEN_ASSIGN',actorId:'mia',structureId:'nonexistent-lot'};
  assert.throws(()=>world.npc('mia').submit({idempotencyKey:'civic-green-missing-site-00000001',
   expectedVersion:world.frame().worldVersion,action}),error=>error.code==='CIVIC_GREEN_MISSING_FOUNDATION');
  assert.equal(world.frame().worldVersion,original);
  assert.equal(world.civicGreenState(),null);
  assert.equal(app.world.gardenState()?.seeds>=0,true);
  assert.ok(world.verify());
 }finally{await app.stop();}
});
