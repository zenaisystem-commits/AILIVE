import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {projectGardenCycleEvidence} from './garden-cycle-evidence.mjs';

const token='garden-cycle-proof-test-token-1234';
const make=opts=>createSandboxServer({port:0,token,layoutRevision:'P07',seed:17,...opts});

const endpoint=(port,version)=>`http://127.0.0.1:${port}/api/garden/cycles?expectedVersion=${version}`;

test('garden evidence endpoint rejects unauthenticated and stale observations',async()=>{
 const app=make();const port=await app.start();
 try{
  const version=app.world.frame().worldVersion;
  assert.equal((await fetch(endpoint(port,version))).status,401);
  const before=app.world.verify();
  const response=await fetch(endpoint(port,version),{headers:{Authorization:`Bearer ${token}`}});
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.worldVersion,version);
  assert.equal(data.gardenCycle.completedCycles,0);
  assert.equal(data.gardenCycle.cycles.length,0);
  assert.deepEqual(data.gardenCycle,
   projectGardenCycleEvidence(app.world.gardenState(),app.world.frame().simMinute));
  assert.equal((await fetch(endpoint(port,version+1),{headers:{Authorization:`Bearer ${token}`}})).status,409);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/garden/cycles`,{headers:{Authorization:`Bearer ${token}`}})).status,400);
  assert.deepEqual(app.world.verify(),before,'observation is completely read-only');
 }finally{await app.stop();}
});

test('autonomous planting is observable in a persisted P07 world but not claimed as harvest',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-garden-cycle-integration-'));
 const config={databaseFile:join(dir,'world.sqlite'),goalPilotPersonId:'mia',goalPilotGoalId:'CULTIVATE'};
 let app;
 try{
  app=make(config);app.advance(255);
  const garden=app.world.gardenState();
  assert.ok(garden.records.some(r=>r.type==='PLANTED'),'real seed-using planting receipt expected');
  const evidence=projectGardenCycleEvidence(garden,app.world.frame().simMinute);
  assert.equal(evidence.completedCycles,0,'planted is never a fabricated delivered harvest');
  assert.ok(evidence.cycles.some(c=>c.plantedAt!==null));
  const proof=app.world.verify();
  await app.stop();app=null;
  app=make(config);
  assert.deepEqual(app.world.verify(),proof,'cold reopen must preserve journal');
  assert.deepEqual(projectGardenCycleEvidence(app.world.gardenState(),app.world.frame().simMinute),evidence,
   'the personal project trace must be reconstructed identically');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
