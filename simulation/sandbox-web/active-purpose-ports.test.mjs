import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {previewRoute} from './route-preview.mjs';
import {VISITOR_MEETING_TILE} from '../dist/core/domain-external-visits.js';
import {createConstructionPort,createVisitorPort,createMaintenancePort,createWorkContinuationPort,createFurnishingPort,createFurnishingUsePort} from './operational-world-ports.mjs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
const actor='lea',invalid={code:'OPERATIONAL_COMMAND_INVALID'};
// Use real P07 geometry with isolated, controlled active-phase projections.
// A recording submit spy isolates the port from physical WorldStore validation.
function fixture(){
 const core=createLivingCore({databaseFile:':memory:'});
 const w=core.createWorld(makeHouseSeed(17,'everyday',4,4,'P07',3,true,true));
 let frame,config;try{frame=w.frame();config=w.localSpaceState();}finally{core.close();}
 const actions=[], target={x:19,y:28}, wrong={x:2,y:3};
 const project={id:'project-1',workerId:actor,status:'ASSIGNED',site:{workTile:target}};
 const workbench={structureId:'house-workbench',storageId:'house-cabinet',x:target.x,y:target.y};
 frame.housePracticeStation=workbench;
 frame.externalVisitors=[{id:'visit-1',inviterId:actor,answer:'ACCEPTED',status:'WAITING'}];
 const property={storages:{'house-cabinet':{x:30,y:31}},maintenance:{},workshop:{jobs:{job:{actorId:actor,structureId:workbench.structureId}}}};
 const order={id:'furnishing-1',actorId:actor,status:'DELIVERED',blocking:true,tile:{x:12,y:12},accessTiles:[{x:12,y:13}]};
 const design={pickup:target,orders:[order]};
 const use={actorId:actor,startedAt:null,target};
 const world=Object.fromEntries([...new Set(Object.values(policy.ports).flatMap(p=>p.reads))].map(k=>[k,()=>null]));
 Object.assign(world,{frame:()=>frame,localSpaceState:()=>config,constructionState:()=>({project,structures:{}}),propertyState:()=>property,furnishingState:()=>design,furnishingUseState:()=>[{orderId:order.id,use}],housingOffers:()=>[],npc:()=>({submit:cmd=>{actions.push(cmd);return {ok:true};}})});
 const move=(p,t)=>p.npc(actor).submit({expectedVersion:frame.worldVersion,idempotencyKey:'qa18-active-route',action:{type:'MOVE_LOCAL',actorId:actor,...t}});
 return {world,actions,target,wrong,project,property,order,design,use,move};
}
const cases=[
 ['construction',createConstructionPort,f=>f.target],
 ['visitor',createVisitorPort,()=>({x:VISITOR_MEETING_TILE.x,y:VISITOR_MEETING_TILE.y+1})],
 ['work continuation',createWorkContinuationPort,f=>f.target],
 ['furnishing collection',createFurnishingPort,f=>({x:f.design.pickup.x+1,y:f.design.pickup.y})],
 ['furnishing placement',createFurnishingPort,f=>{f.order.status='CARRIED';return f.order.accessTiles[0];}],
 ['furnishing use',createFurnishingUsePort,f=>f.target],
];
for(const [name,create,goal] of cases)test(`${name}: active phase only permits the canonical destination`,()=>{
 const f=fixture(),p=create(f.world),t=goal(f);
 assert.equal(f.move(p,t).ok,true);assert.equal(f.actions.length,1);
 assert.throws(()=>f.move(p,f.wrong),invalid);assert.equal(f.actions.length,1);
});
test('maintenance active repair or equipment job does not authorize travel',()=>{
 const f=fixture();f.property.maintenance.job={actorId:actor,kind:'REPAIR'};
 const p=createMaintenancePort(f.world);
 assert.throws(()=>f.move(p,f.wrong),invalid);
 f.property.maintenance.job=null;f.property.maintenance.infrastructure={equipment:{job:{actorId:actor,equipment:'stove'}}};
 assert.throws(()=>f.move(p,f.wrong),invalid);assert.equal(f.actions.length,0);
});

test('maintenance preparation restricts unrelated moves while retaining storage and equipment approach',()=>{
 const f=fixture(),p=createMaintenancePort(f.world);
 assert.equal(f.move(p,{x:30,y:31}).ok,true);
 assert.throws(()=>f.move(p,f.wrong),invalid);
 f.property.maintenance.infrastructure={equipment:{condition:{stove:30}}};
 f.world.lifeState=()=>({fridge:{x:39,y:6}});
 assert.equal(f.move(p,{x:39,y:6}).ok,true);
 assert.throws(()=>f.move(p,f.wrong),invalid);
 assert.equal(f.actions.length,2);
});

// Actual WorldStore, not the recording projection used above. Rejection must
// leave the canonical journal version unchanged; success must add a real event.
test('real P07 maintenance: cabinet route commits; physically reachable unrelated route does not',()=>{
 for(const positive of [true,false]){
  const core=createLivingCore({databaseFile:':memory:'});
  try{
   const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);
   seed.localSpace.autonomy.intervalMinutes=1440;delete seed.socialContacts;delete seed.homeRecovery;
   const w=core.createWorld(seed);let n=0;
   const req=prefix=>({expectedVersion:w.frame().worldVersion,idempotencyKey:`${prefix}-qa18-maintenance-${++n}`});
   w.openLife(req('life-open'));w.openProperty(req('property-open'));
   w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
   w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots:[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}]}});
   w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});
   w.toolControl({...req('tool-control'),action:{type:'TOOL_ENABLE'}});
   const cabinet=w.propertyState().storages['house-cabinet'],snapshot=w.frame();
   const candidate=snapshot.residents.map(r=>({r,approach:findWaterStationApproach({snapshot,layout:HOUSE_LAYOUT,personId:r.id,station:cabinet})})).find(({approach})=>approach?.steps>0);
   assert.ok(candidate,'reachable cabinet approach');const actor=candidate.r.id;
   let target=candidate.approach.tile;
   if(!positive){
    const start=candidate.r.localTile;let wrong=null;
    for(let dy=-6;dy<=6&&!wrong;dy++)for(let dx=-6;dx<=6&&!wrong;dx++){
     const t={x:start.x+dx,y:start.y+dy};
     if(t.x<1||t.y<1||Math.max(Math.abs(t.x-cabinet.x),Math.abs(t.y-cabinet.y))<=2||HOUSE_LAYOUT.points.some(p=>Math.max(Math.abs(t.x-p.x),Math.abs(t.y-p.y))<=2)||t.x>=60)continue;
     if(previewRoute({snapshot,layout:HOUSE_LAYOUT,personId:actor,target:t}).status==='REACHABLE')wrong=t;
    }
    assert.ok(wrong,'unrelated physically reachable tile');target=wrong;
   }
   const port=createMaintenancePort(w),before=w.frame().worldVersion;
   const send=()=>port.npc(actor).submit({...req('move'),action:{type:'MOVE_LOCAL',actorId:actor,...target}});
   if(positive)assert.equal(send().status,'COMMITTED');else assert.throws(send,invalid);
   assert.equal(w.frame().worldVersion-before,positive?1:0);
  }finally{core.close();}
 }
});
