import {createFoodSupplyPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState,prepareDomainScheduler} from '../dist/core/domain-v2.js';
import {prepareLifeAction,applyLifeEvent,validateLife} from '../dist/core/domain-life.js';
import {preparePropertyAction,applyPropertyEvent,validateProperty} from '../dist/core/domain-property.js';
import {prepareToolAction,applyToolEvent,validateMaintenance,applyToolWear,gardenTool,toolReserved} from '../dist/core/domain-maintenance.js';
import {prepareGardenAction,applyGardenEvent} from '../dist/core/domain-garden.js';
import {prepareHouseholdAction,applyHouseholdEvent} from '../dist/core/domain-household.js';
import {makeHouseSeed} from './house-fixture.mjs';
const basket='tool-start-2',actorId='lea';
function fixture(pilot=true){
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);
 if(pilot)seed.localSpace.autonomy.basketSupply=1;
 const s=initialDomainState(seed),sched=prepareDomainScheduler(s);s.scheduler=sched.payload.scheduler;s.queue=sched.payload.queue;
 const life=a=>{const e=prepareLifeAction(s,a);applyLifeEvent(s,e.type,e.payload);s.version++;validateLife(s);if(s.property?.maintenance)validateMaintenance(s);return e.payload.entry;};
 const prop=a=>{const e=preparePropertyAction(s,a);applyPropertyEvent(s,e.type,e.payload);s.version++;validateProperty(s);return e;};
 const tool=a=>{const e=prepareToolAction(s,a);applyToolEvent(s,e.payload);s.version++;validateProperty(s);validateMaintenance(s);return e;};
 const place=(p,id=actorId)=>{s.people[id].contextId=p.contextId;s.localSpace.positions[id]={contextId:p.contextId,tile:{x:p.x,y:p.y},goal:null};s.scheduler.agents[id].transit=null;};
 life({type:'LIFE_OPEN',actorId:'world'});prop({type:'PROPERTY_OPEN',actorId:'world'});
 const h=prepareHouseholdAction(s,{type:'HOUSEHOLD_OPEN',actorId:'world'});applyHouseholdEvent(s,h.type,h.payload);s.version++;
 for(const a of [{type:'GARDEN_OPEN',actorId:'world',plots:[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}],trackProduce:true},{type:'GARDEN_ADVANCED_ENABLE',actorId:'world'}]){const e=prepareGardenAction(s,a);applyGardenEvent(s,e.type,e.payload);s.version++;}
 tool({type:'TOOL_ENABLE',actorId:'world'});
 const take=(id=actorId)=>{place(s.property.storages['house-cabinet'],id);prop({type:'PROPERTY_TAKE',actorId:id,itemId:basket,receiptId:`prop-basket-${s.version}`});};
 const assign=()=>{place(s.life.fridge);life({type:'LIFE_TAKE',actorId,food:'bread',receiptId:'food-basket-take'});life({type:'LIFE_SUPPLY_ASSIGN',actorId,food:'bread'});place(s.life.supply.depot);};
 const pickup=(withBasket=true)=>life({type:'LIFE_SUPPLY_PICKUP',actorId,...(withBasket?{basketId:basket}:{})});
 const deposit=()=>{place(s.life.fridge);s.simMinute++;return life({type:'LIFE_SUPPLY_DEPOSIT',actorId});};
 return {s,life,prop,tool,place,take,assign,pickup,deposit};
}
test('explicit basket cargo wears once, conserves food, locks custody and can be deposited even when worn out',()=>{
 const f=fixture(),{s}=f;f.take();applyToolWear(s,{id:basket,remaining:1});f.assign();const initial=s.life.supply.remaining.bread;
 const picked=f.pickup();assert.equal(picked.quantity,8);assert.equal(picked.basketId,basket);assert.equal(s.life.supply.remaining.bread,initial-8);assert.equal(s.property.maintenance.durability[basket],0);assert.equal(toolReserved(s,basket),true);assert.equal(gardenTool(s,actorId,'HARVEST'),null);
 assert.throws(()=>f.pickup(),/LIFE_SUPPLY_NOT_AT_DEPOT/);assert.equal(s.life.supply.task.quantity,8);
 f.place(s.property.storages['house-cabinet']);assert.throws(()=>f.prop({type:'PROPERTY_STORE',actorId,itemId:basket,storageId:'house-cabinet',receiptId:'prop-cargo-block'}),/PROPERTY_RESERVED/);
 const receipt=f.deposit();assert.equal(receipt.quantity,8);assert.equal(receipt.basketId,basket);assert.equal(s.life.fridge.stock.bread,11);assert.equal(s.life.supply.task,null);assert.equal(toolReserved(s,basket),false);validateLife(s);
});
test('historical profile rejects explicit basket and old pickup receipt is unchanged',()=>{
 const f=fixture(false);f.take();f.assign();const before=structuredClone(f.s);assert.throws(()=>f.pickup(),/LIFE_SUPPLY_BASKET_UNAVAILABLE/);assert.deepEqual(f.s,before);const r=f.pickup(false);assert.equal(r.quantity,4);assert.equal(Object.hasOwn(r,'basketId'),false);assert.equal(f.s.property.maintenance.durability[basket],36);assert.equal(f.deposit().quantity,4);
});
for(const [name,setup] of [['not carried',()=>{}],['carried by another',f=>f.take('tim')],['defective',f=>{f.take();applyToolWear(f.s,{id:basket,remaining:0});}],['private without permission',f=>{f.take();Object.assign(f.s.property.items[basket],{owner:{kind:'RESIDENT',id:'tim'},access:'OWNER_ONLY'});}]]){
 test(`rejects ${name} basket without mutation`,()=>{const f=fixture();setup(f);f.assign();const before=structuredClone(f.s);assert.throws(()=>f.pickup(),/LIFE_SUPPLY_BASKET_UNAVAILABLE/);assert.deepEqual(f.s,before);});
}
test('no gain: finite stock prevents wear or implicit fallback',()=>{const f=fixture();f.take();f.assign();f.s.life.supply.remaining.bread=4;const before=structuredClone(f.s);assert.throws(()=>f.pickup(),/LIFE_SUPPLY_BASKET_NO_GAIN/);assert.deepEqual(f.s,before);});
test('valid loan can be used, expired loan cannot start a new load',()=>{
 for(const expired of [false,true]){
  const f=fixture(),{s}=f;f.take();f.assign();const i=s.property.items[basket];i.owner={kind:'RESIDENT',id:'tim'};i.access='OWNER_ONLY';s.property.maintenance.trade={schemaVersion:1,contracts:[{itemId:basket,status:'BORROWED',recipientId:actorId,acceptedAt:s.simMinute-(expired?15:0),duration:15}]};
  if(expired)assert.throws(()=>prepareLifeAction(s,{type:'LIFE_SUPPLY_PICKUP',actorId,basketId:basket}),/LIFE_SUPPLY_BASKET_UNAVAILABLE/);
  else assert.equal(prepareLifeAction(s,{type:'LIFE_SUPPLY_PICKUP',actorId,basketId:basket}).payload.entry.quantity,8);
 }
});
test('invalid pilot flag cannot open a new world',()=>{for(const value of [0,2,true]){const s=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);s.localSpace.autonomy.basketSupply=value;assert.throws(()=>initialDomainState(s),/Invalid local autonomy/);}});

