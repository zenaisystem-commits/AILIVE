import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';

test('the map accepts host-supplied bounds and a passage, without adding objects or lots',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'alw-map-expansion-'));
 const token='map-expansion-test-token';
 const options={databaseFile:join(directory,'world.sqlite'),layoutRevision:'P07',port:0,token};
 let app,port;
 const request=path=>fetch(`http://127.0.0.1:${port}${path}`,{headers:{Authorization:`Bearer ${token}`,Connection:'close'}});
 const state=async()=>(await (await request('/api/state')).json()).world;
 try{
  app=createSandboxServer(options);port=await app.start();
  const before=await state();
  const {width,height}=before.localLayout;
  const passage={x:width-1,y:38};
  const command={width:width+5,height:height+4,contextId:'park',passages:[passage],
   idempotencyKey:'map-expand-neutral-fixture',expectedVersion:before.version};
  assert.doesNotMatch(await (await request('/')).text(),/Quartier|togglePlots|districtPanel/);
  assert.equal((await request('/api/settlement/districts')).status,404);
  assert.throws(()=>app.expandMap({...command,width:width-1}),/Invalid map bounds/);
  assert.throws(()=>app.expandMap({...command,passages:[{x:8,y:15}]}),/Invalid map bounds/);
  assert.throws(()=>app.expandMap({...command,expectedVersion:before.version-1}),/Version mismatch/);
  assert.equal((await state()).version,before.version);
  app.expandMap(command);
  assert.equal(app.expandMap(command).duplicate,true);
  const after=await state();
  assert.equal(after.version,before.version+1);
  assert.equal(after.localLayout.width,command.width);
  assert.equal(after.localLayout.height,command.height);
  assert.deepEqual(after.residents,before.residents);
  for(const key of ['points','structures','furniture','roads','buildings'])assert.deepEqual(after.localLayout[key],before.localLayout[key]);
  assert.deepEqual(after.house.construction.parcels,before.house.construction.parcels);
  const route=await (await request(`/api/route?personId=nora&x=${width+1}&y=${passage.y}&version=${after.version}`)).json();
  assert.equal(route.route.status,'REACHABLE');
  assert.ok(route.route.path.some(point=>point.x===passage.x&&point.y===passage.y));

  await app.stop();
  app=createSandboxServer(options);port=await app.start();
  const resumed=await state();
  assert.equal(resumed.version,after.version);
  assert.deepEqual(resumed.localLayout,after.localLayout);
 }finally{
  await app?.stop();
  rmSync(directory,{recursive:true,force:true});
 }
});
