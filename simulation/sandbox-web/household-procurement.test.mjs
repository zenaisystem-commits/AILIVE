import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {prepareHouseholdAction,applyHouseholdEvent,validateHousehold} from '../dist/core/domain-household.js';
import {authorizeDomain} from '../dist/core/domain-v2.js';
import {dispatchHouseholdProcurement,projectPurchaseOpportunities} from './household-procurement-policy.mjs';
const TOKEN='test-operator-token-123456789';
async function req(port,path,body){
 const response=await fetch(`http://127.0.0.1:${port}${path}`,{
  method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),Authorization:`Bearer ${TOKEN}`},
  ...(body?{body:JSON.stringify(body)}:{})});
 return {status:response.status,data:await response.json()};
}
async function step(port,minutes){
 const before=(await req(port,'/api/state')).data.world;
 const result=await req(port,'/api/advance',{minutes,expectedVersion:before.version});
 assert.equal(result.status,200,JSON.stringify(result.data));return result.data.world;
}
test('one persistent world buys finite food with reserved funds, travel time and a confirmed delivery',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-household-'));
 const databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({port:0,token:TOKEN,databaseFile});let port=await app.start();
  let current=(await req(port,'/api/state')).data.world;
  assert.equal(current.id,'ai-living-world-main');assert.equal(current.household.openingBudgetCents,60000);
  assert.equal(current.household.balanceCents,60000);assert.equal(current.household.pending,null);
  current=await step(port,1);
  const pending=current.household.pending;
  assert.ok(pending,'A low pantry should produce an autonomous purchase');
  assert.equal(pending.quantity,12);assert.equal(pending.deliverAt,481+90);
  assert.equal(current.household.reservedCents,pending.amountCents);
  assert.equal(current.household.spentCents,0);
  let supply=(await req(port,'/api/life/supply')).data.supply;
  assert.equal(supply.remaining[pending.food],48,'Ordering must not create food at the house');
  await app.stop();app=null;
  app=createSandboxServer({port:0,token:TOKEN,databaseFile,seed:17});port=await app.start();
  current=(await req(port,'/api/state')).data.world;
  assert.equal(current.id,'ai-living-world-main');assert.equal(current.household.pending.id,pending.id);
  assert.equal(current.household.balanceCents,60000-pending.amountCents);
  current=await step(port,60);assert.equal(current.household.spentCents,0);
  current=await step(port,30);
  assert.equal(current.household.delivered[pending.food],12);
  assert.equal(current.household.spentCents,pending.amountCents);
  assert.equal(current.household.marketAvailable[pending.food],84);
  supply=(await req(port,'/api/life/supply')).data.supply;
  const inTransit=supply.task?.phase==='DELIVER'&&supply.task.food===pending.food?supply.task.quantity:0;
  assert.equal(supply.remaining[pending.food]+supply.delivered[pending.food]+inTransit,
   supply.opening[pending.food]+12,'Every unit stays in the sole canonical food ledger');
  assert.equal((await req(port,'/api/reset',{})).status,404);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('purchase and cancellation respect budget, stock, authority and event conservation',()=>{
 const state={version:14,simMinute:480,people:{lea:{id:'lea',kind:'NPC'}},scheduler:{agents:{lea:{transit:null}}},
  localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{lea:{tile:{x:1,y:1},goal:null}}},
  life:{schemaVersion:2,fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0},task:null},residents:{lea:{inventory:{bread:0,apple:0}}}}};
 const opening=prepareHouseholdAction(state,{type:'HOUSEHOLD_OPEN',actorId:'world'});
 assert.equal(opening.type,'HouseholdOpenedV1');applyHouseholdEvent(state,opening.type,opening.payload);
 const initial=structuredClone(state.household);validateHousehold(state);
 assert.throws(()=>authorizeDomain(state,{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:12},'system'),(err)=>err?.code==='POLICY_DENIED');
 const orderAction={type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:12};
 state.household.balanceCents=0;
 assert.throws(()=>prepareHouseholdAction(state,orderAction),/HOUSEHOLD_INSUFFICIENT_FUNDS/);
 state.household.balanceCents=60000;state.household.marketAvailable.bread=0;
 assert.throws(()=>prepareHouseholdAction(state,orderAction),/HOUSEHOLD_MARKET_EMPTY/);
 state.household=structuredClone(initial);
 let entry=prepareHouseholdAction(state,orderAction);
 applyHouseholdEvent(state,entry.type,entry.payload);
 validateHousehold(state);
 assert.equal(state.household.reservedCents,2700);
 assert.equal(state.household.balanceCents,57300);
 assert.throws(()=>prepareHouseholdAction(state,{type:'HOUSEHOLD_DELIVER',actorId:'world'}),/HOUSEHOLD_DELIVERY_NOT_DUE/);
 entry=prepareHouseholdAction(state,{type:'HOUSEHOLD_CANCEL',actorId:'world'});
 applyHouseholdEvent(state,entry.type,entry.payload);validateHousehold(state);
 assert.deepEqual(state.household.marketAvailable,initial.marketAvailable);
 assert.equal(state.household.balanceCents,initial.balanceCents);
 assert.equal(state.household.spentCents,0);
});

