import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {observeMotion,sampleMotion,motionBlocker} from '../../render/motion.mjs';
import {readFileSync} from 'node:fs';

test('actual world HTTP exposes animation module and canonical observed moves, no writes from renderer',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,layoutRevision:'P07',autoTickMs:0});
 try{
  const port=await app.start(),base=`http://127.0.0.1:${port}`;
  const read=async path=>{const res=await fetch(base+path);assert.equal(res.status,200);return res.json();};
  const asset=await fetch(base+'/render/motion.mjs');assert.equal(asset.status,200);assert.match(await asset.text(),/export function observeMotion/);
  const mealAsset=await fetch(base+'/render/meal-art.mjs');assert.equal(mealAsset.status,200);assert.match(await mealAsset.text(),/export function drawMeal/);
  const first=(await read('/api/state')).world;app.advance(5);
  const second=(await read('/api/state')).world,feed=(await read('/api/events?after='+first.version)).feed;
  assert.equal(Object.keys(second.animation).length,6);
  for(const value of Object.values(second.animation)){assert.deepEqual(Object.keys(value).sort(),['carry','pose']);assert.equal(typeof value.pose,'string');assert.ok([null,'basket','canister','parcel'].includes(value.carry));}
  assert.ok(feed.nextCursor>=second.version);assert.ok(feed.items.some(e=>e.type==='LocalPositionAdvancedV2'&&['MOVED','ARRIVED'].includes(e.outcome)));
  for(const r of second.residents){const previous=first.residents.find(a=>a.id===r.id);const steps=feed.items.filter(e=>e.personId===r.id&&e.type==='LocalPositionAdvancedV2'&&['MOVED','ARRIVED'].includes(e.outcome)).map(e=>e.tile);
   const a=observeMotion(null,previous.localTile,0),b=observeMotion(a,r.localTile,1000,{confirmed:steps,blocked:motionBlocker(second.localLayout,second.localNavigation.doors)});
   const last=sampleMotion(b,5000);assert.deepEqual({x:last.x,y:last.y},r.localTile);
   for(const s of b.segments)assert.equal(Math.abs(s.to.x-s.from.x)+Math.abs(s.to.y-s.from.y),1);
  }
  assert.equal((await read('/api/state')).world.version,second.version);
  for(const name of ['figures.mjs','world-fx.mjs','motion.mjs','meal-art.mjs']){const response=await fetch(base+'/render/'+name);assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync(new URL('../../render/'+name,import.meta.url)));}
 }finally{await app.stop();}
});
