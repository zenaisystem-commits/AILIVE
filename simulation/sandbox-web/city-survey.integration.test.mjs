import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
const tok='city-survey-test-token';
const get=(port,path)=>fetch(`http://127.0.0.1:${port}${path}`);

test('surveyed lots are authoritative, journaled, restart-safe, yet never built or assigned rights', {timeout:60000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-city-survey-'));
 const options={databaseFile:join(dir,'world.sqlite'),port:0,layoutRevision:'P07',token:tok};
 let app;
 try{
  app=createSandboxServer(options);let port=await app.start();
  const first=app.world.frame(),initialConstruction=app.world.constructionState();
  const original=await (await get(port,'/api/city/surveys')).json();
  assert.equal(original.publication,'READ_ONLY_SURVEYS_NOT_BUILDINGS');
  assert.deepEqual(original.ledger,{schemaVersion:1,districts:{}});
  assert.equal(app.world.frame().worldVersion,first.worldVersion);
  const proposal=app.proposeCityTerrain({direction:'south',extent:28,seed:17});
  assert.equal(app.commitCityTerrain(proposal).terrain,'CANONICAL_MAP_EXPANDED');
  const beforeSurvey=app.world.frame().worldVersion;
  const malicious=structuredClone(proposal);malicious.plan.parcels[0].w++;
  assert.throws(()=>app.registerCityTerrainSurvey(malicious),/CITY_SURVEY_DESIGN_TAMPERED/);
  assert.equal(app.world.frame().worldVersion,beforeSurvey);
  assert.ok(app.registerCityTerrainSurvey(proposal));
  const surveyed=app.world.citySurveyState();
  const d=surveyed.districts[proposal.plan.id];
  assert.equal(d.status,'SURVEY_ONLY');assert.equal(d.landRights,'UNASSIGNED');
  assert.equal(d.approval,'NOT_REQUESTED');assert.equal(d.buildings,'NOT_BUILT');
  assert.deepEqual(d.bounds,{x:0,y:45,w:80,h:28});
  assert.equal(d.parcels.length,proposal.plan.parcels.length);
  assert.equal(d.parcels.some(p=>p.type==='building'),true);
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  assert.throws(()=>app.registerCityTerrainSurvey(proposal),/CITY_SURVEY_WORLD_VERSION_CHANGED/);
  const version=app.world.frame().worldVersion;
  assert.throws(()=>app.world.surveyCityDistrict({idempotencyKey:'city-survey-aaaaaaaaaaaaaaaaaaaaaaaa',expectedVersion:version,
   districtId:'forged-lot',designHash:'aaaaaaaaaaaaaaaaaaaaaaaa',bounds:{x:8,y:8,w:28,h:28},
   parcels:[{id:'taken-1',type:'building',x:10,y:10,w:10,h:10}]}),e=>e.code==='CITY_SURVEY_INVALID');
  assert.equal(app.world.frame().worldVersion,version);
  const viaHttp=await (await get(port,'/api/city/surveys')).json();
  assert.deepEqual(viaHttp.ledger,surveyed);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/city/surveys`,{method:'POST',headers:{Authorization:`Bearer ${tok}`}})).status,404);
  assert.ok(app.world.verify());
  await app.stop();app=createSandboxServer(options);port=await app.start();
  assert.deepEqual(app.world.citySurveyState(),surveyed);
  assert.ok(app.world.verify());
  const east=app.proposeCityTerrain({direction:'east',extent:28,seed:87,style:'brick'});
  app.commitCityTerrain(east);app.registerCityTerrainSurvey(east);
  const districts=Object.values(app.world.citySurveyState().districts);
  assert.equal(districts.length,2);assert.notEqual(districts[0].districtId,districts[1].districtId);
  assert.ok(app.world.verify());
  await app.stop();app=createSandboxServer(options);port=await app.start();
  assert.deepEqual(Object.keys(app.world.citySurveyState().districts).length,2);
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  assert.ok(app.world.verify());
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});

test('survey registration rejects stale, forged and altered proposals',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  const p=app.proposeCityTerrain({direction:'south',extent:28});
  assert.throws(()=>app.registerCityTerrainSurvey(p),/CITY_SURVEY_WORLD_VERSION_CHANGED/);
  app.commitCityTerrain(p);
  for(const change of [x=>x.designHash='f'.repeat(24),x=>x.command.contextId='house',x=>x.command.passages.push({x:3,y:44})]){
   const altered=structuredClone(p);change(altered);
   assert.throws(()=>app.registerCityTerrainSurvey(altered),/CITY_SURVEY_PROPOSAL_TAMPERED/);
  }
 }finally{await app.stop();}
});