test('main household procurement excludes the cottage resident’s private carried food',()=>{
 const state={version:14,simMinute:480,people:{lea:{id:'lea'},tessa:{id:'tessa'}},
  scheduler:{agents:{lea:{transit:null}}},cottage:{residentId:'tessa'},
  localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},
   positions:{lea:{tile:{x:1,y:1}}}},
  life:{schemaVersion:2,fridge:{stock:{bread:2,apple:0}},
   supply:{remaining:{bread:49,apple:0},task:null},
   residents:{lea:{inventory:{bread:1,apple:0}},tessa:{inventory:{bread:1,apple:0}}}}};
 const opening=prepareHouseholdAction(state,{type:'HOUSEHOLD_OPEN',actorId:'world'});
 applyHouseholdEvent(state,opening.type,opening.payload);
 const people=[{id:'lea'},{id:'tessa'}],action={type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:1};
 const bread=()=>projectPurchaseOpportunities(state.life,state.household,people,null,state.cottage).find(o=>o.food==='bread');
 assert.equal(bread().onHand,52);
 assert.equal(bread().candidateCount,1);
 assert.equal(prepareHouseholdAction(state,action).type,'HouseholdOrderedV2');
 assert.throws(()=>prepareHouseholdAction(state,action,true),/HOUSEHOLD_SUPPLY_SUFFICIENT/);
 state.life.supply.remaining.apple=60;
 const requests=[];
 const world={householdState:()=>state.household,lifeState:()=>state.life,
  cottageState:()=>({...state.cottage,marketReserved:{bread:0,apple:0}}),
  frame:()=>({simMinute:state.simMinute,worldVersion:state.version,residents:[
   {id:'lea',localTile:{x:1,y:1}},{id:'tessa',localTile:{x:2,y:2}}]}),
  careState:()=>null,waterState:()=>null,npc:id=>({submit:request=>requests.push({id,request})})};
 dispatchHouseholdProcurement(world);
 assert.equal(requests[0].id,'lea');
 assert.equal(requests[0].request.action.food,'bread');
 assert.equal(requests[0].request.action.type,'HOUSEHOLD_ORDER');
 state.life.residents.lea.inventory.bread++;
 assert.equal(bread().onHand,53);
 assert.throws(()=>prepareHouseholdAction(state,action),/HOUSEHOLD_SUPPLY_SUFFICIENT/);
 assert.equal(projectPurchaseOpportunities(state.life,state.household,people).find(o=>o.food==='bread').onHand,54);
 state.life.residents.lea.inventory.bread=0;
 assert.equal(prepareHouseholdAction(state,action,true).type,'HouseholdOrderedV1');
});