test('reserved basket is denied without mutation',()=>{const f=fixture();f.take();f.assign();f.s.property.maintenance.job={target:basket,inputs:[]};const before=structuredClone(f.s);assert.throws(()=>f.pickup(),/LIFE_SUPPLY_BASKET_UNAVAILABLE/);assert.deepEqual(f.s,before);});

for(const autonomous of [false,true])test(`SQLite controlled pilot (${autonomous?'host choice':'explicit pickup'}): physical pickup, cold restart with loaded basket, delivery and second restart`,async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {createLivingCore}=await import('../index.mjs');const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');const {supplyStationApproach,dispatchFoodSupply}=await import('./food-supply-policy.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-basket-pilot-')),databaseFile=join(dir,'world.sqlite');
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.basketSupply=1;seed.localSpace.autonomy.intervalMinutes=1440;delete seed.socialContacts;delete seed.homeRecovery;
 let c,w,serial=0;const req=(prefix='basket-pilot')=>({idempotencyKey:`${prefix}-basket-pilot-${++serial}`,expectedVersion:w.frame().worldVersion});
 const submit=a=>w.npc(actorId).submit({...req(),action:{actorId,...a}});const advance=minutes=>w.advance({...req(),minutes},{includeSnapshot:false});
 const reopen=()=>{const proof=w.verify(),life=w.lifeState(),prop=w.propertyState();c.close();c=createLivingCore({databaseFile});w=c.createWorld(seed);assert.deepEqual(w.verify(),proof);assert.deepEqual(w.lifeState(),life);assert.deepEqual(w.propertyState(),prop);};
 const walk=station=>{for(let attempt=0;attempt<40;attempt++){
  const snapshot=w.frame(),a=snapshot.residents.find(r=>r.id===actorId);if(a.localGoal){advance(10);continue;}
  if(a.contextId===station.contextId&&Math.max(Math.abs(a.localTile.x-station.x),Math.abs(a.localTile.y-station.y))<=1)return;
  const p=supplyStationApproach({snapshot,layout:HOUSE_LAYOUT,personId:actorId,station,care:null,preferShortcuts:true});if(!p?.action){advance(5);continue;}
  submit(p.action);advance(p.action.type==='MOVE_LOCAL'?Math.max(1,Math.min(60,p.steps)):1);
 }throw Error('pilot fixture route failed: '+JSON.stringify(station));};
 try{
  c=createLivingCore({databaseFile});w=c.createWorld(seed);w.openLife(req('life-open'));w.openProperty(req('property-open'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
  const plots=HOUSE_LAYOUT.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',cropCycle:'adaptive'}));
  w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});w.toolControl({...req('tool-control'),action:{type:'TOOL_ENABLE'}});
  walk(w.propertyState().storages['house-cabinet']);submit({type:'PROPERTY_TAKE',itemId:basket,receiptId:'prop-basket-replay'});
  walk(w.lifeState().fridge);submit({type:'LIFE_TAKE',food:'bread',receiptId:'food-basket-replay'});if(autonomous)submit({type:'LIFE_EAT',food:'bread',receiptId:'food-basket-eat'});submit({type:'LIFE_SUPPLY_ASSIGN',food:'bread'});
  walk(w.lifeState().supply.depot);if(autonomous)dispatchFoodSupply(createFoodSupplyPort(w),HOUSE_LAYOUT,null,{adaptive:true,basketPilot:true});else submit({type:'LIFE_SUPPLY_PICKUP',basketId:basket});assert.equal(w.lifeState().supply.task.quantity,8);assert.equal(w.propertyState().maintenance.durability[basket],35);reopen();
  walk(w.lifeState().fridge);submit({type:'LIFE_SUPPLY_DEPOSIT'});assert.equal(w.lifeState().supply.delivered.bread,8);assert.equal(w.lifeState().supply.task,null);assert.equal(w.propertyState().maintenance.durability[basket],35);reopen();
 }finally{c?.close();rmSync(dir,{recursive:true,force:true});}
});

