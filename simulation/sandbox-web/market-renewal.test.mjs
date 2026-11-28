import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed,WORLD_ID} from './house-fixture.mjs';
import {dispatchHouseholdProcurement} from './household-procurement-policy.mjs';
import {prepareHouseholdAction,applyHouseholdEvent,validateHousehold,MARKET_DAILY_OUTPUT,HOUSEHOLD_ARCHIVE_AT} from '../dist/core/domain-household.js';

const TOKEN='p2c-market-renewal-test';

test('purchase archive preserves receipts for delayed and open orders, spending and stock',()=>{
 const s={version:0,simMinute:480,people:{lea:{id:'lea',kind:'NPC'}},scheduler:{agents:{lea:{transit:null}}},
  localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{lea:{tile:{x:1,y:1}}}},
  life:{schemaVersion:2,fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0},task:null},residents:{lea:{inventory:{bread:0,apple:0}}}}};
 const submit=action=>{
  const event=prepareHouseholdAction(s,action);
  applyHouseholdEvent(s,event.type,event.payload);s.version++;
 };
 const host=type=>submit({type,actorId:'world'});
 const order=()=>submit({type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:1});
 host('HOUSEHOLD_OPEN');
 order();host('HOUSEHOLD_DELAY_DELIVERY');
 s.simMinute=s.household.deliveryDelay.deliverAfter;
 host('HOUSEHOLD_DELIVER');
 order();s.simMinute=s.household.pending.deliverAt;host('HOUSEHOLD_DELIVER');
 for(let i=2;i<HOUSEHOLD_ARCHIVE_AT/2;i++){order();host('HOUSEHOLD_CANCEL');}
 order();
 validateHousehold(s);
 const {pending,deliveryDelay,balanceCents,reservedCents,spentCents,delivered}=s.household;
 host('HOUSEHOLD_ARCHIVE');
 validateHousehold(s);
 assert.deepEqual(s.household.archived,{orders:128,delivered:{bread:1,apple:0},spentCents:225});
 assert.equal(s.household.history.filter(r=>r.id===deliveryDelay.orderId).length,2);
 assert.deepEqual({pending:s.household.pending,deliveryDelay:s.household.deliveryDelay,balanceCents:s.household.balanceCents,
  reservedCents:s.household.reservedCents,spentCents:s.household.spentCents,delivered:s.household.delivered},
  {pending,deliveryDelay,balanceCents,reservedCents,spentCents,delivered});
 s.simMinute=pending.deliverAt;
 host('HOUSEHOLD_DELIVER');validateHousehold(s);
 assert.equal(s.household.delivered.bread,3);
});

