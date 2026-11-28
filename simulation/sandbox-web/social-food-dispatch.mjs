/** Host food-sharing policy, testable with the real world interface.
 * Only the canonical LIFE_TAKE/OFFER/RESPOND commands change world state.
 */
import {proposeFoodSharing,proposePantryAid,respondToFoodOffer} from '../dist/core/social-food-policy.js';
import {foodAidOfferId,foodAidRefusalId} from '../dist/core/domain-life.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {careOccupants} from './care-view.mjs';
import {electiveBlockReason,primaryNeed} from './resident-task-arbiter.mjs';

// Residents may offer owned food and choose whether to accept, informed by
// their own relationship, hunger and proximity. Every transfer is a validated action.
const FOOD_SOCIAL_SOFT=['LIFE_PEOPLE_NOT_TOGETHER','LIFE_PERSON_UNAVAILABLE','LIFE_OFFER_NOT_AVAILABLE','LIFE_OFFER_STOCK_MISSING',
  'LIFE_INVENTORY_FULL','LIFE_UNKNOWN_PERSON','LOCAL_BUSY','ACTION_BUSY'];
export function dispatchSocialFood(world,submitSoft,{cooperationPilot=false,timedOffers=false,localRequests=false,protectedActorIds=[]}={}){
 if(cooperationPilot)return coordinatedOffers(world,submitSoft,protectedActorIds,timedOffers,localRequests);
 const life=world.lifeState();if(!life)return;
 const care=world.careState(),busyIds=new Set(Object.keys(careOccupants(care)));
 const snapshot=world.frame();
 const actors=snapshot.residents.map(a=>({id:a.id,tile:a.localTile,goal:a.localGoal,
  inTransit:!!a.transit,hunger:life.hunger[a.id],inventory:life.residents[a.id]?.inventory??{bread:0,apple:0},minute:life.simMinute}));
 const byId=new Map(actors.map(a=>[a.id,a]));
 const submit=(id,action)=>submitSoft(id,action,`life-social-${id}-${life.simMinute}-${world.frame().worldVersion}`,FOOD_SOCIAL_SOFT);
 for(const o of Object.values(life.offers).filter(o=>o.status==='PENDING').sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id))){
  const receiver=byId.get(o.to),giver=byId.get(o.from);if(!receiver||!giver||busyIds.has(receiver.id)||busyIds.has(giver.id))continue;
  const relationship=world.npc(receiver.id).relationshipTo(giver.id);
  const response=respondToFoodOffer({receiver,offer:o,giver,relationship,history:[...(life.archived?.socialEvidence??[]),...life.history]});
  if(response)submit(receiver.id,{type:'LIFE_RESPOND',offerId:o.id,response});
 }
 const currentLife=world.lifeState();
 if(!currentLife||currentLife.history.length>990)return;
 for(const giver of actors){
  if(busyIds.has(giver.id))continue;
  // An empty-handed helper may FETCH food from the shared fridge first.
  // proposeFoodSharing and proposePantryAid independently verify the two cases.
  if(giver.hunger>65||giver.goal||giver.inTransit||!giver.tile)continue;
  const refreshed=world.lifeState(),freshInv=refreshed.residents[giver.id]?.inventory;
  if(!freshInv)continue;
  const choices=actors.filter(r=>r.id!==giver.id).map(r=>({...r,relationship:world.npc(giver.id).relationshipTo(r.id)}));
  const socialHistory=[...(refreshed.archived?.socialEvidence??[]),...refreshed.history];
  const idea=proposeFoodSharing({giver:{...giver,inventory:freshInv},recipients:choices,history:socialHistory,offers:refreshed.offers});
  if(!idea){
   const aid=proposePantryAid({giver:{...giver,inventory:freshInv},recipients:choices,history:socialHistory,offers:refreshed.offers,fridge:refreshed.fridge});
   if(aid)submit(giver.id,{type:'LIFE_TAKE',food:aid.food,receiptId:`food-aid-${giver.id}-${refreshed.simMinute}-${world.frame().worldVersion}`});
   continue;
  }
  submit(giver.id,{type:'LIFE_OFFER',recipientId:idea.recipientId,food:idea.food,offerId:`offer-auto-${giver.id}-${refreshed.simMinute}-${world.frame().worldVersion}`});
 }
}

