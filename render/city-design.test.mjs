import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityDesign,validateCityDesign,expansionEnvelope,drawCityDesign} from './city-design.mjs';
import {furnitureArtBox} from './furniture-art.mjs';

test('free-form city designs are deterministic, varied and include civic opportunities without changing the world',()=>{
 for(const style of ['mixed','garden','brick','modern'])for(const seed of [1,2,31,77]){
  const input={id:'north-river',seed,width:58,height:41,style,density:.7};
  const a=createCityDesign(input),b=createCityDesign(input);
  assert.deepEqual(a,b);assert.equal(validateCityDesign(a),true);
  assert.equal(a.status,'DESIGN_ONLY_NOT_BUILT');
  assert.ok(a.buildings.length>=1);assert.ok(a.green.length>0);
  assert.ok(new Set(a.buildings.map(b=>`${b.footprint.w}x${b.footprint.h}`)).size>1, 'no equal-sized clones');
  assert.ok(a.opportunities.some(c=>c.kind==='STREET_FURNISHING'));
  assert.deepEqual(a.requires,['LAND_RIGHTS','PUBLIC_CONSENT','MATERIALS','BUILDERS','NAVIGATION_VALIDATION','WORLD_JOURNAL']);
 }
 assert.notDeepEqual(createCityDesign({seed:12}),createCityDesign({seed:13}));
});
test('plans reject overlap, leakage beyond lots and illegal building/road overlaps',()=>{
 const p=createCityDesign({width:48,height:34}),invalid=structuredClone(p);
 invalid.buildings[0].footprint.x=-2;
 assert.throws(()=>validateCityDesign(invalid),/INVALID_BUILDING/);
 assert.throws(()=>createCityDesign({width:200}),/INVALID_CITY_DESIGN_INPUT/);
 assert.throws(()=>createCityDesign({density:2}),/INVALID_CITY_DESIGN_INPUT/);
 const other=structuredClone(p);other.parcels[1]={...other.parcels[0],id:'duplicate'};
 assert.throws(()=>validateCityDesign(other),/OVERLAPPING_PARCELS/);
});
test('map expansion envelope reuses host policy: no automatic build or invented doorway',()=>{
 const design=createCityDesign({origin:{x:80,y:1},width:30,height:26});
 assert.deepEqual(expansionEnvelope(80,45,design,{passages:[{x:79,y:38}]}),
  {width:110,height:45,contextId:'park',passages:[{x:79,y:38}]});
 assert.throws(()=>expansionEnvelope(116,88,createCityDesign({origin:{x:116,y:0},width:48,height:34})),/EXPANSION_REQUIRES_NEW_WORLD_SECTOR/);
});
test('design preview respects bounds and draw state, never changes proposal',()=>{
 const p=createCityDesign({seed:42}),copy=JSON.stringify(p),calls=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},setLineDash(){},strokeRect(){},arc(){},ellipse(){},fillRect(...args){calls.push(args)},
  set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set shadowColor(v){},set shadowBlur(v){},set shadowOffsetY(v){}};
 assert.equal(drawCityDesign(ctx,p),p.buildings.length);assert.ok(calls.length>10);
 assert.equal(JSON.stringify(p),copy);
});
test('render furniture uses proportionate canonical footprints instead of arbitrary fixed-size caps',()=>{
 for(const [kind,w,h]of [['sofa',6,2],['diningtable',8,4],['counter',10,2],['bed',2,3],['wardrobe',3,1]]){
  const r=furnitureArtBox({kind,x:4,y:6,w,h});
  assert.ok(r.w>=w*9&&r.w<=w*10&&r.h>=h*9&&r.h<=h*10);
  assert.ok(r.x>=40&&r.y>=60&&r.x+r.w<=40+w*10&&r.y+r.h<=60+h*10);
 }
});
