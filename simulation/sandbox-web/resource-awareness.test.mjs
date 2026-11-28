import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResourceAwareness,rankResourcePurchases} from './resource-awareness.mjs';
import {dispatchHouseholdProcurement} from './household-procurement-policy.mjs';
import {UNIT_PRICES_CENTS as prices} from '../dist/core/domain-household.js';
function fixture(){
 const people=Array.from({length:6},(_,i)=>({id:`p${i}`,localTile:{x:i,y:1}}));
 const h={pricesCents:prices,balanceCents:60000,marketAvailable:{bread:96,apple:96},marketReserved:{bread:0,apple:0},pending:null,history:[]};
 const l={fridge:{stock:{bread:4,apple:4}},supply:{remaining:{bread:48,apple:48},task:null},residents:Object.fromEntries(people.map(p=>[p.id,{inventory:{bread:0,apple:0}}]))};
 const calls=[];const world={householdState:()=>h,lifeState:()=>l,frame:()=>({worldVersion:123,simMinute:480,residents:people}),careState:()=>null,waterState:()=>null,npc:id=>({submit:r=>calls.push(r.action)}),householdControl:r=>calls.push(r.action)};
 return {people,h,l,calls,world,signal:()=>projectResourceAwareness(l,h,people,null,480),dispatch:()=>dispatchHouseholdProcurement(world,{resourceAwareness:true})};
}
test('physical ready stock differs from depot and reserved future delivery; no double subtraction of cash',()=>{
 const {l,h,signal}=fixture();l.supply.task={phase:'DELIVER',food:'bread',quantity:4};l.supply.remaining.bread-=4;
 h.pending={id:'x',food:'apple',quantity:12,deliverAt:570};h.deliveryDelay={orderId:'x',deliverAfter:630};h.balanceCents-=1440;
 const s=signal();assert.equal(s.stockDays,52*(35+22)/288);assert.equal(s.includingPendingDays,(52*57+12*22)/288);assert.equal(s.pendingDueInMinutes,150);assert.equal(s.financial.balanceCents,58560);assert.equal(s.logisticsNeeded,false);assert.equal(s.expectedIncomeCents,null);
});
test('wealthy household stops buying unnecessary supplies; legacy mode remains unchanged',()=>{
 const f=fixture();f.dispatch();assert.equal(f.calls.length,0);dispatchHouseholdProcurement(f.world);assert.equal(f.calls[0].type,'HOUSEHOLD_ORDER');
});
test('cash shortage reduces stock target, buys when necessary and never overspends',()=>{
 const f=fixture();f.l.fridge.stock={bread:0,apple:0};f.l.supply.remaining={bread:0,apple:14};f.h.balanceCents=500;assert.equal(f.signal().targetDays,1);f.dispatch();assert.equal(f.calls.length,0);
 f.l.supply.remaining.apple=0;f.dispatch();assert.deepEqual(f.calls[0],{type:'HOUSEHOLD_ORDER',actorId:'p0',food:'apple',quantity:4});
 f.h.balanceCents=0;f.calls.length=0;f.dispatch();assert.equal(f.calls.length,0);
});
test('food exhaustion permits cheapest viable alternative; ranking respects actual domain ceiling',()=>{
 const f=fixture();f.l.fridge.stock={bread:0,apple:0};f.l.supply.remaining={bread:0,apple:0};f.h.marketAvailable.apple=0;f.dispatch();assert.equal(f.calls[0].food,'bread');
 const ranked=rankResourcePurchases(f.signal(),[{food:'apple',onHand:53,threshold:52,available:20,affordable:20}],prices);assert.deepEqual(ranked,[]);
});
test('forecast differentiates private stock, missing prices and separate households',()=>{
 const f=fixture();f.l.fridge.stock={bread:0,apple:0};f.l.supply.remaining={bread:0,apple:0};f.l.residents.p0.inventory.bread=100;
 assert.equal(f.signal().stockDays,0);assert.equal(f.signal().horizons[2].uncoveredPoints,2016);assert.ok(f.signal().horizons[2].foodCostLowerBoundCents>0);
 assert.equal(projectResourceAwareness(f.l,f.h,f.people,{residentId:'p0'}).residentCount,5);
 f.h.pricesCents={};assert.equal(f.signal(),null);
});
test('pending deliveries are not reordered and delayed deliveries wait',()=>{
 const f=fixture();f.l.fridge.stock={bread:0,apple:0};f.l.supply.remaining={bread:0,apple:0};f.h.pending={id:'pending',food:'apple',quantity:12,deliverAt:570};f.dispatch();assert.deepEqual(f.calls,[]);
});

