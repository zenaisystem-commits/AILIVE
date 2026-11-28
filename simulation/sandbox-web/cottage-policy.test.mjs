import test from 'node:test';
import assert from 'node:assert/strict';
import {createCottagePort} from './operational-world-ports.mjs';
import {dispatchCottageSupply} from './cottage-policy.mjs';
import {DELIVERY_MINUTES} from '../dist/core/domain-household.js';

test('cottage orders wait for the resident to return from transit while deliveries still proceed',()=>{
 const calls=[];
 const cottage={residentId:'tessa',rainDay:0,pending:null,stock:{bread:0,apple:0},balanceCents:2400};
 const actor={id:'tessa',localTile:null,transit:{toContextId:'park'}};
 let minute=480;
 const world={cottageState:()=>cottage,frame:()=>({simMinute:minute,worldVersion:12,residents:[actor]}),
  householdState:()=>({marketAvailable:{bread:4,apple:4},pricesCents:{bread:225,apple:50}}),
  lifeState:()=>({residents:{tessa:{inventory:{bread:0,apple:0}}}}),
  npc:id=>({submit:request=>calls.push({id,request})}),cottageControl:request=>calls.push(request)};
 dispatchCottageSupply(world);
 assert.equal(calls.length,0);
 cottage.pending={food:'bread',orderedAt:minute-DELIVERY_MINUTES};
 dispatchCottageSupply(world);
 assert.equal(calls[0].type,'COTTAGE_DELIVER');
 cottage.pending=null;
 actor.localTile={x:1,y:1};actor.transit=null;
 dispatchCottageSupply(world);
 assert.equal(calls[1].id,'tessa');
 assert.equal(calls[1].request.action.type,'COTTAGE_ORDER');
});

function serviceFixture(){
 const calls=[];const frame={simMinute:600,worldVersion:12,residents:[{id:'tessa',activity:'WAIT',localTile:{x:2,y:1}},{id:'lea',activity:'WAIT',localTile:{x:1,y:1}}]};
 const cottage={residentId:'tessa',rainDay:0,pending:null,stock:{bread:0,apple:0},balanceCents:2400};
 const authority={ruleVersion:2,founderIds:['lea'],mandates:{}};const life={hunger:{lea:40,tessa:90},residents:{tessa:{inventory:{bread:0,apple:0}}}};
 const household={marketAvailable:{bread:4,apple:4},pricesCents:{bread:225,apple:120}};
 let initiative=8;
 const world={frame:()=>frame,cottageState:()=>cottage,founderAuthorityState:()=>authority,lifeState:()=>life,householdState:()=>household,careState:()=>null,
 npc:id=>({personality:()=>({traits:{initiative}}),submit:({action})=>{assert.equal(id,action.actorId);calls.push(action);}})};
 return {calls,frame,cottage,authority,life,household,world,initiative:n=>initiative=n};
}
test('V2 household requests first, then a willing founder acquires a mandate and approves the exact request',()=>{
 const f=serviceFixture();dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[{type:'COTTAGE_REQUEST',actorId:'tessa',food:'bread'}]);
 f.cottage.request={id:'cottage-request-13',residentId:'tessa',food:'bread',costCents:900,expiresAt:780};
 f.frame.simMinute=605;f.frame.worldVersion++;
 dispatchCottageSupply(f.world);assert.deepEqual(f.calls.at(-1),{type:'FOUNDER_MANDATE_SET',actorId:'lea',scope:'PROCUREMENT',expiresAt:665});
 f.authority.mandates.lea={PROCUREMENT:665};f.frame.simMinute=610;f.frame.worldVersion++;
 dispatchCottageSupply(f.world);assert.deepEqual(f.calls.at(-1),{type:'COTTAGE_REQUEST_APPROVE',actorId:'lea',requestId:'cottage-request-13'});
});
test('V2 service waits if no willing founder or goods/funds; expiry allows a fresh resident request',()=>{
 const f=serviceFixture();f.cottage.request={id:'cottage-request-13',residentId:'tessa',food:'bread',costCents:900,expiresAt:780};
 f.initiative(1);dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[]);
 f.initiative(8);f.life.hunger.lea=90;dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[]);
 f.life.hunger.lea=30;f.cottage.balanceCents=0;dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[]);
 f.cottage.balanceCents=2400;f.frame.simMinute=780;dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[{type:'COTTAGE_REQUEST',actorId:'tessa',food:'bread'}]);
});
test('V1 does not implicitly get the V2 request mechanism; authorized pending delivery still settles',()=>{
 const f=serviceFixture();f.authority.ruleVersion=1;dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[]);
 f.cottage.pending={food:'bread',orderedAt:600-DELIVERY_MINUTES};f.world.cottageControl=x=>f.calls.push(x);
 dispatchCottageSupply(f.world);assert.equal(f.calls[0].type,'COTTAGE_DELIVER');
});
test('locally replenished cottage withdraws its own obsolete import request and does not spend',()=>{
 const f=serviceFixture();f.cottage.request={id:'cottage-request-13',residentId:'tessa',food:'bread',costCents:900,expiresAt:780};
 f.life.residents.tessa.inventory.apple=3;
 f.frame.residents[0].activity='WORK';dispatchCottageSupply(f.world);assert.deepEqual(f.calls,[]);
 f.frame.residents[0].activity='WAIT';dispatchCottageSupply(f.world);
 assert.deepEqual(f.calls,[{type:'COTTAGE_REQUEST_CANCEL',actorId:'tessa',requestId:'cottage-request-13'}]);
});
test('expected stale authorization defers without swallowing unrelated errors',()=>{
 const f=serviceFixture();f.world.npc=()=>({submit:()=>{throw Object.assign(new Error('denied'),{code:'COTTAGE_REQUEST_DENIED'});}});
 assert.doesNotThrow(()=>dispatchCottageSupply(f.world));
 f.world.npc=()=>({submit:()=>{throw Object.assign(new Error('unexpected'),{code:'UNEXPECTED'});}});
 assert.throws(()=>dispatchCottageSupply(f.world),/unexpected/);
});

test('productive cottage port preserves the resident request, founder mandate, approval and delivery sequence',()=>{
 const f=serviceFixture();f.world.cottageControl=x=>f.calls.push(x);
 const port=createCottagePort(f.world);
 dispatchCottageSupply(port);
 f.cottage.request={id:'cottage-request-13',residentId:'tessa',food:'bread',costCents:900,expiresAt:780};
 f.frame.simMinute=605;f.frame.worldVersion++;
 dispatchCottageSupply(port);
 f.authority.mandates.lea={PROCUREMENT:665};f.frame.simMinute=610;f.frame.worldVersion++;
 dispatchCottageSupply(port);
 f.cottage.request=null;f.cottage.pending={food:'bread',orderedAt:610-DELIVERY_MINUTES};
 dispatchCottageSupply(port);
 assert.deepEqual(f.calls.map(x=>x.type),['COTTAGE_REQUEST','FOUNDER_MANDATE_SET','COTTAGE_REQUEST_APPROVE','COTTAGE_DELIVER']);
});