test('full destination never consumes basket wear or loses carried cargo',()=>{const f=fixture();f.take();f.assign();f.s.life.fridge.stock.bread=36;const before=structuredClone(f.s);assert.throws(()=>f.pickup(),/LIFE_SUPPLY_BASKET_NO_GAIN/);assert.deepEqual(f.s,before);f.s.life.fridge.stock.bread=3;f.pickup();f.place(f.s.life.fridge);f.s.simMinute++;f.s.life.fridge.stock.bread=35;const loaded=structuredClone(f.s);assert.throws(()=>prepareLifeAction(f.s,{type:'LIFE_SUPPLY_DEPOSIT',actorId}),/LIFE_SUPPLY_INVALID_DELIVERY/);assert.deepEqual(f.s,loaded);assert.equal(f.s.life.supply.task.quantity,8);});

test('SQLite shared basket acquisition, delivery, return with cold restarts',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {createLivingCore}=await import('../index.mjs');const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');const {supplyStationApproach,dispatchFoodSupply}=await import('./food-supply-policy.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-basket-pilot-')),databaseFile=join(dir,'world.sqlite');
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.basketSupply=1;seed.localSpace.autonomy.intervalMinutes=1440;delete seed.socialContacts;delete seed.homeRecovery;
 let c,w,serial=0;const req=(prefix='basket-pilot')=>({idempotencyKey:`${prefix}-basket-pilot-${++serial}`,expectedVersion:w.frame().worldVersion});
 const submit=a=>w.npc(actorId).submit({...req(),action:{actorId,...a}});const advance=minutes=>w.advance({...req(),minutes},{includeSnapshot:false});
 const reopen=()=>{const proof=w.verify(),life=w.lifeState(),prop=w.propertyState();c.close();c=createLivingCore({databaseFile});w=c.createWorld(seed);assert.deepEqual(w.verify(),proof);assert.deepEqual(w.lifeState(),life);assert.deepEqual(w.propertyState(),prop);};
 const walk=station=>{for(let attempt=0;attempt<40;attempt++){
  const snapshot=w.frame(),a=snapshot.residents.find(r=>r.id===actorId);if(a.localGoal){advance(10);continue;}
  if(a.contextId===station.contextId&&Math.max(Math.abs(a.localTile.x-station.x),Math.abs(a.localTile.y-station.y))<=1)return;
  const p=supplyStationApproach({snapshot,layout:HOUSE_LAYOUT,personId:actorId,station,care:null,preferShortcuts:true});if(!p?.action){advance(5);continue;}
  submit(p.action);advance(p.action.type==='MOVE_LOCAL'?Math.max(1,Math.min(60,p.steps)):1);
 }throw Error('pilot fixture route failed: '+JSON.stringify(station));};
 try{
  c=createLivingCore({databaseFile});w=c.createWorld(seed);w.openLife(req('life-open'));w.openProperty(req('property-open'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
  const plots=HOUSE_LAYOUT.furniture.filter(f=>f.kind==='gardenbed').map(f=>({id:f.id,x:f.x+Math.floor(f.w/2),y:f.y-1,contextId:'park',cropCycle:'adaptive'}));
  w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});w.toolControl({...req('tool-control'),action:{type:'TOOL_ENABLE'}});
  walk(w.lifeState().fridge);submit({type:'LIFE_TAKE',food:'bread',receiptId:'food-basket-replay'});submit({type:'LIFE_EAT',food:'bread',receiptId:'food-basket-eat'});submit({type:'LIFE_SUPPLY_ASSIGN',food:'bread'});
  const returnChecks=[];const dispatch=()=>dispatchFoodSupply(createFoodSupplyPort(w),HOUSE_LAYOUT,null,{adaptive:true,basketPilot:true,basketAcquisitionPilot:true,basketReturnObserver:row=>returnChecks.push(row)});
  const progress=(predicate,label)=>{for(let n=0;n<350;n++){
   if(predicate())return;
   dispatch();advance(1);
  }throw Error(label+': '+JSON.stringify({task:w.lifeState().supply.task,basket:w.propertyState().items[basket],hunger:w.lifeState().hunger[actorId],actor:w.frame().residents.find(r=>r.id===actorId)}));};
  progress(()=>w.propertyState().items[basket].location.kind==='CARRIED','acquire');
  assert.equal(w.propertyState().items[basket].location.id,actorId);
  assert.match(w.propertyState().history.at(-1).id,/^prop-basket-supply-take-/);reopen();
  progress(()=>w.lifeState().supply.task?.phase==='DELIVER','pickup');
  assert.equal(w.lifeState().supply.task.quantity,8);assert.equal(w.propertyState().maintenance.durability[basket],35);reopen();
  progress(()=>w.lifeState().supply.delivered.bread===8,'delivery');reopen();
  progress(()=>w.propertyState().items[basket].location.kind==='STORAGE','return');
  assert.equal(w.propertyState().items[basket].location.id,'house-cabinet');assert.equal(w.propertyState().maintenance.durability[basket],35);
  assert.match(w.propertyState().history.at(-1).id,/^prop-basket-supply-return-/);assert.ok(returnChecks.some(r=>r.reason==='RETURN_ACCEPTED'&&r.itemId===basket&&r.actorId===actorId));reopen();

 }finally{c?.close();rmSync(dir,{recursive:true,force:true});}
});

