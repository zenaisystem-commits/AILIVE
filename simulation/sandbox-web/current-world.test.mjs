import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {WORLD_ID} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './house-layout.mjs';

async function request(port,path,{method='GET',body=null,auth=false}={}) {
 const resp=await fetch(`http://127.0.0.1:${port}${path}`,{method,
  headers:{...(body?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer test-operator-token-123456789'}:{})},
  ...(body?{body:JSON.stringify(body)}:{})});
 return {status:resp.status,data:await resp.json()};
}

test('one persistent world with one canonical layout, no reset or revision selector',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ai-living-world-main-'));
 const databaseFile=join(dir,'world.sqlite');
 const token='test-operator-token-123456789';
 let app;
 try {
  app=createSandboxServer({databaseFile,port:0,token,seed:17,worldProfileId:'house'});
  let port=await app.start();
  let a=await request(port,'/api/state');
  assert.equal(a.status,200);
  assert.equal(a.data.world.id,WORLD_ID);
  assert.equal(a.data.world.topology,'HOUSE');
  assert.equal(a.data.world.localLayout.revision,HOUSE_LAYOUT.revision);
  assert.equal(a.data.world.house.vacantRoom.residentId,null);
  assert.equal(a.data.world.people.length,6);
  assert.equal(a.data.world.lifeEnabled,true);
  assert.ok(a.data.world.localLayout.foodDepot);
  const v=a.data.world.version;
  const step=await request(port,'/api/advance',{method:'POST',body:{minutes:15,expectedVersion:v},auth:true});
  assert.equal(step.status,200,JSON.stringify(step.data));
  const after=step.data.world;
  assert.equal(after.id,WORLD_ID);
  assert.ok(after.version>v);
  const forbidden=await request(port,'/api/reset',{method:'POST',body:{seed:99},auth:true});
  assert.equal(forbidden.status,404);
  await app.stop();app=null;
  assert.ok(existsSync(databaseFile));
  app=createSandboxServer({databaseFile,port:0,token,seed:17,worldProfileId:'house'});
  port=await app.start();
  a=await request(port,'/api/state');
  assert.equal(a.data.world.id,WORLD_ID);
  assert.equal(a.data.world.version,after.version);
  assert.equal(a.data.world.simMinute,after.simMinute);
  assert.equal(a.data.world.people.length,6);
  assert.equal((await request(port,'/api/reset',{method:'POST',body:{},auth:true})).status,404);
 } finally {if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});


test('old world variants and office profiles cannot be selected',()=>{
 for(const args of [{worldProfileId:'office'},{worldProfileId:'kiez'},{legacyProfile:'office'}])
  assert.throws(()=>createSandboxServer(args),/ONLY_ONE_HOUSE_WORLD/);
});
