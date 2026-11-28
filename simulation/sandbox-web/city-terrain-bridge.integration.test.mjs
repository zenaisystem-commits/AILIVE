import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {applyMapExpansion} from '../dist/core/domain-map-expansion.js';

const request=(port,path)=>fetch(`http://127.0.0.1:${port}${path}`,{headers:{Authorization:'Bearer city-terrain-operator-token'}});

test('city atelier proposes, but cannot build: canonical terrain expansion is explicit, replay-safe, navigable and repeatable',
 {timeout:60000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-city-terrain-')),databaseFile=join(dir,'world.sqlite');
 let app;
 try{
  const options={databaseFile,port:0,layoutRevision:'P07',token:'city-terrain-operator-token'};
  app=createSandboxServer(options);
  let port=await app.start();
  const initial=app.world.frame(),initialConstruction=app.world.constructionState();
  const preview=await (await request(port,'/api/city/terrain-preview?direction=south&seed=17')).json();
  assert.equal(preview.ok,true);assert.equal(preview.publication,'READ_ONLY_TERRAIN_NOT_BUILT');
  assert.equal(preview.proposal.status,'TERRAIN_PROPOSED_NOT_BUILT');
  assert.equal(preview.proposal.plan.buildings.length>0,true);
  assert.equal(app.world.frame().worldVersion,initial.worldVersion,'preview changed the authoritative world');
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  const p=app.proposeCityTerrain({direction:'south',seed:17,extent:28});
  assert.deepEqual(preview.proposal,p);
  const malicious=structuredClone(p);malicious.command.passages[0].x=12;
  assert.throws(()=>app.commitCityTerrain(malicious),/CITY_TERRAIN_PROPOSAL_TAMPERED/);
  assert.equal(app.world.frame().worldVersion,initial.worldVersion);
  const published=app.commitCityTerrain(p);
  assert.equal(published.terrain,'CANONICAL_MAP_EXPANDED');
  assert.equal(published.buildings,'NOT_BUILT');
  assert.equal(app.world.frame().worldVersion,initial.worldVersion+1);
  assert.throws(()=>app.commitCityTerrain(p),/CITY_TERRAIN_PROPOSAL_STALE/);
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  const firstCfg=app.world.localSpaceState().config;
  assert.deepEqual({width:firstCfg.width,height:firstCfg.height},{width:80,height:73});
  assert.ok(firstCfg.blocked.some(t=>t.x===50&&t.y===72),'new frontier must be sealed');
  const firstRoute=await (await request(port,`/api/route?personId=nora&x=${p.command.passages[0].x}&y=48&version=${app.world.frame().worldVersion}`)).json();
  assert.equal(firstRoute.route.status,'REACHABLE');
  // Cold restart *between* districts proves the new frontier exists in the
  // journal rather than depending on host-local proposal state.
  await app.stop();
  app=createSandboxServer(options);port=await app.start();
  assert.deepEqual(app.world.localSpaceState().config,firstCfg);
  const p2=app.proposeCityTerrain({direction:'east',seed:82,extent:28,style:'brick'});
  assert.deepEqual(p2.oldBounds,{width:80,height:73});
  assert.equal(app.commitCityTerrain(p2).terrain,'CANONICAL_MAP_EXPANDED');
  const finalCfg=app.world.localSpaceState().config;
  assert.deepEqual({width:finalCfg.width,height:finalCfg.height},{width:108,height:73});
  assert.ok(finalCfg.blocked.some(t=>t.x===107&&t.y===36));
  assert.ok(!finalCfg.blocked.some(t=>t.x===p2.command.passages[0].x&&t.y===p2.command.passages[0].y));
  const after=app.world.frame();
  assert.deepEqual(after.residents,initial.residents);
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  const result=await (await request(port,`/api/route?personId=nora&x=83&y=${p2.command.passages[0].y}&version=${after.worldVersion}`)).json();
  assert.equal(result.route.status,'REACHABLE');
  assert.ok(result.route.path.some(t=>t.x===p2.command.passages[0].x&&t.y===p2.command.passages[0].y));
  assert.throws(()=>app.proposeCityTerrain({direction:'east',extent:28}),/CITY_TERRAIN_REQUIRES_SECTOR_ENGINE/);
  assert.ok(app.world.verify());
  await app.stop();
  app=createSandboxServer(options);port=await app.start();
  assert.equal(app.world.frame().worldVersion,after.worldVersion);
  assert.deepEqual(app.world.localSpaceState().config,finalCfg);
  assert.deepEqual(app.world.constructionState(),initialConstruction);
  assert.ok(app.world.verify());
 }finally{await app?.stop();rmSync(dir,{recursive:true,force:true});}
});

test('city terrain rejects geometry that cannot be produced safely without granting construction rights',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  assert.throws(()=>app.proposeCityTerrain({direction:'west'}),/CITY_TERRAIN_OPTIONS_INVALID/);
  assert.throws(()=>app.proposeCityTerrain({extent:96}),/CITY_TERRAIN_REQUIRES_SECTOR_ENGINE/);
  assert.throws(()=>app.proposeCityTerrain({density:NaN}),/CITY_TERRAIN_OPTIONS_INVALID/);
  const cfg=app.world.localSpaceState().config;
  const p=app.proposeCityTerrain({direction:'east'});
  assert.deepEqual({width:cfg.width,height:cfg.height},{width:80,height:45});
  assert.equal(p.plan.status,'DESIGN_ONLY_NOT_BUILT');
  assert.equal(p.landRights,'NOT_ESTABLISHED');
  assert.equal(p.publicApproval,'NOT_ESTABLISHED');
  assert.equal(app.world.frame().worldVersion,p.expectedWorldVersion);
 }finally{await app.stop();}
});

test('historical V1 map events remain unsealed while new V2 events seal the frontier',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',layoutRevision:'P07'});
 try{
  const p=app.proposeCityTerrain({direction:'east',extent:28});
  const old=structuredClone(app.world.localSpaceState().config);
  const modern=structuredClone(old);
  applyMapExpansion(old,p.command); // historical V1 reducer semantics
  applyMapExpansion(modern,p.command,true); // versioned V2 reducer semantics
  assert.ok(!old.blocked.some(t=>t.x===107&&t.y===20));
  assert.ok(modern.blocked.some(t=>t.x===107&&t.y===20));
  assert.equal(old.width,modern.width);
  assert.equal(old.height,modern.height);
 }finally{await app.stop();}
});
