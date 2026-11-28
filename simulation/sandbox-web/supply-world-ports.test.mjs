import test from 'node:test';
import assert from 'node:assert/strict';
import {createWaterPort,createCatchmentPort,createPropertyPort,createFoodSupplyPort,createDepotRouteAdviser} from './operational-world-ports.mjs';
import {WATER_CATCHMENT_SUMMARY} from '../dist/core/domain-water.js';
import {readFileSync} from 'node:fs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
function fixture(){
 const actions=[],water={task:{actorId:'mia',phase:'COLLECT'},relayCandidates:['jonas']},life={supply:{task:{actorId:'mia',phase:'COLLECT'}}};
 const item=(id,kind)=>({id,kind,quantity:1,owner:{kind:'COMMUNITY'},access:'COMMUNITY',location:{kind:'STORAGE',id:'house-cabinet'}});
 const property={items:{'water-canister':item('water-canister','water-canister'),soap:item('soap','soap'),basket:item('basket','basket')},history:[]};
 const consent={proposals:{approved:{id:'approved',summary:WATER_CATCHMENT_SUMMARY,status:'APPROVED',electorate:['mia'],votes:{mia:'YES'}},foreign:{id:'foreign',summary:'unrelated',status:'APPROVED'}}};
 const world=Object.fromEntries([...new Set(Object.values(policy.ports).flatMap(p=>p.reads))].map(k=>[k,()=>null]));
 Object.assign(world,{frame:()=>({worldVersion:2,simMinute:10,residents:[{id:'mia'},{id:'jonas'}]}),waterState:()=>water,lifeState:()=>life,propertyState:()=>property,communityConsentState:()=>consent,founderAuthorityState:()=>({founderIds:['mia']}),npc:id=>({personality:()=>({traits:{}}),submit:c=>{actions.push(c.action);return {ok:true};}}),waterControl:c=>{actions.push(c.action);return {ok:true};},furnishingState:o=>({o})});
 return {world,actions,water,life,property};
}
const cmd=(type,extra={},actorId='mia')=>({expectedVersion:2,idempotencyKey:'test-123',action:{type,actorId,...extra}});
const take=itemId=>cmd('PROPERTY_TAKE',{itemId,quantity:1,receiptId:'prop-123'});
const control=type=>({expectedVersion:2,idempotencyKey:'water-control-auto-2',action:{type}});
test('water, household loans and food transport cannot borrow each other’s objects',()=>{
 const {world,actions}=fixture();const water=createWaterPort(world),property=createPropertyPort(world),food=createFoodSupplyPort(world);
 for(const [p,allowed] of [[water,'water-canister'],[property,'soap'],[food,'basket']]){
  assert.equal(p.npc('mia').submit(take(allowed)).ok,true);
  for(const other of ['water-canister','soap','basket'].filter(i=>i!==allowed))assert.throws(()=>p.npc('mia').submit(take(other)),{code:'OPERATIONAL_COMMAND_INVALID'});
  assert.throws(()=>p.npc('mia').submit(cmd('PROPERTY_GIFT')),{code:'OPERATIONAL_SCOPE_DENIED'});
 }
 assert.equal(actions.length,3);assert.equal(property.waterControl,undefined);assert.equal(food.npc('mia').personality,undefined);
});
test('water assignment, relay and control are isolated from catchment project authority',()=>{
 const {world,water,property}=fixture(),p=createWaterPort(world),c=createCatchmentPort(world);
 assert.equal(p.npc('mia').submit(cmd('WATER_STEP')).ok,true);
 assert.throws(()=>p.npc('jonas').submit(cmd('WATER_STEP',{},'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.waterControl(control('WATER_CATCHMENT_DELIVER')),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>c.waterControl(control('WATER_RECHARGE')),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.equal(p.waterControl(control('WATER_OBSERVE')).ok,true);
 assert.equal(c.npc('mia').submit(cmd('WATER_CATCHMENT_ORDER',{proposalId:'approved'})).ok,true);
 assert.throws(()=>c.npc('mia').submit(cmd('COMMUNITY_VOTE',{proposalId:'foreign',vote:'YES'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>c.npc('mia').submit(cmd('FOUNDER_MANDATE_SET',{scope:'ADMISSION',expiresAt:70})),{code:'OPERATIONAL_COMMAND_INVALID'});
 water.task=null;property.items['water-canister'].location={kind:'CARRIED',id:'mia'};
 assert.equal(p.npc('mia').submit(cmd('PROPERTY_HANDOVER',{itemId:'water-canister',recipientId:'jonas',receiptId:'prop-relay'})).ok,true);
});
test('food transport is bound to the task actor and reads detached limited snapshots',()=>{
 const {world,life}=fixture(),p=createFoodSupplyPort(world);
 assert.equal(p.npc('mia').submit(cmd('LIFE_SUPPLY_PICKUP',{basketId:'basket'})).ok,true);
 assert.throws(()=>p.npc('jonas').submit(cmd('LIFE_SUPPLY_PICKUP',{},'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(cmd('LIFE_SUPPLY_PICKUP',{basketId:'soap'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(cmd('LIFE_SUPPLY_DEPOSIT',{toFridge:false})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.deepEqual(p.furnishingState({includeSpots:false}),{o:{includeSpots:false}});
 for(const args of [[],[{includeSpots:true}],[{includeSpots:false,extra:1}]])assert.throws(()=>p.furnishingState(...args),{code:'OPERATIONAL_READ_DENIED'});
 p.lifeState().supply.task.actorId='jonas';assert.equal(life.supply.task.actorId,'mia');
});

test('verification adviser cannot obtain a writable port or mutate its input and snapshots',()=>{
 const frame={residents:[{id:'mia'}]},events={items:[{sequence:1}]},routes=[{tile:{x:1,y:2}}],depot={x:1,y:1};
 const host={frame:()=>frame,events:()=>events,npc:()=>assert.fail('write escape')};
 const choose=createDepotRouteAdviser(host,({world,actorId,depot,routes})=>{
  assert.ok(Object.isFrozen(world));assert.deepEqual(Object.keys(world).sort(),['events','frame']);assert.equal(actorId,'mia');
  world.frame().residents[0].id='other';world.events({after:0,limit:500}).items[0].sequence=2;
  assert.throws(()=>world.events({after:0,limit:501}),{code:'DEPOT_EVENT_QUERY_INVALID'});
  assert.throws(()=>world.events({after:0,limit:2,extra:true}),{code:'DEPOT_EVENT_QUERY_INVALID'});
  depot.x=20;routes[0].tile.x=20;return 0;
 });
 assert.equal(choose({world:host,actorId:'mia',depot,routes}),0);assert.equal(frame.residents[0].id,'mia');assert.equal(events.items[0].sequence,1);assert.equal(depot.x,1);assert.equal(routes[0].tile.x,1);
});

test('water source, tank, relay and catchment movement cannot target unrelated stations',()=>{
 const {world,water,property,actions}=fixture(),p=createWaterPort(world),c=createCatchmentPort(world);
 water.config={well:{x:10,y:12},tank:{x:20,y:22}};
 const move=(x,y,actor='mia')=>cmd('MOVE_LOCAL',{x,y},actor);
 water.task.phase='SOURCE';p.npc('mia').submit(move(11,12));
 assert.throws(()=>p.npc('mia').submit(move(20,22)),{code:'OPERATIONAL_COMMAND_INVALID'});
 water.task.phase='TANK';p.npc('mia').submit(move(20,21));
 assert.throws(()=>p.npc('mia').submit(move(10,12)),{code:'OPERATIONAL_COMMAND_INVALID'});
 water.task.phase='PUMP';assert.throws(()=>p.npc('mia').submit(move(10,12)),{code:'OPERATIONAL_COMMAND_INVALID'});
 water.task=null;property.items['water-canister'].location={kind:'CARRIED',id:'mia'};
 world.frame=()=>({worldVersion:2,simMinute:10,residents:[{id:'mia',localTile:{x:6,y:7}},{id:'jonas'}]});
 p.npc('jonas').submit(move(7,7,'jonas'));
 assert.throws(()=>p.npc('jonas').submit(move(50,50,'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 water.catchment={deliveredAt:9,installedAt:null};c.npc('mia').submit(move(10,13));
 assert.throws(()=>c.npc('mia').submit(move(20,22)),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(actions.length,4);
});


test('cabinet journeys are bound to the current storage, including the historical P06 approach',()=>{
 const {world,water,property,actions}=fixture(),w=createWaterPort(world),p=createPropertyPort(world);
 property.storages={'house-cabinet':{x:42,y:4}};
 const move=(x,y)=>cmd('MOVE_LOCAL',{x,y});
 for(const phase of ['COLLECT','STORE']){
  water.task.phase=phase;w.npc('mia').submit(move(42,5));
  assert.throws(()=>w.npc('mia').submit(move(10,12)),{code:'OPERATIONAL_COMMAND_INVALID'});
 }
 p.npc('mia').submit(move(41,5));assert.throws(()=>p.npc('mia').submit(move(10,12)),{code:'OPERATIONAL_COMMAND_INVALID'});
 property.storages['house-cabinet']={x:29,y:4};
 world.localSpaceState=()=>({config:{houseProfile:{layoutRevision:'ALW_MAIN_LAYOUT'}}});
 w.npc('mia').submit(move(39,5));
 world.localSpaceState=()=>({config:{houseProfile:{layoutRevision:'ALW_OPEN_COMMONSPACE_PROPOSAL_P07'}}});
 assert.throws(()=>w.npc('mia').submit(move(39,5)),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(actions.length,4);
});

test('household return authority follows the current successful custody record',()=>{
 const {world,property}=fixture(),port=createPropertyPort(world);
 property.items.soap.location={kind:'CARRIED',id:'mia'};
 const store=cmd('PROPERTY_STORE',{itemId:'soap',storageId:'house-cabinet',receiptId:'prop-auto-return-2'});
 const add=(kind,id,actorId='mia')=>property.history.push({kind,id,actorId,itemId:'soap',storageId:'house-cabinet'});
 add('TAKE','prop-auto-take-1');add('STORE','prop-auto-return-1');add('TAKE','prop-craft-supply-new');
 assert.throws(()=>port.npc('mia').submit(store),{code:'OPERATIONAL_COMMAND_INVALID'});
 add('STORE','prop-other-store');add('TAKE','prop-auto-take-2');add('DENIED','prop-denied','jonas');
 assert.equal(port.npc('mia').submit(store).ok,true);
});