/** A local voluntary offer is not a work order. Use the same existing actions,
 * refreshed physical observations, and independent recipient consent. No new
 * tasks, claims, storage, permissions, remote stock or automatic acceptance. */
function coordinatedOffers(world,submitSoft,protectedActorIds,timedOffers,localRequests){
 const protectedIds=new Set(protectedActorIds);
 const submit=(id,action)=>submitSoft(id,action,`life-social-${id}-${world.lifeState().simMinute}-${world.frame().worldVersion}`, [...FOOD_SOCIAL_SOFT,'LIFE_OFFERS_FULL','LIFE_NOT_AT_FRIDGE','LIFE_FOOD_EMPTY','LIFE_NOT_OWNED','CONTEXT_BUSY','CONTACT_BUSY','LIFE_AID_UNAVAILABLE','LIFE_AID_REQUEST_NOT_OPEN']);
 function observe(){
  const life=world.lifeState();if(!life)return null;
  const frame=world.frame(),care=world.careState();
  const actors=frame.residents.map(a=>{
   const reason=electiveBlockReason(world,a,{life,care});
   const needs=care?.needs?.[a.id]??{};
   const free=!protectedIds.has(a.id)&&!primaryNeed({hunger:0,bladder:needs.bladder??0,hygiene:needs.hygiene??100});
   return {id:a.id,tile:a.localTile,contextId:a.contextId,goal:a.localGoal,inTransit:!!a.transit,hunger:life.hunger[a.id],inventory:life.residents[a.id]?.inventory??{bread:0,apple:0},minute:life.simMinute,
    helper:free&&reason===null,receiver:free&&(reason===null||reason==='FOOD')};
  });
  return {life,actors,byId:new Map(actors.map(a=>[a.id,a])),history:[...(life.archived?.socialEvidence??[]),...life.history]};
 }
 let view=observe();if(!view)return;
 // Objective expiry, never a proxy refusal. Only the original giver can submit it.
 if(timedOffers){
  for(const o of Object.values(view.life.offers).filter(o=>o.status==='PENDING'&&Number.isSafeInteger(o.expiresAt)&&view.life.simMinute>=o.expiresAt).sort((a,b)=>a.expiresAt-b.expiresAt||a.id.localeCompare(b.id))){
   if(submit(o.from,{type:'LIFE_EXPIRE_OFFER',offerId:o.id}))view=observe();
  }
 }
 const samePlace=(a,b)=>a?.contextId&&a.contextId===b?.contextId;
 const empty=a=>a.inventory.bread+a.inventory.apple===0;
 const used=new Set();
 const near=(a,b)=>samePlace(a,b)&&a.tile&&b.tile&&Math.max(Math.abs(a.tile.x-b.tile.x),Math.abs(a.tile.y-b.tile.y))<=1;
 // A giver may change their mind when their own portion is needed or gone.
 // Expiry has already been processed; no proxy refusal or inventory change.
 if(localRequests&&timedOffers){
  for(const o of Object.values(view.life.offers).filter(o=>o.status==='PENDING'&&Number.isSafeInteger(o.expiresAt)&&view.life.simMinute<o.expiresAt)){
   const g=view.byId.get(o.from);
   if(g&&(g.inventory[o.kind]<1||g.hunger>=FOOD_POLICY_THRESHOLD_V1)&&submit(g.id,{type:'LIFE_WITHDRAW_OFFER',offerId:o.id}))view=observe();
  }
 }
 // Resolve only existing, still locally actionable offers. No proxy refusal
 // merely because the two parties are apart; stale offer expiry is separate.
 for(const o of Object.values(view.life.offers).filter(o=>o.status==='PENDING').sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id))){
  const r=view.byId.get(o.to),g=view.byId.get(o.from);
  if(!r?.receiver||!g?.helper||!samePlace(r,g)||used.has(r.id)||used.has(g.id))continue;
  const response=respondToFoodOffer({receiver:r,offer:o,giver:g,relationship:world.npc(r.id).relationshipTo(g.id),history:view.history});
  if(response&&submit(r.id,{type:'LIFE_RESPOND',offerId:o.id,response})){used.add(r.id);used.add(g.id);view=observe();}
 }
 if(localRequests&&timedOffers){
  // Answer a locally received request separately from the recipient's later consent.
  const requests=view.life.history.filter(e=>e.kind==='AID_REQUEST'&&e.id.startsWith('food-request-local-')&&e.minute+10>view.life.simMinute);
  for(const req of requests){
   const g=view.byId.get(req.otherId),r=view.byId.get(req.actorId);
   if(!g?.helper||!r?.receiver||!near(g,r)||used.has(g.id)||used.has(r.id)||!empty(r)||r.hunger<FOOD_POLICY_THRESHOLD_V1)continue;
   if(view.history.some(e=>e.id===foodAidOfferId(req.id)||e.id===foodAidRefusalId(req.id)))continue;
   if(Object.values(view.life.offers).some(o=>o.status==='PENDING'&&(o.from===g.id||o.to===r.id)))continue;
   const inventory={bread:0,apple:0};inventory[req.food]=g.inventory[req.food];
   const idea=proposeFoodSharing({giver:{...g,inventory},recipients:[{...r,relationship:world.npc(g.id).relationshipTo(r.id)}],history:view.history,offers:view.life.offers});
   if(submit(g.id,{type:'LIFE_AID_ANSWER_LOCAL',requestId:req.id,response:idea?'OFFER':'DECLINE'})){used.add(g.id);used.add(r.id);view=observe();}
  }
  // Ask based on own need and a visible nearby person, not their hidden stock.
  for(const id of view.actors.map(a=>a.id)){
   const r=view.byId.get(id);if(!r?.receiver||used.has(id)||!empty(r)||r.hunger<FOOD_POLICY_THRESHOLD_V1)continue;
   const f=view.life.fridge;
   if(r.contextId===f.contextId&&r.tile&&Math.max(Math.abs(r.tile.x-f.x),Math.abs(r.tile.y-f.y))<=1&&f.stock.bread+f.stock.apple>0)continue;
   if(view.life.history.some(e=>e.kind==='AID_REQUEST'&&e.actorId===id&&e.minute>=view.life.simMinute-15)||Object.values(view.life.offers).some(o=>o.to===id&&o.status==='PENDING'))continue;
   const others=view.actors.filter(g=>g.id!==id&&g.helper&&!used.has(g.id)&&near(g,r)&&!view.life.history.some(e=>e.kind==='AID_REQUEST'&&e.actorId===id&&e.otherId===g.id&&e.minute>=view.life.simMinute-90));
   // Stable ID tie-break, own relationship only. The helper independently decides.
   const g=others.sort((a,b)=>(world.npc(id).relationshipTo(b.id)?.inclination??0)-(world.npc(id).relationshipTo(a.id)?.inclination??0)||a.id.localeCompare(b.id))[0];
   if(g&&submit(id,{type:'LIFE_AID_REQUEST_LOCAL',helperId:g.id,food:'bread'})){used.add(id);used.add(g.id);view=observe();}
  }
 }
 for(const id of view.actors.map(a=>a.id)){
  const g=view.byId.get(id);if(!g?.helper||used.has(id)||view.life.history.length>990)continue;
  const recipients=view.actors.filter(r=>r.id!==id&&r.receiver&&samePlace(g,r)&&empty(r)&&!used.has(r.id)).map(r=>({...r,relationship:world.npc(id).relationshipTo(r.id)}));
  const args={giver:g,recipients,history:view.history,offers:view.life.offers};
  const idea=proposeFoodSharing(args);
  if(idea){if(submit(id,{type:timedOffers?'LIFE_OFFER_TIMED':'LIFE_OFFER',recipientId:idea.recipientId,food:idea.food,offerId:`offer-auto-${id}-${view.life.simMinute}-${world.frame().worldVersion}`})){used.add(id);used.add(idea.recipientId);view=observe();}continue;}
  // Pantry aid is a separate physical take, never a transfer without consent.
  if(g.contextId!==view.life.fridge.contextId)continue;
  const aid=proposePantryAid({...args,fridge:view.life.fridge});
  if(aid&&submit(id,{type:'LIFE_TAKE',food:aid.food,receiptId:`food-aid-${id}-${view.life.simMinute}-${world.frame().worldVersion}`})){used.add(id);view=observe();}
 }
}
