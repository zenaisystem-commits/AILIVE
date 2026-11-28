import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchFurnishings} from './furnishing-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
const traits={curiosity:10,persistence:10,initiative:10};
function fixture(authority,errorCode){
 const actions=[];
 const frame={worldVersion:20,simMinute:660,residents:[{id:'lea',activity:'WAIT',localTile:{x:1,y:1}},{id:'newcomer',activity:'WAIT',localTile:{x:2,y:1}}]};
 const design={orders:[],proposals:[],rooms:frame.residents.map(a=>({id:`room-${a.id}`,ownerId:a.id,spots:[{x:1,y:1}]})),products:[{id:'decor',kind:'decoration',style:'loft',priceCents:300,stock:1}],budgets:{lea:800,newcomer:800}};
 const world={frame:()=>frame,furnishingDeliveryDue:()=>null,furnishingState:()=>design,constructionWorkerBlock:()=>null,careState:()=>null,lifeState:()=>null,waterState:()=>null,gardenState:()=>null,livelihoodState:()=>null,founderAuthorityState:()=>authority,npc:()=>({personality:()=>({traits}),submit:({action})=>{if(errorCode)throw Object.assign(new Error(errorCode),{code:errorCode});actions.push(action);}})};
 return {world,actions,dispatch:()=>dispatchFurnishings(world,HOUSE_LAYOUT,{autoDevelopment:true})};
}
test('protected furnishing dispatcher does not order without live founder mandate, even with private funds',()=>{
 for(const mandates of [{},{lea:{PROCUREMENT:660}},{newcomer:{PROCUREMENT:720}}]){
  const f=fixture({ruleVersion:2,founderIds:['lea'],mandates});f.dispatch();assert.deepEqual(f.actions,[]);
 }
 const f=fixture({ruleVersion:2,founderIds:['lea'],mandates:{lea:{PROCUREMENT:720}}});f.dispatch();assert.equal(f.actions.length,1);assert.equal(f.actions[0].actorId,'lea');assert.equal(f.actions[0].type,'FURNISH_ORDER');
});
test('a stale order authorization yields without hiding unrelated errors; legacy still chooses',()=>{
 const authority={ruleVersion:2,founderIds:['lea'],mandates:{lea:{PROCUREMENT:720}}};
 const rejected=fixture(authority,'FOUNDER_MANDATE_REQUIRED');assert.doesNotThrow(rejected.dispatch);assert.deepEqual(rejected.actions,[]);
 assert.throws(fixture(authority,'UNEXPECTED').dispatch,/UNEXPECTED/);
 const legacy=fixture(null);legacy.dispatch();assert.equal(legacy.actions.length,1);
});
