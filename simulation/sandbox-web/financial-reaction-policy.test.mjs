import test from 'node:test';
import assert from 'node:assert/strict';
import {projectFinancialPressure,discretionaryFurnitureBudget} from './financial-reaction-policy.mjs';
import {minimumDailyBasket} from '../dist/core/domain-admission-supply.js';
import {UNIT_PRICES_CENTS as prices} from '../dist/core/domain-household.js';
import {choosePrivateDesign} from './furnishing-policy.mjs';
const basket=minimumDailyBasket(1,prices).cents;
test('pressure derives from actual basket and cash, never creates money',()=>{
 assert.equal(projectFinancialPressure(basket,1,prices).discretionaryCents,0);
 assert.equal(projectFinancialPressure(basket+500,1,prices).discretionaryCents,500);
 assert.equal(projectFinancialPressure(0,1,prices).daysOfBasket,0);
 assert.equal(projectFinancialPressure(-1,1,prices),null);
 assert.equal(projectFinancialPressure(10,1,{}),null);
});
test('wallet only: no reserve subtracted twice from daily claim; never exceed allowed budget',()=>{
 assert.equal(discretionaryFurnitureBudget({},'lea',800),800);
 const world={localMarketState:()=>({wallets:{lea:{balanceCents:basket+500},tim:{balanceCents:90000}}}),householdState:()=>({pricesCents:prices})};
 assert.equal(discretionaryFurnitureBudget(world,'lea',800),500);
 assert.equal(discretionaryFurnitureBudget(world,'lea',100),100);
});
test('actual autonomous furniture selection responds to declining funds and recovers after income',()=>{
 let cash=basket+800;
 const world={localMarketState:()=>({wallets:{lea:{balanceCents:cash}}}),householdState:()=>({pricesCents:prices}),npc:()=>({personality:()=>({traits:{curiosity:10,persistence:10,initiative:10}})})};
 const design={orders:[],rooms:[{id:'r',ownerId:'lea',spots:[{x:1,y:1}]}],products:[{id:'decor',kind:'decoration',style:'loft',priceCents:300,stock:1}],budgets:{lea:cash}};
 const choose=()=>choosePrivateDesign(world,design,[{id:'lea'}]);
 assert.equal(choose().productId,'decor');cash=basket+299;assert.equal(choose(),null);cash=basket+300;assert.equal(choose().productId,'decor');
});
