import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityAtlas,appendCityDistrict,validateCityAtlas,cityAtlasBounds,drawCityAtlas} from './city-atlas.mjs';
import {createCityDesign} from './city-design.mjs';

test('district atlas grows organically with connected, irregular, non-overlapping and reproducible quarters',()=>{
 const run=()=>{
  let a=createCityAtlas({seed:27});
  for(let i=0;i<10;i++)a=appendCityDistrict(a,{style:['brick','modern','garden','mixed'][i%4],seed:i*39+12});
  return a;
 };
 const a=run();assert.deepEqual(a,run());assert.equal(a.status,'DESIGN_ONLY_NOT_BUILT');
 assert.equal(a.districts.length,11);assert.equal(a.connections.length,10);
 assert.ok(new Set(a.districts.map(d=>`${d.width}x${d.height}`)).size>4);
 assert.ok(new Set(a.districts.map(d=>d.buildings.map(b=>b.shape).join(','))).size>6);
 assert.equal(validateCityAtlas(a),true);
 const bound=cityAtlasBounds(a);assert.ok(bound.w>128||bound.h>128,'atlas should support a multi-sector world beyond old 128-tile boundary');
 assert.ok(a.districts.some(d=>d.origin.x<0||d.origin.y<0)||bound.w>180);
});

test('east, west, north and south adjoining streets share an actual boundary road',()=>{
 for(const direction of ['east','west','north','south']){
  const a=appendCityDistrict(createCityAtlas({seed:35}),{direction,seed:19});
  assert.equal(a.districts.length,2);assert.equal(validateCityAtlas(a),true);
  const c=a.connections[0],b=a.districts[1];
  if(direction==='west')assert.ok(b.origin.x<0);
  if(direction==='north')assert.ok(b.origin.y<0);
  assert.equal(typeof c.x,'number');assert.equal(typeof c.y,'number');
 }
});

test('disallows sector overlap, stale road connections and mutation of canonical world',()=>{
 const a=appendCityDistrict(createCityAtlas(),{seed:34});
 const overlap=structuredClone(a);overlap.districts[1].origin={x:0,y:0};
 assert.throws(()=>validateCityAtlas(overlap),/OVERLAPPING_CITY_DISTRICTS/);
 const broken=structuredClone(a);broken.connections[0].y+=8;
 assert.throws(()=>validateCityAtlas(broken),/DISCONNECTED_DISTRICT_STREETS/);
 const original=JSON.stringify(a);const calls=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},setLineDash(){},strokeRect(){},arc(){},ellipse(){},fillRect(){calls.push(1)},translate(){},scale(){},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set shadowColor(v){},set shadowBlur(v){},set shadowOffsetY(v){}};
 drawCityAtlas(ctx,a);assert.ok(calls.length>10);assert.equal(JSON.stringify(a),original);
});

test('a second district is only a proposal, never a built local space',()=>{
 const before=createCityAtlas();const after=appendCityDistrict(before,{direction:'east'});
 assert.equal(before.districts.length,1);assert.equal(after.districts.length,2);
 assert.ok(after.districts.every(d=>d.status==='DESIGN_ONLY_NOT_BUILT'));
 assert.equal(after.schema,'alw.city.atlas');
 assert.throws(()=>createCityDesign({origin:{x:100001,y:0}}),/INVALID_CITY_DESIGN_INPUT/);
});
