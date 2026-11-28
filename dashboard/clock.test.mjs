import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
const token='clock-test-token-123456789';
test('local browser assets, token-protected clock controls and journal-backed automated ticks',async()=>{
 const app=createSandboxServer({port:0,token,autoTickMs:150});
 const port=await app.start();
 try{
  const url=`http://127.0.0.1:${port}`;
  const load=async path=>fetch(url+path);
  const page=await load('/');assert.equal(page.status,200);assert.match(await page.text(),/AI Living World/);
  const script=await load('/dashboard.js');assert.equal(script.status,200);assert.match(await script.text(),/syncCanvasSize/);
  const semantics=await load('/semantics.mjs');assert.equal(semantics.status,200);assert.match(semantics.headers.get('content-type'),/javascript/);assert.match(await semantics.text(),/formatSimTime/);
  for(const asset of ['architecture.mjs','lighting.mjs','lighting-fx.mjs','characters.mjs','figures.mjs','surface-detail.mjs','sprite-assets.mjs']){
   const response=await load(`/render/${asset}`);
   assert.equal(response.status,200,asset);
   assert.match(response.headers.get('content-type'),/javascript/);
   assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  }
  for(const name of ['bed-lea','bed-mia','bed-tim','bed-jonas','bed-sarah','bed-nora','sofa-leather','dining-walnut','counter-walnut','workbench-oak']){
   const img=await load(`/sprites/${name}.png`);
   assert.equal(img.status,200,name);
   assert.match(img.headers.get('content-type'),/image\/png/);
   assert.equal(img.headers.get('x-content-type-options'),'nosniff');
   const signature=new Uint8Array(await img.arrayBuffer()).slice(0,8);
   assert.deepEqual([...signature],[137,80,78,71,13,10,26,10]);
  }
  assert.equal((await load('/sprites/missing-asset.png')).status,404);
  assert.equal((await load('/render/missing-module.mjs')).status,404);
  const blocked=await load('/.env.local');assert.equal(blocked.status,401);
  const denied=await fetch(url+'/simulation/data/world.sqlite',{headers:{Authorization:`Bearer ${token}`}});
  assert.equal(denied.status,404);
  const post=(body,valid)=>fetch(url+'/api/clock',{method:'POST',headers:{'Content-Type':'application/json',...(valid?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  assert.equal((await post({running:false},false)).status,401);
  assert.equal((await post({running:false},true)).status,200);
  const before=app.world.snapshot().simMinute;
  await new Promise(r=>setTimeout(r,330));
  assert.equal(app.world.snapshot().simMinute,before,'paused clock must not silently advance');
  assert.equal((await post({running:true,speed:2},true)).status,200);
  await new Promise(r=>setTimeout(r,330));
  assert.ok(app.world.snapshot().simMinute>=before+2,'running clock must advance canonical minutes');
  assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();}
});
