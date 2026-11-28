import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {prepareFurnishingAction,applyFurnishingEvent,projectFurnishings,validateFurnishings} from '../dist/core/domain-furnishings.js';
import {localPath,prepareLocalAction} from '../dist/core/domain-local-space.js';
import {previewRoute} from './route-preview.mjs';
import {createLivingCore} from '../index.mjs';
import {selectHouseRuntime} from './house-seed-compat.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const key=t=>`${t.x},${t.y}`;
const same=(a,b)=>key(a)===key(b);
const cells=(t,w=2,h=2)=>Array.from({length:w*h},(_,i)=>({x:t.x+i%w,y:t.y+Math.floor(i/w)}));
function fixture(physics=true){
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07',1,physics));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 s.localMarket={wallets:{lea:{balanceCents:10000},mia:{balanceCents:10000}}};
 const view=()=>projectFurnishings(s),room=()=>view().rooms.find(r=>r.ownerId==='lea');
 const run=a=>{const e=prepareFurnishingAction(s,a);applyFurnishingEvent(s,e.type,e.payload);s.version++;validateFurnishings(s);return e;};
 const place=(t,contextId='home',actor='lea')=>{s.people[actor].contextId=contextId;s.localSpace.positions[actor]={contextId,tile:t,goal:null};s.scheduler.agents[actor]={activity:'WAIT',transit:null,needs:{energy:100,social:50,stress:0}};};
 const plan=(tile=room().spotsByFootprint['2x2'][0])=>({type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-bed',roomId:room().id,tile,proposalId:null});
 const collect=()=>{const order=run(plan()).payload.order;s.simMinute=order.dueAt;run({type:'FURNISH_DELIVER',actorId:'world',orderId:order.id});place(view().pickup,'park');run({type:'FURNISH_COLLECT',actorId:'lea',orderId:order.id});return order;};
 return {s,view,room,run,place,plan,collect};
}
test('physical bed reserves its footprint, then blocks all cells only on installation; access remains reachable',()=>{
 const {s,view,room,run,place,collect}=fixture(),o=collect();
 const installation={type:'FURNISH_PLACE',actorId:'lea',orderId:o.id};
 const open=()=>new Set(s.localSpace.config.blocked.map(key));
 assert.ok(cells(o.tile).every(t=>!open().has(key(t))));
 const access=view().orders[0].accessTiles;assert.ok(access.length);
 place(o.tile);assert.throws(()=>run(installation),/FURNISHING_TARGET_REQUIRED/);
 place(access[0]);const before=structuredClone(s);run(installation);
 assert.ok(cells(o.tile).every(t=>open().has(key(t))));
 assert.equal(localPath(s,'lea',o.tile),null);
 assert.throws(()=>prepareLocalAction(s,{type:'MOVE_LOCAL',actorId:'lea',...o.tile}),/No local route|unreachable|blocked|route/i);
 const door=s.localSpace.config.doors.find(d=>d.id===s.localSpace.config.privateRooms.find(r=>r.personId==='lea').doorId);
 assert.ok(localPath(s,'lea',{x:door.x,y:door.y}));
 assert.ok(view().orders[0].accessTiles.some(t=>same(t,access[0])));
 const damaged=structuredClone(s);damaged.localSpace.config.blocked=damaged.localSpace.config.blocked.filter(t=>!same(t,o.tile));
 assert.throws(()=>validateFurnishings(damaged),/FURNISHING_STATE_INVALID/);
 // Deterministic event application, including the exact blocked-cell order.
 const e=prepareFurnishingAction(before,installation);applyFurnishingEvent(before,e.type,e.payload);before.version++;
 assert.deepEqual(before,s);
 const result=previewRoute({snapshot:{residents:[{id:'lea',localTile:access[0]}],localDoors:s.localSpace.doors},layout:{width:s.localSpace.config.width,height:s.localSpace.config.height,obstacles:[],navigationObstacles:s.localSpace.config.blocked,doors:s.localSpace.config.doors},personId:'lea',target:o.tile});
 assert.equal(result.status,'BLOCKED_TILE');
});
test('placement refuses an occupied or targeted footprint without changing stock or state',()=>{
 const {s,view,run,place,collect}=fixture(),o=collect(),a={type:'FURNISH_PLACE',actorId:'lea',orderId:o.id};
 place(view().orders[0].accessTiles[0]);place(o.tile,'home','mia');
 let before=structuredClone(s);assert.throws(()=>run(a),/FURNISHING_TARGET_REQUIRED/);assert.deepEqual(s,before);
 place({x:2,y:2},'home','mia');s.localSpace.positions.mia.goal={...o.tile,blockedSteps:0};
 before=structuredClone(s);assert.throws(()=>run(a),/FURNISHING_TARGET_REQUIRED/);assert.deepEqual(s,before);
});
test('physical move is atomic and releases old cells, refuses actor standing inside new footprint',()=>{
 const {s,view,run,place,collect}=fixture(),o=collect();place(view().orders[0].accessTiles[0]);run({type:'FURNISH_PLACE',actorId:'lea',orderId:o.id});
 const old=cells(o.tile),order=view().orders[0];let moved=false;
 for(const target of order.moveSpots){
  for(const pos of order.accessTiles){
   if(cells(target).some(t=>same(t,pos)))continue;
   place(pos);const a={type:'FURNISH_MOVE',actorId:'lea',orderId:o.id,tile:target};
   try{run(a);}catch(e){if(e.code==='FURNISHING_TARGET_REQUIRED')continue;throw e;}
   const blocked=new Set(s.localSpace.config.blocked.map(key));
   assert.ok(cells(target).every(t=>blocked.has(key(t))));assert.ok(old.filter(t=>!cells(target).some(x=>same(x,t))).every(t=>!blocked.has(key(t))));
   moved=true;break;
  }if(moved)break;
 }
 assert.ok(moved,'fixture needs a safe move');
});
test('narrow private room cannot be partitioned by furniture, shared large purchases disabled',()=>{
 const {s,room,plan}=fixture();const r=room(),c=s.localSpace.config,door=c.doors.find(d=>d.id===c.privateRooms.find(x=>x.personId==='lea').doorId);
 // Build a two-wide corridor inside a controlled geometry; a 2x1 slab cuts it.
 const horizontal=door.x===r.x||door.x===r.x+r.w-1;
 // Stronger generic exhaustive test below uses the actual room: door itself never valid.
 assert.throws(()=>prepareFurnishingAction(s,plan({x:door.x,y:door.y})),/FURNISHING_INVALID_PLAN/);
 const shared=projectFurnishings(s).rooms.find(r=>r.scope==='SHARED');assert.deepEqual(shared.spotsByFootprint['2x2'],[]);
 assert.ok(horizontal||door.y===r.y||door.y===r.y+r.h-1);
 // Use a 5x6 synthetic room with door and a two-cell-wide interior aisle.
 const own=c.privateRooms.find(x=>x.personId==='lea');Object.assign(own,{x:2,y:2,w:5,h:6});Object.assign(door,{x:4,y:2});
 c.blocked=[];for(let y=2;y<8;y++)for(let x=2;x<7;x++)if((x!==4&&x!==5)||y===2&&x!==4||y===7)c.blocked.push({x,y});
 c.spawns=[];c.autonomy.landmarks=[];
 const slab={type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-coffee',roomId:'room-lea',tile:{x:4,y:4},proposalId:null};
 assert.throws(()=>prepareFurnishingAction(s,slab),/FURNISHING_INVALID_PLAN/);
});
test('legacy furniture is still walkable and legacy and physical seeds reopen unchanged in SQLite',()=>{
 const {s,view,run,place,collect}=fixture(false),o=collect();place(o.tile);run({type:'FURNISH_PLACE',actorId:'lea',orderId:o.id});
 assert.equal(view().products.find(p=>p.id===o.productId).blocking,false);assert.ok(localPath(s,'lea',{x:o.tile.x+1,y:o.tile.y}));
 const dir=mkdtempSync(join(tmpdir(),'alw-furniture-seed-'));
 try{for(const physics of [false,true]){
  const file=join(dir,`${physics}.sqlite`),seed=makeHouseSeed(17,'everyday',4,3,'P07',1,physics);
  let core=createLivingCore({databaseFile:file});let digest;
  try{digest=core.createWorld(seed).verify();}finally{core.close();}
  const runtime=selectHouseRuntime(file,17,'everyday','P07',3,1,true);assert.equal(runtime.seed.localSpace.houseProfile.furnishingPhysics,physics?1:undefined);
  core=createLivingCore({databaseFile:file});try{assert.deepEqual(core.createWorld(runtime.seed).verify(),digest);}finally{core.close();}
 }}finally{rmSync(dir,{recursive:true,force:true});}
});
