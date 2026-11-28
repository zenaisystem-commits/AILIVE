import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchSocialFood} from './social-food-dispatch.mjs';

function setup({stock=2,near=true,hunger=35}={}){
 const life={simMinute:120,hunger:{mia:hunger,sarah:92},
  residents:{mia:{inventory:{bread:0,apple:0}},sarah:{inventory:{bread:0,apple:0}}},
  fridge:{x:17,y:8,stock:{bread:stock,apple:0}},offers:{},history:[]};
 const residents=[{id:'mia',localTile:{x:17,y:8},localGoal:null,transit:null},
  {id:'sarah',localTile:{x:near?18:26,y:8},localGoal:null,transit:null}];
 const world={lifeState:()=>structuredClone(life),careState:()=>null,
  frame:()=>({worldVersion:11,residents}),
  npc:()=>({relationshipTo:()=>({inclination:25,familiarity:20,expectation:12})})};
 const calls=[];
 const submit=(id,action)=>{
  calls.push({id,action});
  if(action.type==='LIFE_TAKE'){
   life.fridge.stock[action.food]--;life.residents[id].inventory[action.food]++;
  }else if(action.type==='LIFE_OFFER'){
   life.offers[action.offerId]={id:action.offerId,from:id,to:action.recipientId,kind:action.food,
    status:'PENDING',createdAt:life.simMinute,resolvedAt:null};
  }
  return true;
 };
 return {life,world,submit,calls};
}
test('the actual dispatcher fetches with empty hands, then offers in the next round',()=>{
 const x=setup();
 dispatchSocialFood(x.world,x.submit);
 assert.equal(x.calls.length,1);
 assert.deepEqual(x.calls[0].action.type,'LIFE_TAKE');
 assert.equal(x.life.fridge.stock.bread,1);
 assert.equal(x.life.residents.mia.inventory.bread,1);
 x.life.simMinute++;
 dispatchSocialFood(x.world,x.submit);
 assert.equal(x.calls.length,2);
 assert.equal(x.calls[1].action.type,'LIFE_OFFER');
 assert.equal(x.calls[1].action.recipientId,'sarah');
 x.life.simMinute++;
 dispatchSocialFood(x.world,x.submit);
 assert.equal(x.calls[2].action.type,'LIFE_RESPOND');
 assert.equal(x.calls[2].action.response,'ACCEPT');
});
test('the dispatcher never fetches pantry aid when stock, proximity or helper capacity are absent',()=>{
 for(const opts of [{stock:0},{near:false},{hunger:80}]){
  const x=setup(opts);dispatchSocialFood(x.world,x.submit);
  assert.equal(x.calls.length,0,JSON.stringify(opts));
 }
});