import {paidWorkMotivation} from './task-policy-values.mjs';
test('paid work has distinct household reserve and own earning motives; no legacy claim becomes a wallet',()=>{
 const f=fixture(),opt={adaptive:true,residentCount:6,simMinute:480,livelihood:{completed:[]}};
 assert.equal(paidWorkMotivation(f.h,null,'p0',null,opt).reason,'PAID_WORK_PERSONAL_OPPORTUNITY');
 opt.livelihood.completed.push({actorId:'p0',completedAt:460});
 assert.equal(paidWorkMotivation(f.h,null,'p0',null,opt).eligible,false);
 f.h.balanceCents=1000;const low=paidWorkMotivation(f.h,null,'p0',null,opt);assert.equal(low.reason,'PAID_WORK_HOUSEHOLD_RESERVE');assert.ok(low.pressure>0);
 f.h.balanceCents=60000;assert.equal(paidWorkMotivation(f.h,{wallets:{p0:{balanceCents:100}}},'p0',null,opt).eligible,true);
 assert.equal(paidWorkMotivation(f.h,{wallets:{p0:{balanceCents:5000}}},'p0',null,opt).eligible,false);
 assert.equal(paidWorkMotivation(f.h,null,'p0').eligible,false);
});

import {preferCoordinatedPurchases} from './resource-awareness.mjs';
function coordinationFixture(){
 const f=fixture();f.l.fridge.stock={bread:0,apple:3};f.l.supply.remaining={bread:2,apple:14};f.l.supply.task={phase:'COLLECT',food:'bread',quantity:0,actorId:'p1'};return f;
}
const coordinated=f=>dispatchHouseholdProcurement(f.world,{resourceAwareness:true,coordinationPilot:true});
test('coordination chooses eligible bread for an existing collection and retains cheap legacy alternative',()=>{
 const f=coordinationFixture();f.dispatch();assert.equal(f.calls.pop().food,'apple');coordinated(f);assert.deepEqual(f.calls.pop(),{type:'HOUSEHOLD_ORDER',actorId:'p0',food:'bread',quantity:12});
});
test('no collection, nonempty bread fridge, sufficient depot or empty other fridge keep baseline',()=>{
 for(const mutate of [f=>f.l.supply.task=null,f=>f.l.supply.task.phase='DELIVER',f=>f.l.fridge.stock.bread=1,f=>f.l.supply.remaining.bread=4,f=>f.l.fridge.stock.apple=0]){const f=coordinationFixture();mutate(f);coordinated(f);assert.equal(f.calls[0].food,'apple');}
});
test('cash reserve, unavailable product, pending order and price premium preserve existing guards',()=>{
 for(const mutate of [f=>f.h.balanceCents=3*f.signal().financial.basketCents+1000,f=>f.h.marketAvailable.bread=0]){const f=coordinationFixture();mutate(f);coordinated(f);assert.equal(f.calls[0].food,'apple');}
 const f=coordinationFixture();f.h.pending={food:'apple',quantity:12,deliverAt:570};coordinated(f);assert.deepEqual(f.calls,[]);
 const g=coordinationFixture(),ranked=[{food:'apple',quantity:12},{food:'bread',quantity:12}];assert.equal(preferCoordinatedPurchases(g.signal(),ranked,{bread:300,apple:120},g.l.supply.task),ranked);
});
test('coordination leaves inputs unchanged and never introduces or resizes an offer',()=>{
 const f=coordinationFixture(),signal=f.signal(),ranked=[{food:'apple',quantity:12},{food:'bread',quantity:3}],before=structuredClone({signal,ranked});const actual=preferCoordinatedPurchases(signal,ranked,prices,f.l.supply.task);assert.deepEqual(actual,[ranked[1],ranked[0]]);assert.deepEqual({signal,ranked},before);assert.equal(preferCoordinatedPurchases(signal,[ranked[0]],prices,f.l.supply.task).length,1);
});
test('rejected coordinated order falls back to the original eligible food',()=>{
 const f=coordinationFixture();f.world.npc=id=>({submit:r=>{if(r.action.food==='bread')throw Object.assign(Error('unavailable'),{code:'HOUSEHOLD_MARKET_EMPTY'});f.calls.push(r.action);}});coordinated(f);assert.equal(f.calls[0].food,'apple');
});
