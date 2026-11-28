import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {MARKET_BLUEPRINT_ID,GROCERY_BLUEPRINT_ID,buildingMarketSite} from '../dist/core/construction-catalog.js';
import {applyMarketEvent,openBuildingMarket,prepareMarketAction,validateLocalMarket} from '../dist/core/domain-local-market.js';
import {applyLifeEvent,prepareLifeAction} from '../dist/core/domain-life.js';
import {projectLocalMarket} from './local-market-policy.mjs';
import {describeConstructionProposal,listConstructionChoices} from './construction-policy.mjs';
import {describeTradeInvitation} from './settlement-development.mjs';
import {houseLayout} from './layout-registry.mjs';
import {constructionNeeds} from './settlement-needs.mjs';

test('a usable additional store and verified long kitchen deliveries can motivate a market proposal',()=>{
 const property={
  storages:{shed:{kind:'SHED',ownerKind:'COMMUNITY'}},
  items:Object.fromEntries(Array.from({length:8},(_,i)=>[i,{access:'COMMUNITY',location:{kind:'STORAGE',id:'house-cabinet'}}]))
 };
 const history=[['PICKED_UP','apple',550],['DELIVERED','apple',590],['PICKED_UP','bread',610],['DELIVERED','bread',660]]
  .map(([kind,food,minute])=>({kind,food,minute,actorId:'lea'}));
 assert.deepEqual(constructionNeeds(property,null,null,670),[]);
 const needs=constructionNeeds(property,null,null,670,{supply:{history}});
 assert.deepEqual(needs.map(need=>need.blueprintId),[MARKET_BLUEPRINT_ID]);
 assert.match(needs[0].label,/90 Minuten/);
});

for(const [blueprintId,w,h] of [[MARKET_BLUEPRINT_ID,5,4],[GROCERY_BLUEPRINT_ID,7,5]])test(`${blueprintId}: market cargo and sales require the correct tiles and conserve stock and money`,()=>{
 const building={id:'markt-westplatz',blueprintId,footprint:{x:2,y:35,w,h}};
 const site=buildingMarketSite(building);
 const people=Object.fromEntries(['courier','buyer','seller'].map(id=>[id,{kind:'NPC',contextId:'park'}]));
 const positions=Object.fromEntries(Object.keys(people).map((id,i)=>[id,{tile:{x:8,y:37+i},goal:null,contextId:'park'}]));
 const state={version:10,simMinute:600,people,
  scheduler:{agents:Object.fromEntries(Object.keys(people).map(id=>[id,{activity:'WAIT',transit:null}]))},
  localSpace:{config:{houseProfile:{foodDepot:true}},positions},
  construction:{structures:{[building.id]:building}},household:{balanceCents:1600},livelihood:{earnedCents:2400},
  life:{schemaVersion:2,history:[],fridge:{x:22,y:9,contextId:'cafe',stock:{bread:4,apple:4}},
   residents:Object.fromEntries(Object.keys(people).map(id=>[id,{inventory:{bread:0,apple:0},hungerBase:40,atMinute:600}])),
   supply:{depot:{x:10,y:37,contextId:'park'},remaining:{bread:4,apple:4},delivered:{bread:0,apple:0},task:null,history:[]}}
 };
 openBuildingMarket(state,building);
 assert.deepEqual(state.localMarket.wallets,{});
 const stall=state.localMarket.stalls[building.id];
 const haul=(type,fields={})=>{
  const event=prepareLifeAction(state,{type,actorId:'courier',...fields});
  applyLifeEvent(state,event.type,event.payload);
  state.version++;
  return event.payload.entry;
 };
 const trade=(type,actorId,fields={})=>{
  const event=prepareMarketAction(state,{type,actorId,stallId:building.id,...fields});
  applyMarketEvent(state,event.type,event.payload);
  state.version++;
  validateLocalMarket(state);
  return event.payload.receipt;
 };
 haul('LIFE_SUPPLY_ASSIGN',{food:'bread',marketId:building.id});
 assert.throws(()=>haul('LIFE_SUPPLY_PICKUP'),/LIFE_SUPPLY_NOT_AT_DEPOT/);
 positions.courier.tile={x:10,y:37};
 haul('LIFE_SUPPLY_PICKUP');
 state.simMinute++;
 assert.throws(()=>haul('LIFE_SUPPLY_DEPOSIT'),/LIFE_SUPPLY_NOT_AT_MARKET/);
 assert.throws(()=>haul('LIFE_SUPPLY_DEPOSIT',{toFridge:true}),/LIFE_SUPPLY_INVALID_DELIVERY/);
 positions.courier.tile=site.delivery;
 haul('LIFE_SUPPLY_DEPOSIT');
 assert.equal(stall.stock.bread,4);
 assert.equal(state.life.supply.remaining.bread,0);
 assert.equal(state.life.fridge.stock.bread,4);

 trade('MARKET_VOLUNTEER','seller');
 assert.throws(()=>trade('MARKET_START_SHIFT','seller'),/MARKET_SHIFT_CANNOT_OPEN/);
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_CLOSED/);
 positions.seller.tile=site.seller;
 trade('MARKET_START_SHIFT','seller');
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_NOT_AT_COUNTER/);
 positions.buyer.tile=site.counter;
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_INSUFFICIENT_FUNDS/);
 state.localMarket.wallets.buyer={balanceCents:800,commissionCents:800,serviceCents:0,spentCents:0,sales:0,purchases:0};
 for(let i=0;i<3;i++)assert.equal(trade('MARKET_BUY','buyer',{food:'bread'}).priceCents,225);
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_INSUFFICIENT_FUNDS/);
 assert.throws(()=>trade('MARKET_END_SHIFT','buyer'),/MARKET_SHIFT_NOT_OWNED/);
 assert.equal(stall.stock.bread,1);
 assert.equal(state.life.residents.buyer.inventory.bread,3);
 assert.equal(state.localMarket.wallets.buyer.balanceCents,125);
 assert.equal(state.localMarket.wallets.seller.balanceCents,75);
 assert.equal(state.household.balanceCents,2200);
 assert.deepEqual(projectLocalMarket({
  localMarketState:()=>state.localMarket,constructionState:()=>state.construction,
  marketSellerPresent:()=>true,frame:()=>state
 }).roles,[{personId:'seller',kind:'TRADER',label:'Handel',sales:3}]);
 state.life.residents.seller.hungerBase=79;
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_CLOSED/);
 state.simMinute+=90;
 assert.throws(()=>trade('MARKET_BUY','buyer',{food:'bread'}),/MARKET_CLOSED/);
 trade('MARKET_END_SHIFT','seller');
 assert.equal(stall.shift,null);

 positions.courier.tile={x:10,y:37};
 haul('LIFE_SUPPLY_ASSIGN',{food:'apple',marketId:building.id});
 haul('LIFE_SUPPLY_PICKUP');
 state.life.fridge.stock.apple=3;
 state.simMinute++;
 positions.courier.tile={x:22,y:9};
 people.courier.contextId='cafe';
 assert.equal(haul('LIFE_SUPPLY_DEPOSIT',{toFridge:true}).marketId,undefined);
 assert.equal(state.life.fridge.stock.apple,7);
 assert.equal(stall.stock.apple,0);
});

