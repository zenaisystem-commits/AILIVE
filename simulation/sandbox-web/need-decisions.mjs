import {blueprintById,COTTAGE_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {projectIsOpen} from '../dist/core/domain-construction.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {careBusy} from './care-view.mjs';
import {availableConstructionParcels} from './construction-policy.mjs';
import {KITCHEN_TRAVEL_MARGIN,SHOPPING_INTEREST_HUNGER,projectMarketPurchase,submitMarketPurchase} from './local-market-policy.mjs';
import {observeMeals,projectResidentMeal,submitMealAction} from './resident-food-policy.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {projectRoomOffer} from './residency-prospect-policy.mjs';

function describeNeed(frame,{kind,scope,subjectId,affectedIds,evidence,options,selected,waitReason}){
 const wait={kind:'WAIT',reason:waitReason};
 return {id:`${kind.toLowerCase()}:${subjectId}`,kind,scope,affectedIds,evidence,
  worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  options:[...options,wait],selected:selected??wait};
}

function projectFoodNeed(world,layout,frame,meals,actor,{inspect=false,experienceLearning=false}={}){
 const hunger=meals.life.hunger[actor.id]??0;
 const inventory=meals.life.residents[actor.id]?.inventory;
 if(hunger<SHOPPING_INTEREST_HUNGER||!inventory)return null;
 const urgent=hunger>=FOOD_POLICY_THRESHOLD_V1;
 const lookedAfter=careBusy(meals.care,actor.id);
 const available=meals.cooking?.session?.actorId!==actor.id&&actor.localTile&&!actor.localGoal&&!actor.transit&&actor.activity==='WAIT'&&!lookedAfter;
 const owned=inventory.bread+inventory.apple;
 const market=available&&!owned&&(urgent||canStartElective(world,actor,{life:meals.life,care:meals.care}))?
  projectMarketPurchase(world,layout,actor.id,meals.life,{experienceLearning}):null;
 const meal=available?projectResidentMeal(world,layout,actor,meals,
  {preferOwned:true,compareKitchen:!!market||inspect,experienceLearning}):null;
 const preferMarket=market&&meal?.kind!=='OWN_STOCK'&&
  (!meal||market.steps+KITCHEN_TRAVEL_MARGIN<meal.steps);
 const selected=preferMarket?market:meal?.action?meal:null;
 const waitReason=lookedAfter?'CARE_IN_PROGRESS':!available?'ACTOR_BUSY':
  owned?'OWN_STOCK_READY':meal?'KITCHEN_AVAILABLE':'NO_REACHABLE_FOOD';
 return describeNeed(frame,{kind:'FOOD',scope:'PERSONAL',subjectId:actor.id,affectedIds:[actor.id],
  evidence:{hunger,urgent,inventory},options:[meal,market].filter(Boolean),selected,waitReason});
}

export function dispatchFoodNeeds(world,layout,{experienceLearning=false}={}){
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 const acted=[];
 let frame=world.frame(),meals=observeMeals(world);
 if(!meals)return acted;
 const byHunger=frame.residents.toSorted((a,b)=>(meals.life.hunger[b.id]??0)-(meals.life.hunger[a.id]??0)||
  a.id.localeCompare(b.id));
 for(const {id} of byHunger){
  const actor=frame.residents.find(p=>p.id===id);
  const choice=projectFoodNeed(world,layout,frame,meals,actor,{experienceLearning})?.selected;
  if(!choice?.action)continue;
  const receipt=choice.kind==='MARKET'?submitMarketPurchase(world,id,choice.action):
   submitMealAction(world,id,choice.action);
  if(!receipt)continue;
  acted.push(id);
  frame=world.frame();
  meals=observeMeals(world);
 }
 return acted;
}

/** A vacant or temporarily reserved room takes precedence over a new building.
 * The canonical residency policy still checks whether the sponsor can offer it. */
export function projectHousingNeeds(world,layout,frame=world.frame()){
 const prospects=world.supportedHousingProspects();
 if(!prospects.length)return [];
 const offers=world.housingOffers();
 const units=world.housingUnits();
 const occupied=new Set(offers.filter(o=>o.status==='OCCUPIED').map(o=>o.unit.bedId));
 const held=offers.filter(o=>o.status==='HELD'&&o.expiresAt>frame.simMinute);
 const openBeds=units.filter(u=>!occupied.has(u.bedId));
 const roomOffer=openBeds.length?projectRoomOffer(world,frame,prospects):null;
 const construction=world.constructionState();
 const project=construction?.project;
 const finance=world.housingBuildFinance();
 const parcels=openBeds.length?[]:availableConstructionParcels(layout,construction,blueprintById(COTTAGE_BLUEPRINT_ID));
 const leaderId=world.governanceState?.()?.leaderId;
 const declined=Object.values(world.communityConsentState()?.proposals??{})
  .filter(p=>p.status==='REJECTED'&&p.housingProspectId)
  .sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id));
 const affectedIds=frame.residents.map(r=>r.id);
 return prospects.map(prospect=>{
  const {id,sponsorId,contactId}=prospect;
  let selected=null;
  let waitReason='HOUSING_UNAVAILABLE';
  if(roomOffer?.prospectId===id){
   selected={kind:'OFFER_ROOM',roomId:roomOffer.roomId,action:roomOffer};
   waitReason='ROOM_OFFER_AVAILABLE';
  }else if(openBeds.length){
   waitReason=held.some(o=>o.prospectId===id)?'AWAITING_ROOM_REPLY':'ROOM_OFFER_DEFERRED';
  }else if(projectIsOpen(project)){
   waitReason=project.blueprintId===COTTAGE_BLUEPRINT_ID?'BUILD_IN_PROGRESS':'ANOTHER_PROJECT_ACTIVE';
  }else if(world.needsCottage(id)){
   const lastVote=declined.find(p=>p.housingProspectId===id);
   const fundingVeto=Object.entries(lastVote?.votes??{}).some(([voter,vote])=>{
    const position=lastVote.positions[voter];
    return vote==='NO'&&(!leaderId||leaderId===voter)&&position.reason==='RESERVE_TOO_LOW'&&
     finance.balanceCents<finance.costCents+position.reserveCents;
   });
   if(finance.balanceCents<finance.costCents+finance.reserveCents||fundingVeto)waitReason='RESERVE_TOO_LOW';
   else if(!parcels.length)waitReason='NO_BUILDABLE_PARCEL';
   else{
    selected={kind:'BUILD',blueprintId:COTTAGE_BLUEPRINT_ID,parcelIds:parcels.map(p=>p.id),
     reason:'CAPACITY_FULL'};
    waitReason='CAPACITY_FULL';
   }
  }
  return describeNeed(frame,{kind:'HOUSING',scope:'COMMUNITY',subjectId:id,affectedIds,
   evidence:{prospectId:id,sponsorId,contactId,verifiedBeds:units.length,occupiedBeds:occupied.size,
    heldBeds:held.length,...finance},options:selected?[selected]:[],selected,waitReason});
 });
}

export function projectNeedDecisions(world,layout,{experienceLearning=false}={}){
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 const frame=world.frame(),meals=observeMeals(world);
 const food=meals?frame.residents.flatMap(actor=>{
  const need=projectFoodNeed(world,layout,frame,meals,actor,{inspect:true,experienceLearning});
  return need?[need]:[];
 }):[];
 const housing=projectHousingNeeds(world,layout,frame);
 const deliberations=Object.values(world.communityConsentState()?.proposals??{})
  .filter(p=>p.housingProspectId).map(p=>({proposalId:p.id,prospectId:p.housingProspectId,
   status:p.status,votes:p.votes,positions:p.positions}));
 // Report choices and reasons without exposing the prepared NPC command.
 const publicOption=({action,...option})=>({...option,executable:!!action});
 return {worldVersion:frame.worldVersion,simMinute:frame.simMinute,deliberations,
  needs:[...food,...housing].map(({options,selected,...need})=>({
   ...need,options:options.map(publicOption),selected:publicOption(selected)}))};
}