test('daily outside market production stays a paid, delayed opportunity; SQLite cold reopen agrees',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-market-cycle-'));
 const databaseFile=join(dir,'world.sqlite');
 const seed=makeHouseSeed(17);seed.simMinute=1439; // Small dedicated test fixture, not a user-world migration.
 let core;
 try{
  core=createLivingCore({databaseFile,exclusiveWorldId:WORLD_ID});
  let world=core.createWorld(seed);
  world.openLife({idempotencyKey:'life-open-near-day',expectedVersion:world.frame().worldVersion});
  world.householdControl({idempotencyKey:'household-control-open-near-day',
   expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_OPEN'}});
  const start=world.householdState(),baseDepot=world.lifeState().supply.remaining.bread;
  world.npc('lea').submit({expectedVersion:world.frame().worldVersion,
   idempotencyKey:'p2c-verified-order-start',
   action:{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:12}});
  const afterOrder=world.householdState();
  assert.equal(afterOrder.marketAvailable.bread,84);
  assert.equal(afterOrder.balanceCents,start.balanceCents-12*225);
  assert.equal(world.lifeState().supply.remaining.bread,baseDepot,'Order must not generate depot food');
  assert.throws(()=>world.householdControl({idempotencyKey:'household-control-market-too-early',
   expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_MARKET_SUPPLY'}}),
   e=>e.code==='HOUSEHOLD_MARKET_CYCLE_NOT_DUE');
  // Controlled domain-time advance: intentionally NOT a simulated autonomous day.
  world.advance({idempotencyKey:'p2c-verified-advance-90',expectedVersion:world.frame().worldVersion,minutes:90},
   {includeSnapshot:false});
  assert.equal(world.frame().simMinute,1529);
  world.householdControl({idempotencyKey:'household-control-arrival-market-test',
   expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_DELIVER'}});
  assert.equal(world.lifeState().supply.remaining.bread,baseDepot+12);
  world.householdControl({idempotencyKey:'household-control-market-cycle-one',
   expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_MARKET_SUPPLY'}});
  const production=world.householdState();
  assert.equal(production.marketProduction.cycles,1);
  assert.deepEqual(production.marketProduction.produced,{bread:12,apple:0});
  assert.deepEqual(production.marketAvailable,{bread:96,apple:96});
  assert.equal(production.spentCents,2700);
  assert.equal(world.lifeState().supply.remaining.bread,baseDepot+12,'Outside production cannot add depot food');
  assert.throws(()=>world.householdControl({idempotencyKey:'household-control-market-cycle-replay',
   expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_MARKET_SUPPLY'}}),
   e=>e.code==='HOUSEHOLD_MARKET_CYCLE_NOT_DUE');
  assert.equal(world.lifeState().fridge.stock.bread,4,'Kitchen still requires a real transport task');
  const proof=world.verify(),expected=world.householdState();
  core.close();core=null;
  core=createLivingCore({databaseFile,exclusiveWorldId:WORLD_ID});
  world=core.createWorld(seed);
  assert.deepEqual(world.householdState(),expected);
  assert.deepEqual(world.verify(),proof);
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});

test('host offers market production only when the cycle is due and there is space',()=>{
 const calls=[];
 const world={householdState:()=>({pending:null,marketAvailable:{bread:84,apple:96},marketReserved:{bread:0,apple:0}}),
  lifeState:()=>({supply:{remaining:{bread:48,apple:48}},fridge:{stock:{bread:4,apple:4}},residents:{}}),
  frame:()=>({simMinute:1440,worldVersion:42,residents:[]}),
  householdControl:action=>calls.push(action)};
 dispatchHouseholdProcurement(world);
 assert.equal(calls.length,1);
 assert.equal(calls[0].action.type,'HOUSEHOLD_MARKET_SUPPLY');
 assert.equal(calls[0].expectedVersion,42);
});

test('daily restock is quantity-limited, validated and never bypasses market capacity',()=>{
 const s={version:3,simMinute:1440,people:{lea:{id:'lea',kind:'NPC'}},scheduler:{agents:{lea:{transit:null}}},
  localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{lea:{tile:{x:1,y:1}}}},
  life:{schemaVersion:2,fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0},task:null},residents:{lea:{inventory:{bread:0,apple:0}}}}};
 let event=prepareHouseholdAction(s,{type:'HOUSEHOLD_OPEN',actorId:'world'});
 applyHouseholdEvent(s,event.type,event.payload);
 s.simMinute=480;
 event=prepareHouseholdAction(s,{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:7});
 applyHouseholdEvent(s,event.type,event.payload);
 s.simMinute=1440;
 event=prepareHouseholdAction(s,{type:'HOUSEHOLD_DELIVER',actorId:'world'});
 applyHouseholdEvent(s,event.type,event.payload);
 event=prepareHouseholdAction(s,{type:'HOUSEHOLD_MARKET_SUPPLY',actorId:'world'});
 assert.deepEqual(event.payload.amounts,{bread:7,apple:0});
 applyHouseholdEvent(s,event.type,event.payload);
 assert.deepEqual(s.household.marketAvailable,{bread:96,apple:96});
 assert.deepEqual(s.household.marketProduction.produced,{bread:7,apple:0});
 validateHousehold(s);
 assert.throws(()=>prepareHouseholdAction(s,{type:'HOUSEHOLD_MARKET_SUPPLY',actorId:'world'}),
  e=>e.code==='HOUSEHOLD_MARKET_CYCLE_NOT_DUE');
 s.simMinute=2880;
 assert.throws(()=>prepareHouseholdAction(s,{type:'HOUSEHOLD_MARKET_SUPPLY',actorId:'world'}),
  e=>e.code==='HOUSEHOLD_MARKET_FULL');
 assert.deepEqual(MARKET_DAILY_OUTPUT,{bread:12,apple:12});
});

test('household spending may use actually earned income beyond opening budget',()=>{
 // Ledger-only regression for the cap: no synthetic earnings are placed in a real world.
 const state={version:3,simMinute:480,people:{lea:{id:'lea',kind:'NPC'}},scheduler:{agents:{lea:{transit:null}}},
  localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{lea:{tile:{x:1,y:1}}}},
  life:{schemaVersion:2,fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0},task:null},residents:{lea:{inventory:{bread:0,apple:0}}}},
  livelihood:{earnedCents:20000}};
 let e=prepareHouseholdAction(state,{type:'HOUSEHOLD_OPEN',actorId:'world'});
 applyHouseholdEvent(state,e.type,e.payload);
 state.household.balanceCents+=20000;
 for(let i=0;i<28;i++){
  state.simMinute=1440*(i+1);
  if(state.household.marketAvailable.bread<12){
   e=prepareHouseholdAction(state,{type:'HOUSEHOLD_MARKET_SUPPLY',actorId:'world'});
   applyHouseholdEvent(state,e.type,e.payload);
  }
  state.version++;
  e=prepareHouseholdAction(state,{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:12});
  applyHouseholdEvent(state,e.type,e.payload);
  state.simMinute+=90;
  e=prepareHouseholdAction(state,{type:'HOUSEHOLD_DELIVER',actorId:'world'});
  applyHouseholdEvent(state,e.type,e.payload);
  state.life.supply.remaining.bread=0; // Consumption is outside this ledger-only fixture.
 }
 assert.equal(state.household.spentCents,75600);
 assert.equal(state.household.balanceCents,4400);
 validateHousehold(state);
});

test('cancelled delayed order restores escrow; versioned stale delivery and duplicate cancellation cannot affect a new order',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-cancel-order-'));
 const databaseFile=join(dir,'world.sqlite'),seed=makeHouseSeed(17);
 let core,world,serial=0;
 try{
  const open=()=>{core=createLivingCore({databaseFile,exclusiveWorldId:WORLD_ID});world=core.createWorld(seed);};
  open();
  const control=type=>world.householdControl({idempotencyKey:`household-control-qa8-order-test-${++serial}`,expectedVersion:world.frame().worldVersion,action:{type}});
  const order=food=>world.npc('lea').submit({idempotencyKey:`qa8-household-order-${++serial}`,expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_ORDER',actorId:'lea',food,quantity:12}});
  world.openLife({idempotencyKey:'life-open-qa8-cancel',expectedVersion:world.frame().worldVersion});control('HOUSEHOLD_OPEN');
  const initial=world.householdState(),depot=structuredClone(world.lifeState().supply.remaining);
  order('bread');control('HOUSEHOLD_DELAY_DELIVERY');
  const cancel={idempotencyKey:'household-control-qa8-cancel-once',expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_CANCEL'}};
  const staleArrival={idempotencyKey:'household-control-qa8-old-arrival',expectedVersion:world.frame().worldVersion,action:{type:'HOUSEHOLD_DELIVER'}};
  world.householdControl(cancel);
  const cancelled=world.householdState();
  for(const key of ['balanceCents','reservedCents','spentCents','marketAvailable','marketReserved','delivered'])assert.deepEqual(cancelled[key],initial[key]);
  assert.equal(cancelled.pending,null);assert.deepEqual(world.lifeState().supply.remaining,depot);
  const proof=world.verify();
  assert.equal(world.householdControl(cancel).duplicate,true);
  assert.throws(()=>control('HOUSEHOLD_CANCEL'),e=>e.code==='HOUSEHOLD_NO_PENDING_ORDER');
  assert.deepEqual(world.verify(),proof);
  core.close();core=null;open();assert.deepEqual(world.verify(),proof);
  order('apple');const pending=world.householdState().pending,afterNewOrder=world.verify();
  assert.throws(()=>world.householdControl(staleArrival),e=>e.code==='STALE_WORLD');
  assert.equal(world.householdControl(cancel).duplicate,true);
  assert.throws(()=>control('HOUSEHOLD_DELIVER'),e=>e.code==='HOUSEHOLD_DELIVERY_NOT_DUE');
  assert.deepEqual(world.verify(),afterNewOrder);assert.deepEqual(world.householdState().pending,pending);
  world.advance({idempotencyKey:'qa8-cancel-advance',expectedVersion:world.frame().worldVersion,minutes:90},{includeSnapshot:false});
  control('HOUSEHOLD_DELIVER');
  const delivered=world.householdState();assert.equal(delivered.pending,null);assert.equal(delivered.reservedCents,0);
  assert.equal(delivered.spentCents,initial.spentCents+pending.amountCents);
  assert.deepEqual(world.lifeState().supply.remaining,{...depot,apple:depot.apple+12});
  const finalProof=world.verify();core.close();core=null;open();assert.deepEqual(world.verify(),finalProof);
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});
