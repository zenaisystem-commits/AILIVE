import {careBusy} from './care-view.mjs';
import {DELIVERY_MINUTES} from '../dist/core/domain-household.js';

export function dispatchCottageSupply(world){
 const cottage=world.cottageState();
 if(!cottage)return;
 const {simMinute,worldVersion,residents}=world.frame();
 const control=type=>world.cottageControl({type,expectedVersion:worldVersion,
  idempotencyKey:`cottage-control-${type.toLowerCase().replace('_','-')}-${worldVersion}`});
 if(Math.floor(simMinute/1440)>cottage.rainDay){control('COTTAGE_RAIN');return;}
 if(cottage.pending){
  if(simMinute>=cottage.pending.orderedAt+DELIVERY_MINUTES)control('COTTAGE_DELIVER');
  return;
 }
 const resident=cottage.residentId;
 if(!resident)return;
 const authority=world.founderAuthorityState?.();
 if(authority?.ruleVersion===2){
  if(simMinute%5!==0)return;
  const life=world.lifeState(),household=world.householdState();
  const submit=action=>{
   try{return world.npc(action.actorId).submit({expectedVersion:worldVersion,
    idempotencyKey:`cottage-service-${action.type.toLowerCase().replaceAll('_','-')}-${action.actorId}-${worldVersion}`,action});}
   catch(error){
    if(['FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED','COTTAGE_REQUEST_DENIED'].includes(error?.code))return;
    throw error;
   }
  };
  const available=actor=>actor?.localTile&&!actor.transit&&!actor.localGoal&&actor.activity==='WAIT'&&
   !careBusy(world.careState?.(),actor.id)&&(life.hunger?.[actor.id]??100)<85;
  const foodAvailable=food=>cottage.stock[food]<=2&&household.marketAvailable[food]>=4&&cottage.balanceCents>=household.pricesCents[food]*4;
  const requester=residents.find(a=>a.id===resident);
  const requesterAvailable=requester?.localTile&&!requester.transit&&!requester.localGoal&&requester.activity==='WAIT'&&!careBusy(world.careState?.(),resident);
  const personalStock=Object.values(cottage.stock).reduce((a,b)=>a+b,0)+Object.values(life.residents[resident].inventory).reduce((a,b)=>a+b,0);
  const request=cottage.request;
  if(request&&request.expiresAt>simMinute){
   // Local replenishment makes this optional import obsolete. Do not pay
   // for it while the requester is busy; only the requester may withdraw.
   if(personalStock>2){if(requesterAvailable)submit({type:'COTTAGE_REQUEST_CANCEL',actorId:resident,requestId:request.id});return;}
   if(!foodAvailable(request.food))return;
   const eligible=residents.filter(actor=>authority.founderIds.includes(actor.id)&&actor.id!==resident&&available(actor)&&
    (world.npc(actor.id).personality?.()?.traits?.initiative??0)>=5);
   const founder=eligible.find(a=>(authority.mandates[a.id]?.PROCUREMENT??-1)>simMinute)??eligible[0];
   if(!founder)return;
   if((authority.mandates[founder.id]?.PROCUREMENT??-1)<=simMinute){
    submit({type:'FOUNDER_MANDATE_SET',actorId:founder.id,scope:'PROCUREMENT',expiresAt:simMinute+60});return;
   }
   submit({type:'COTTAGE_REQUEST_APPROVE',actorId:founder.id,requestId:request.id});return;
  }
  if(!requesterAvailable||personalStock>2)return;
  const food=['bread','apple'].find(foodAvailable);
  if(food)submit({type:'COTTAGE_REQUEST',actorId:resident,food});
  return;
 }
 // V1 stays fail-closed; its historical action and events are unchanged.
 if(authority&&(!authority.founderIds.includes(resident)||(authority.mandates[resident]?.PROCUREMENT??-1)<=simMinute))return;
 if(!residents.some(actor=>actor.id===resident&&actor.localTile&&!actor.transit))return;
 const household=world.householdState(),life=world.lifeState();
 if(Object.values(cottage.stock).reduce((sum,q)=>sum+q,0)+Object.values(life.residents[resident].inventory).reduce((sum,q)=>sum+q,0)>2)return;
 const food=['bread','apple'].find(f=>household.marketAvailable[f]>=4&&cottage.balanceCents>=household.pricesCents[f]*4);
 if(!food)return;
 world.npc(resident).submit({expectedVersion:worldVersion,idempotencyKey:`cottage-order-${resident}-${worldVersion}`,
  action:{type:'COTTAGE_ORDER',actorId:resident,food}});
}
