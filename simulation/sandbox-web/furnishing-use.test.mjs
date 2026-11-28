import {createFurnishingUsePort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {prepareFurnishingAction,applyFurnishingEvent,projectFurnishings,validateFurnishings,projectFurnishingUses} from '../dist/core/domain-furnishings.js';
import {dispatchFurnishingUses} from './furnishing-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
const key=t=>`${t.x},${t.y}`;
const same=(a,b)=>key(a)===key(b);
function fixture(physics=true){
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07',1,physics));
 s.household={balanceCents:60000,pricesCents:UNIT_PRICES_CENTS};
 s.localMarket={wallets:{lea:{balanceCents:10000},mia:{balanceCents:10000}}};
 const view=()=>projectFurnishings(s),room=()=>view().rooms.find(r=>r.ownerId==='lea');
 const run=a=>{const e=prepareFurnishingAction(s,a);applyFurnishingEvent(s,e.type,e.payload);s.version++;validateFurnishings(s);return e;};
 const place=(t,contextId='home',actor='lea')=>{s.people[actor].contextId=contextId;s.localSpace.positions[actor]={contextId,tile:t,goal:null};s.scheduler.agents[actor]={activity:'WAIT',transit:null,updatedAt:s.simMinute,needs:{energy:50,social:50,stress:40}};};
 const plan=(tile=room().spotsByFootprint['2x2'][0])=>({type:'FURNISH_ORDER',actorId:'lea',productId:'loft-full-bed',roomId:room().id,tile,proposalId:null});
 const collect=()=>{const order=run(plan()).payload.order;s.simMinute=order.dueAt;run({type:'FURNISH_DELIVER',actorId:'world',orderId:order.id});place(view().pickup,'park');run({type:'FURNISH_COLLECT',actorId:'lea',orderId:order.id});return order;};
 return {s,view,room,run,place,plan,collect};
}

function installed(){
 const f=fixture(),o=f.collect(),target=f.view().orders[0].accessTiles[0];f.place(target);
 f.run({type:'FURNISH_PLACE',actorId:'lea',orderId:o.id});return {...f,o,target};
}
const reserve=(o,target,actorId='lea')=>({type:'FURNISH_USE_RESERVE',actorId,orderId:o.id,tile:target});
const start=o=>({type:'FURNISH_USE_START',actorId:'lea',orderId:o.id});
const observe=o=>({type:'FURNISH_USE_OBSERVE',actorId:'world',orderId:o.id});
const cancel=o=>({type:'FURNISH_USE_CANCEL',actorId:'lea',orderId:o.id});
test('object lifecycle: only the owner can reserve; start requires actual approach; exact observed minutes confer benefit once',()=>{
 const {s,o,target,run,place}=installed();
 place(target,'home','mia');assert.throws(()=>run(reserve(o,target,'mia')), /FURNISHING_USE_PERMISSION/);place({x:2,y:2},'home','mia');
 const nearby=projectFurnishingUses(s)[0].accessTiles.find(t=>!same(t,target));assert.ok(nearby);
 place(nearby);run(reserve(o,target));assert.throws(()=>run(start(o)),/FURNISHING_USE_ACCESS/);
 assert.throws(()=>run(reserve(o,target)),/FURNISHING_USE_BUSY/);
 assert.throws(()=>run({type:'FURNISH_MOVE',actorId:'lea',orderId:o.id,tile:{x:o.tile.x+1,y:o.tile.y}}),/FURNISHING_USE_BUSY/);
 place(target);run(start(o));assert.throws(()=>run(observe(o)),/FURNISHING_USE_NOT_DUE/);
 const needs=s.scheduler.agents.lea.needs;const initial={...needs};
 for(let i=1;i<=25;i++){s.simMinute++;const before=structuredClone(s);const e=run(observe(o));applyFurnishingEvent(before,e.type,e.payload);before.version++;assert.deepEqual(s,before);if(i<25)assert.deepEqual(needs,initial);}
 const row=projectFurnishingUses(s)[0];assert.equal(row.use,null);assert.equal(row.lastUse.outcome,'COMPLETED');assert.equal(row.lastUse.minutes,25);assert.equal(needs.energy,62);assert.equal(needs.stress,36);
 assert.throws(()=>run(observe(o)),/FURNISHING_USE_UNAVAILABLE/);assert.throws(()=>run(reserve(o,target)),/FURNISHING_USE_UNAVAILABLE/);
});
test('movement, skipped observation, urgency and expiry release the lease without effects',()=>{
 for(const mode of ['movement','gap','expired','busy','hunger','cancel']){
  const {s,o,target,run,place}=installed();run(reserve(o,target));if(mode!=='expired')run(start(o));
  if(mode==='movement')place(projectFurnishingUses(s)[0].accessTiles.find(t=>!same(t,target)));
  if(mode==='busy')s.scheduler.agents.lea.activity='ACTION';
  if(mode==='hunger')s.life={schemaVersion:1,residents:{lea:{hungerBase:95,atMinute:s.simMinute}}};
  const needs={...s.scheduler.agents.lea.needs};s.simMinute+=mode==='gap'?2:mode==='expired'?45:1;
  run(mode==='cancel'?cancel(o):observe(o));const row=projectFurnishingUses(s)[0];assert.equal(row.use,null);assert.equal(row.lastUse.outcome,mode==='cancel'?'CANCELLED':'INTERRUPTED');assert.deepEqual(s.scheduler.agents.lea.needs,needs);
 }
});
test('legacy and not-yet-placed objects have no use; malformed reservation rejected',()=>{
 const {s,collect,run,view,place}=fixture();const o=collect();assert.throws(()=>run(reserve(o,o.tile)),/FURNISHING_USE_UNAVAILABLE/);
 const target=view().orders[0].accessTiles[0];place(target);run({type:'FURNISH_PLACE',actorId:'lea',orderId:o.id});
 assert.throws(()=>run({...reserve(o,target),extra:true}),/FURNISHING_INVALID_ACTION/);
 assert.throws(()=>run(reserve(o,o.tile)),/FURNISHING_USE_ACCESS/);
 const legacy=fixture(false),l=legacy.collect();legacy.place(l.tile);legacy.run({type:'FURNISH_PLACE',actorId:'lea',orderId:l.id});assert.deepEqual(projectFurnishingUses(legacy.s),[]);
});

test('different residents can reserve separate objects; a resident cannot hold two simultaneous slots',()=>{
 const f=installed(),{s,run,place,view,o,target}=f;
 const buy=(id,productId)=>{
  const room=view().rooms.find(r=>r.ownerId===id),tile=room.spotsByFootprint['2x1'][0];assert.ok(tile);
  const b=run({type:'FURNISH_ORDER',actorId:id,productId,roomId:room.id,tile,proposalId:null}).payload.order;
  s.simMinute=b.dueAt;run({type:'FURNISH_DELIVER',actorId:'world',orderId:b.id});place(view().pickup,'park',id);run({type:'FURNISH_COLLECT',actorId:id,orderId:b.id});
  const access=view().orders.find(r=>r.id===b.id).accessTiles[0];place(access,'home',id);run({type:'FURNISH_PLACE',actorId:id,orderId:b.id});return {b,access};
 };
 const second=buy('lea','loft-full-sofa'),third=buy('mia','loft-full-sofa');
 const newTarget=view().orders.find(r=>r.id===o.id).accessTiles[0];place(newTarget);run(reserve(o,newTarget));
 assert.throws(()=>run(reserve(second.b,second.access)),/FURNISHING_USE_BUSY/);
 run(reserve(third.b,third.access,'mia'));run(start(o));run({type:'FURNISH_USE_START',actorId:'mia',orderId:third.b.id});
 s.simMinute++;run(observe(o));run(observe(third.b));
 assert.equal(projectFurnishingUses(s).filter(x=>x.use?.minutes===1).length,2);
});

test('host selects a reachable owned object from current needs, then starts and measures its use',()=>{
 const {s,o,target,run,place}=installed();
 const world={frame:()=>({worldVersion:s.version,simMinute:s.simMinute,localDoors:s.localSpace.doors,residents:[{id:'lea',activity:'WAIT',localTile:s.localSpace.positions.lea.tile,localGoal:null,contextId:'home'}]}),
  furnishingUseState:()=>projectFurnishingUses(s),furnishingUserBusy:id=>s.furnishings.orders.some(o=>o.use?.actorId===id),
  careState:()=>null,lifeState:()=>null,waterState:()=>null,gardenState:()=>null,civicGreenState:()=>null,livelihoodState:()=>null,
  furnishingUseObserve:orderId=>run({type:'FURNISH_USE_OBSERVE',actorId:'world',orderId}),
  npc:id=>({personality:()=>({traits:{initiative:5}}),submit:({action})=>run(action)})};
 const layout={...HOUSE_LAYOUT,navigationObstacles:s.localSpace.config.blocked};
 for(const name of ['propertyState','constructionWorkerOnDuty','workshopWorkerOnDuty','marketWorkerOnDuty'])world[name]=()=>null;
 const port=createFurnishingUsePort(world);
 dispatchFurnishingUses(port,layout);
 const u=projectFurnishingUses(s)[0].use;assert.ok(u);assert.equal(u.actorId,'lea');assert.equal(u.startedAt,null);
 place(u.target);dispatchFurnishingUses(port,layout,{allowNew:false});assert.equal(projectFurnishingUses(s)[0].use.startedAt,s.simMinute);
 s.simMinute++;dispatchFurnishingUses(port,layout,{allowNew:false});assert.equal(projectFurnishingUses(s)[0].use.minutes,1);
});
