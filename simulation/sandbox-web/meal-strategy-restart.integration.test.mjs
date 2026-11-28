import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';

// This covers real P07 host startup/ticks and cold SQLite restore with A5 on.
// The deterministic physical-meal test in meal-strategy-learning.test.mjs
// covers the strategy switch itself; this test does not invent EAT history.
test('A5 opt-in does not change persisted memory schema; world reopens with identical state', {timeout:90_000},async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-meal-strategy-restart-'));
 const db=join(root,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile:db,port:0,layoutRevision:'P07',seed:17,enableMealLearning:true});
  app.advance(12);
  const before={frame:app.world.frame(),life:app.world.lifeState(),verification:app.world.verify()};
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,port:0,layoutRevision:'P07',seed:17,enableMealLearning:true});
  assert.deepEqual(app.world.frame(),before.frame);
  assert.deepEqual(app.world.lifeState(),before.life);
  assert.deepEqual(app.world.verify(),before.verification);
  await app.stop();app=null;
  // Reopening without opt-in must not require memory migration or rewriting.
  app=createSandboxServer({databaseFile:db,port:0,layoutRevision:'P07',seed:17,enableMealLearning:false});
  assert.deepEqual(app.world.lifeState(),before.life);
 }finally{if(app)await app.stop();rmSync(root,{recursive:true,force:true});}
});
