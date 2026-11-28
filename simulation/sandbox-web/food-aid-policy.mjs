import {gardenJobs} from '../dist/core/domain-garden.js';
import {activeDeliveryDelay} from '../dist/core/domain-household.js';
import {foodAidOfferId,foodAidRefusalId,foodAidMealId} from '../dist/core/domain-life.js';
import {foodExperienceModifier,respondToFoodOffer} from '../dist/core/social-food-policy.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {careBusy} from './care-view.mjs';

const SOFT=['LIFE_AID_UNAVAILABLE','LIFE_AID_REQUEST_NOT_OPEN','LIFE_PERSON_UNAVAILABLE',
 'LIFE_PEOPLE_NOT_TOGETHER','LIFE_NOT_AT_FRIDGE','LIFE_FOOD_EMPTY','LIFE_NOT_OWNED',
 'LIFE_INVENTORY_FULL','LIFE_OFFER_NOT_AVAILABLE','LIFE_OFFER_STOCK_MISSING',
 'LIFE_OFFERS_FULL','ACTION_BUSY','LOCAL_BUSY','CONTEXT_BUSY','CONTACT_BUSY'];
const empty=inventory=>inventory.bread+inventory.apple===0;
const nearby=(a,b)=>a.id!==b.id&&a.contextId===b.contextId&&
 Math.max(Math.abs(a.tile.x-b.tile.x),Math.abs(a.tile.y-b.tile.y))<=1;

/** The requester ranks people in reach using their own previous transfers. */
export function chooseFoodHelper(requester,neighbors,history){
 return [...neighbors].sort((a,b)=>
  foodExperienceModifier(b.id,requester.id,history)-foodExperienceModifier(a.id,requester.id,history)||
  a.id.localeCompare(b.id))[0]??null;
}

export function dispatchFoodAid(world,submitSoft){
 const household=world.householdState();
 if(!activeDeliveryDelay(household))return;
 const life=world.lifeState(),care=world.careState();
 if(!life||life.simMinute>=household.deliveryDelay.deliverAfter)return;
 // Open work and leases keep their existing owners. A request is a local
 // encounter, not a global request directed at another resident's inventory.
 const busy=new Set([world.waterState()?.task?.actorId,life.supply?.task?.actorId,
  ...gardenJobs(world.gardenState?.()).map(j=>j.actorId),world.livelihoodState()?.active?.actorId]);
 const actors=world.frame().residents
  .filter(r=>r.localTile&&!r.localGoal&&!r.transit&&!careBusy(care,r.id)&&!busy.has(r.id))
  .map(r=>({id:r.id,tile:r.localTile,contextId:r.contextId,hunger:life.hunger[r.id]}));
 const history=[...(life.archived?.socialEvidence??[]),...life.history];
 const food=household.pending.food;
 const submit=(id,action)=>submitSoft(id,action,`life-aid-${id}-${world.frame().worldVersion}`,SOFT);
 for(const requester of actors){
  let current=world.lifeState();
  if(requester.hunger<FOOD_POLICY_THRESHOLD_V1||!empty(current.residents[requester.id].inventory))continue;
  const recentlyAsked=current.history.filter(e=>e.kind==='AID_REQUEST'&&e.actorId===requester.id);
  if(recentlyAsked.some(e=>e.minute>=life.simMinute-15))continue;
  const helper=chooseFoodHelper(requester,actors.filter(other=>nearby(requester,other)&&
   !recentlyAsked.some(e=>e.otherId===other.id&&e.minute>=household.deliveryDelay.noticedAt)),history);
  if(!helper)continue;
  const requestId=`food-request-${world.frame().worldVersion+1}`;
  if(!submit(requester.id,{type:'LIFE_AID_REQUEST',helperId:helper.id,food}))continue;
  let hasPortion=current.residents[helper.id].inventory[food]>0;
  const atFridge=helper.contextId===current.fridge.contextId&&
    Math.max(Math.abs(helper.tile.x-current.fridge.x),Math.abs(helper.tile.y-current.fridge.y))<=1;
  const helperAvailable=current.hunger[helper.id]<FOOD_POLICY_THRESHOLD_V1;
  if(helperAvailable&&!hasPortion&&atFridge&&current.fridge.stock[food]>0)
   hasPortion=submit(helper.id,{type:'LIFE_TAKE',food,receiptId:`food-fetch-${requestId}`});
  const canHelp=helperAvailable&&hasPortion;
  if(!submit(helper.id,{type:'LIFE_AID_ANSWER',requestId,response:canHelp?'OFFER':'DECLINE'})||!canHelp)continue;
  const offerId=foodAidOfferId(requestId);
  current=world.lifeState();
  const person=id=>({...actors.find(a=>a.id===id),hunger:current.hunger[id],inventory:current.residents[id].inventory});
  const response=respondToFoodOffer({receiver:person(requester.id),giver:person(helper.id),
   offer:current.offers[offerId],relationship:world.npc(requester.id).relationshipTo(helper.id),history});
  if(response&&submit(requester.id,{type:'LIFE_AID_RECEIVE',requestId,response})&&response==='ACCEPT')
   submit(requester.id,{type:'LIFE_EAT',food,receiptId:foodAidMealId(requestId)});
 }
}

export function projectFoodAid(life){
 const byId=new Map(life.history.map(e=>[e.id,e]));
 return life.history.filter(e=>e.kind==='AID_REQUEST').slice(-8).map(request=>{
  const offerId=foodAidOfferId(request.id),meal=byId.get(foodAidMealId(request.id));
  const refused=byId.get(foodAidRefusalId(request.id));
  const transfer=byId.get(offerId+':ACCEPT');
  const ate=meal?.kind==='EAT'&&transfer&&meal.actorId===request.actorId&&
   meal.food===request.food&&meal.minute>=transfer.minute;
  return {requestId:request.id,requesterId:request.actorId,helperId:request.otherId,
   food:request.food,minute:request.minute,offerId:byId.has(offerId)?offerId:null,
   refusedId:refused?.id??byId.get(offerId+':DECLINE')?.id??null,
   transferId:transfer?.id??null,mealId:ate?meal.id:null};
 });
}
