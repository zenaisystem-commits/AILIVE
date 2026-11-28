import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createResidentMealPort,createFoodNeedsPort,createCookingPort,createSocialFoodPort,createFoodAidPort,createFoodSoftSubmit} from './operational-world-ports.mjs';
import {dispatchCookingProgress} from './resident-food-policy.mjs';
const policy=JSON.parse(readFileSync(new URL('../../architecture/policies/operational-port-scopes.json',import.meta.url),'utf8'));
function fixture(){
 const actions=[],relation={inclination:20},garden={cooking:{session:{actorId:'mia',lastAt:9}}};
 const life={offers:{'offer-test-123':{from:'mia',to:'jonas'}},history:[{kind:'AID_REQUEST',id:'food-request-123',actorId:'mia',otherId:'jonas'},{kind:'AID_REQUEST',id:'food-request-local-123',actorId:'mia',otherId:'jonas'}]};
 const world=Object.fromEntries([...new Set(Object.values(policy.ports).flatMap(p=>p.reads))].map(k=>[k,()=>null]));
 Object.assign(world,{frame:()=>({worldVersion:2,simMinute:10,residents:[{id:'mia'},{id:'jonas'}]}),gardenState:()=>garden,lifeState:()=>life,localMarketState:()=>({stalls:{'market-1':{}}}),npc:()=>({relationshipTo:()=>relation,submit:envelope=>{actions.push(envelope);return {ok:true};}})});
 return {world,actions,relation,garden};
}
const cmd=(type,extra={},actorId='mia')=>({expectedVersion:2,idempotencyKey:'test-123',action:{type,actorId,...extra}});
const take=cmd('LIFE_TAKE',{food:'bread',receiptId:'food-test-123'});
test('meal and market rights are separate from transport, employment and aid',()=>{
 const {world}=fixture(),meal=createResidentMealPort(world),needs=createFoodNeedsPort(world);
 assert.equal(meal.npc('mia').submit(take).ok,true);
 assert.equal(needs.npc('mia').submit(cmd('MARKET_BUY',{stallId:'market-1',food:'apple'})).ok,true);
 assert.throws(()=>meal.npc('mia').submit(cmd('MARKET_BUY',{stallId:'market-1',food:'apple'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>needs.npc('mia').submit(cmd('MARKET_START_SHIFT',{stallId:'market-1'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>needs.npc('mia').submit(cmd('LIFE_SUPPLY_ASSIGN',{food:'bread'})),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>meal.npc('mia').submit(cmd('GARDEN_COOK_START',{recipeId:'invalid'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>meal.npc('mia').submit(cmd('LIFE_TAKE',{food:'bread',receiptId:'food-test-123',extra:true})),{code:'OPERATIONAL_COMMAND_INVALID'});
});
test('cooking may progress only for the active cook; dispatcher retains original idempotency',()=>{
 const {world,garden,actions}=fixture(),p=createCookingPort(world);
 assert.equal(dispatchCookingProgress(p).ok,true);
 assert.deepEqual(actions[0],{expectedVersion:2,idempotencyKey:'life-auto-mia-10-2',action:{actorId:'mia',type:'GARDEN_COOK_STEP'}});
 assert.throws(()=>p.npc('jonas').submit(cmd('GARDEN_COOK_STEP',{},'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('mia').submit(take),{code:'OPERATIONAL_SCOPE_DENIED'});
 garden.cooking.session.lastAt=10;assert.equal(dispatchCookingProgress(p),null);assert.equal(actions.length,1);
});
test('social callback cannot bypass scopes or forge actors; relationship observations are detached',()=>{
 const {world,relation,actions}=fixture(),social=createSocialFoodPort(world),submit=createFoodSoftSubmit(social);
 const key='life-social-mia-10-2';
 assert.equal(submit('mia',{type:'LIFE_TAKE',food:'bread',receiptId:'food-test-123'},key,[]),true);
 assert.throws(()=>submit('mia',{type:'LIFE_EAT',food:'bread',receiptId:'food-test-123'},key,['OPERATIONAL_SCOPE_DENIED']),{code:'OPERATIONAL_SCOPE_DENIED'});
 assert.throws(()=>submit('mia',{type:'LIFE_TAKE',actorId:'jonas',food:'bread',receiptId:'food-test-123'},key,[]),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>social.npc('mia').submit(cmd('LIFE_RESPOND',{offerId:'offer-test-123',response:'ACCEPT'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(social.npc('jonas').submit(cmd('LIFE_RESPOND',{offerId:'offer-test-123',response:'ACCEPT'},'jonas')).ok,true);
 social.npc('mia').relationshipTo('jonas').inclination=99;assert.equal(relation.inclination,20);
 assert.throws(()=>social.npc('mia').relationshipTo('jonas','extra'),{code:'OPERATIONAL_READ_DENIED'});
 assert.equal(actions.length,2);
});
test('local voluntary requests and delayed-delivery aid have different scopes and role binding',()=>{
 const {world}=fixture(),social=createSocialFoodPort(world),aid=createFoodAidPort(world);
 assert.equal(aid.npc('jonas').submit(cmd('LIFE_AID_ANSWER',{requestId:'food-request-123',response:'OFFER'},'jonas')).ok,true);
 assert.throws(()=>aid.npc('mia').submit(cmd('LIFE_AID_ANSWER',{requestId:'food-request-123',response:'OFFER'})),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>aid.npc('jonas').submit(cmd('LIFE_AID_ANSWER',{requestId:'food-request-local-123',response:'OFFER'},'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(social.npc('jonas').submit(cmd('LIFE_AID_ANSWER_LOCAL',{requestId:'food-request-local-123',response:'OFFER'},'jonas')).ok,true);
 assert.throws(()=>aid.npc('mia').submit(cmd('LIFE_OFFER',{recipientId:'jonas',food:'bread',offerId:'offer-test-123'})),{code:'OPERATIONAL_SCOPE_DENIED'});
});
test('canonical expected soft rejection is unchanged, unexpected errors propagate',()=>{
 const {world}=fixture();world.npc=()=>({submit:()=>{throw Object.assign(Error('no stock'),{code:'LIFE_FOOD_EMPTY'});}});
 const submit=createFoodSoftSubmit(createSocialFoodPort(world));
 const a={type:'LIFE_TAKE',food:'bread',receiptId:'food-test-123'};
 assert.equal(submit('mia',a,'test-123',['LIFE_FOOD_EMPTY']),false);
 assert.throws(()=>submit('mia',a,'test-123',[]),{code:'LIFE_FOOD_EMPTY'});
});

test('resident meal movement is limited to the resident’s own pantry approach',()=>{
 const {world,actions}=fixture(),base=world.lifeState();base.fridge={x:5,y:6};
 world.cottageState=()=>({residentId:'jonas',fridge:{x:20,y:21}});
 const p=createResidentMealPort(world),move=(x,y,actor='mia')=>cmd('MOVE_LOCAL',{x,y},actor);
 p.npc('mia').submit(move(4,6));p.npc('jonas').submit(move(21,21,'jonas'));
 assert.throws(()=>p.npc('mia').submit(move(20,21)),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.throws(()=>p.npc('jonas').submit(move(5,6,'jonas')),{code:'OPERATIONAL_COMMAND_INVALID'});
 assert.equal(actions.length,2);
});
