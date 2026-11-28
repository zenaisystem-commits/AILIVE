import {gardenActorJob} from '../dist/core/domain-garden.js';
/** Finite food transport, not auto-generated deliveries. WorldStore is the only
 * source of truth. Host makes proposals; NPC commands validate presence/stock. */
import {previewApproach,previewRoute} from './route-preview.mjs';
import {chooseFoodApproach} from './food-approach.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';
import {primaryNeed,canStartElective} from './resident-task-arbiter.mjs';
import {taskInterruption} from './task-interruption.mjs';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {MARKET_CARGO_DELAY_MINUTES,marketStallAt} from '../dist/core/local-market-state.js';
import {previewBasketSupply,sharedSupplyBasket,supplyBasketReturns} from './basket-supply-policy.mjs';
import {supplyForecast,preferFeasibleVolunteers,allowsPredictiveDetour,forecastPriority,deferCareConflictedCollection} from './predictive-supply-policy.mjs';
import {marketRestockRequests} from './local-market-policy.mjs';
const allowed=new Set(['LOCAL_BUSY','LOCAL_SPACE_INVALID','LIFE_PERSON_UNAVAILABLE','LIFE_SUPPLY_NOT_NEEDED',
 'LIFE_SUPPLY_NOT_ASSIGNED','LIFE_SUPPLY_NOT_AT_DEPOT','LIFE_SUPPLY_NOT_AT_MARKET','LIFE_SUPPLY_INVALID_DELIVERY','ACTION_BUSY',
 'CONTEXT_BUSY','CONTACT_BUSY','OFFICE_PERSON_BUSY','CARE_PERSON_UNAVAILABLE','LIFE_SUPPLY_RELEASE_NOT_DUE','LOCAL_DOOR_BLOCKED']);
function act(world,id,action){
 const version=world.frame().worldVersion;
 try {world.npc(id).submit({idempotencyKey:`food-supply-${id}-${version}`,
  expectedVersion:version,action:{actorId:id,...action}});return true;}
 catch(e){if((['PROPERTY_TAKE','PROPERTY_STORE'].includes(action.type)&&['PROPERTY_RESERVED','PROPERTY_NOT_AT_STORAGE','PROPERTY_PERSON_UNAVAILABLE','PROPERTY_ITEM_NOT_STORED','PROPERTY_ITEM_NOT_CARRIED','PROPERTY_HANDS_FULL','PROPERTY_RESERVED_FOR_WORKSHOP'].includes(e.code))||allowed.has(e.code)||action.type==='LIFE_SUPPLY_PICKUP'&&action.basketId!==undefined&&['LIFE_SUPPLY_BASKET_UNAVAILABLE','LIFE_SUPPLY_BASKET_NO_GAIN'].includes(e.code))return false;throw e;}
}
const close=(a,b)=>a&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;

function depotRoutes(snapshot,layout,personId,depot,care,experimental){
 const {x,y}=depot;
 const tiles=experimental?[{x,y},{x:x-1,y},{x:x+1,y}]:[{x,y}];
 const careClosed=careClosedFor(care,personId);
 return tiles.flatMap(tile=>{
  // The domain requires the pickup to be in the depot's context.
  if(experimental&&!layout.regions?.some(r=>r.contextId===depot.contextId&&
    tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h))return [];
  const route=previewRoute({snapshot,layout,personId,target:tile,careClosed});
  return ['REACHABLE','AT_TARGET'].includes(route.status)?[{tile,steps:route.steps}]:[];
 }).sort((a,b)=>a.steps-b.steps);
}

/** Select an actual reachable interaction tile, including an authorized door
 * approach. A route preview is not a promise of arrival or a resource write. */
export function supplyStationApproach({snapshot,layout,personId,station,care,preferShortcuts=false}){
 const closed=careClosedFor(care,personId);
 const reserved=new Set(snapshot.residents.filter(r=>r.id!==personId&&r.localGoal).map(r=>`${r.localGoal.x},${r.localGoal.y}`));
 const plans=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const tile={x:station.x+dx,y:station.y+dy};
  if(reserved.has(`${tile.x},${tile.y}`)||!layout.regions?.some(r=>r.contextId===station.contextId&&tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h))continue;
  const approach=previewApproach({snapshot,layout,personId,target:tile,careClosed:closed,preferShortcuts});
  if(approach)plans.push({...approach,tile});
 }
 return plans.sort((a,b)=>a.steps-b.steps||a.tile.y-b.tile.y||a.tile.x-b.tile.x)[0]??null;
}

export function deliveryMarketSite(world,marketId){
 if(!marketId)return null;
 return marketStallAt({localMarket:world.localMarketState(),construction:world.constructionState()},marketId)?.site??null;
}

// A voluntary depot trip can take hours in this layout. Leave a modest
// reserve before an actor becomes hungry or needs the toilet.
export const FOOD_SUPPLY_HUNGER_CEILING=FOOD_POLICY_THRESHOLD_V1-8;
export function canVolunteerForFoodSupply({hunger=0,bladder=0,hygiene=100,kitchenFood=false,reservedForElective=false}={}){
 if(kitchenFood&&reservedForElective)return false; // emergency supply may still interrupt
 if(primaryNeed({hunger:kitchenFood?hunger:0,bladder,hygiene}))return false;
 return !kitchenFood||(hunger<=FOOD_SUPPLY_HUNGER_CEILING&&bladder<73);
}
export function dispatchFoodSupply(world,layout,chooseDepotRoute,{shortElectiveActorIds=[],adaptive=false,excludeActorIds=[],basketPilot=false,basketAcquisitionPilot=false,predictivePilot=false,careWindowPilot=false,selectionObserver=null,basketReturnObserver=null,returnContinuityPilot=false,collectionContinuityPilot=false}={}){
 const life=world.lifeState(),supply=life?.supply;
 if(!supply||life.schemaVersion!==2)return;
 const snapshot=world.frame(),care=world.careState(),water=world.waterState();
 const task=supply.task;
 const preferShortcuts=adaptive&&world.localSpaceState?.()?.config?.autonomy?.taskContinuity===1;
 const acquisition=adaptive&&basketPilot===true&&basketAcquisitionPilot===true&&world.localSpaceState?.()?.config?.autonomy?.basketSupply===1;
 const predictive=acquisition&&predictivePilot===true;
 const forecast=(frame,state,id,plan,basketCandidate)=>supplyForecast({snapshot:frame,layout,life:state,care:world.careState(),activity:world.activityAuditState?.(),garden:world.gardenState(),personId:id,stationApproach:supplyStationApproach,preferShortcuts,collectionPlan:plan,basketCandidate,leaseRemaining:state.supply.task?Math.max(0,120-(state.simMinute-state.supply.task.startedAt)):120});
 const emergency=state=>state.fridge.stock.bread+state.fridge.stock.apple+(world.gardenState()?.stored??0)===0;
 const allowBasket=(frame,state,id,candidate,plan)=>!predictive||allowsPredictiveDetour(forecast(frame,state,id,plan),forecast(frame,state,id,plan,candidate),{emergency:emergency(state)});
 const basketPreview=(frame,state,id,food)=>previewBasketSupply({snapshot:frame,layout,life:state,property:world.propertyState?.(),garden:world.gardenState(),care:world.careState(),furnishings:world.furnishingState?.({includeSpots:false}),cottage:world.cottageState?.(),activity:world.activityAuditState?.(),personId:id,food,stationApproach:supplyStationApproach,preferShortcuts});
 function acquire(id,food){
  if(!acquisition)return false;
  const frame=world.frame(),state=world.lifeState(),p=world.propertyState();
  if(!p?.items||Object.values(p.items).some(i=>i.kind==='basket'&&i.location.kind==='CARRIED'&&i.location.id===id))return false;
  const chosen=basketPreview(frame,state,id,food).candidates[0];
  if(chosen?.source!=='CABINET'||!sharedSupplyBasket(p.items[chosen.basketId]))return false;
  if(predictive&&!allowBasket(frame,state,id,chosen,supplyStationApproach({snapshot:frame,layout,personId:id,station:state.supply.depot,care:world.careState(),preferShortcuts})))return false;
  const action=chosen.nextAction;
  return act(world,id,action.type==='PROPERTY_TAKE'?{...action,receiptId:`prop-basket-supply-take-${frame.worldVersion}`} :action);
 }
 // Recover only our own last successful acquisition. An existing collection
 // or cargo is never redirected. Needs, actual work, and trade retain priority.
 // Return attempts can resume after cold restart without private host state.
 const returnWindow=!task||!!snapshot.residents.find(r=>r.id===task.actorId)?.localGoal;
 if(acquisition&&(returnWindow||basketReturnObserver||returnContinuityPilot)){
  const p=world.propertyState(),cabinet=p?.storages['house-cabinet'];
  if(cabinet?.kind==='CABINET'&&cabinet.ownerKind==='COMMUNITY')for(const item of supplyBasketReturns({property:p,life,furnishings:world.furnishingState?.({includeSpots:false}),simMinute:life.simMinute})){
   const id=item.location.id,a=snapshot.residents.find(r=>r.id===id);
   const emit=reason=>basketReturnObserver?.({minute:life.simMinute,version:snapshot.worldVersion,itemId:item.id,actorId:id,reason});
   // A short independent return may use a blocked dispatch window, only with
   // kitchen reserves and no expiring collection. No new custody or movement rights.
   const independent=returnContinuityPilot&&task&&task.actorId!==id&&life.fridge.stock.bread+life.fridge.stock.apple>=4&&
    (task.phase==='DELIVER'||task.phase==='COLLECT'&&life.simMinute-task.startedAt<110);
   if(!returnWindow&&!independent){emit('SUPPLY_DISPATCH_WINDOW');continue;}
   const blocked=!a?'MISSING_ACTOR':excludeActorIds.includes(id)?'EXCLUDED_ACTOR':shortElectiveActorIds.includes(id)?'PERSONAL_RESERVATION':taskInterruption(world,id)?'NEEDS_INTERRUPTION':world.activityAuditState?.()?.actors?.[id]?.recoveryRequired?'RECOVERY':!canStartElective(world,a)?'ELECTIVE_UNAVAILABLE':null;
   if(blocked){emit(blocked);continue;}
   const plan=supplyStationApproach({snapshot,layout,personId:id,station:cabinet,care,preferShortcuts});
   if(!returnWindow&&(!plan||plan.steps>12)){emit('SUPPLY_DISPATCH_WINDOW');continue;}
   const action=close(a.localTile,cabinet)&&a.contextId===cabinet.contextId?{type:'PROPERTY_STORE',itemId:item.id,storageId:cabinet.id,receiptId:`prop-basket-supply-return-${snapshot.worldVersion}`}:plan?.action;
   if(!action){emit('NO_ACTION');continue;}
   if(act(world,id,action)){emit(action.type==='PROPERTY_STORE'?'RETURN_ACCEPTED':'APPROACH_ACCEPTED');return id;}
   emit('ACTION_REJECTED');
  }
 }

 if(!task){
  const food=['bread','apple'].filter(k=>life.fridge.stock[k]<=3&&supply.remaining[k]>0)
   .sort((a,b)=>life.fridge.stock[a]-life.fridge.stock[b]||a.localeCompare(b))[0];
  const request=food?{food}:marketRestockRequests(world,life)[0];
  if(!request)return;
  // Restocking is voluntary until the household has NO edible food at all.
  // A hungry resident must not be sent on a lengthy depot trip while an
  // immediate meal is available at the shared kitchen. Without any food,
  // someone must still be able to volunteer for the emergency supply trip.
  const kitchenFood=life.fridge.stock.bread+life.fridge.stock.apple+(world.gardenState()?.stored??0)>0;
  // First decisive exclusion in the original eligibility order; no extra world reads.
  const exclusions=selectionObserver&&adaptive?[]:null;
  const exclude=(a,reason)=>{if(exclusions)exclusions.push({id:a.id,reason});return false;};
  const candidates=snapshot.residents.filter(a=>{
    if(a.id===world.livelihoodState()?.active?.actorId)return exclude(a,'LIVELIHOOD');
    if(!a.localTile||a.localGoal||a.transit)return exclude(a,'MOVEMENT_OR_NO_TILE');
    if(a.id===water?.task?.actorId)return exclude(a,'WATER_TASK');
    if(careBusy(care,a.id))return exclude(a,'CARE_BUSY');
    if(gardenActorJob(world.gardenState(),a.id))return exclude(a,'GARDEN_JOB');
    if(world.marketWorkerOnDuty?.(a.id)||kitchenFood&&world.constructionWorkerOnDuty?.(a.id))return exclude(a,'MARKET_OR_CONSTRUCTION');
    if(adaptive&&(excludeActorIds.includes(a.id)||world.workshopWorkerOnDuty?.(a.id)||world.furnishingUserBusy?.(a.id)||
       world.gardenState()?.cooking?.session?.actorId===a.id||world.civicGreenState?.()?.job?.actorId===a.id||
       world.propertyState?.()?.maintenance?.job?.actorId===a.id||world.propertyState?.()?.maintenance?.infrastructure?.equipment?.job?.actorId===a.id||
       world.activityAuditState?.()?.actors?.[a.id]?.recoveryRequired&&kitchenFood))return exclude(a,'OTHER_COMMITMENT_OR_RECOVERY');
    const needs=care?.needs?.[a.id]??{};
    return canVolunteerForFoodSupply({hunger:life.hunger[a.id]??0,
      bladder:needs.bladder??0,hygiene:needs.hygiene??100,kitchenFood,reservedForElective:shortElectiveActorIds.includes(a.id)})||exclude(a,'NEEDS_OR_ELECTIVE_RESERVATION');
   })
   .sort((a,b)=>(Math.abs(a.localTile.x-supply.depot.x)+Math.abs(a.localTile.y-supply.depot.y))-
                 (Math.abs(b.localTile.x-supply.depot.x)+Math.abs(b.localTile.y-supply.depot.y))||a.id.localeCompare(b.id));
  if(adaptive){
   // A recently released collection is evidence that this actor's last
   // attempt did not succeed. Prefer another feasible volunteer, not an
   // unconditional ban or a second persistent task ledger.
   const lastRelease=supply.history?.findLast(r=>r.kind==='RELEASED'&&r.food===request.food);
   const recentlyReleased=id=>Number(lastRelease?.actorId===id&&life.simMinute-lastRelease.minute<45);
   const ranked=candidates.map(c=>({c,plan:supplyStationApproach({snapshot,layout,personId:c.id,station:supply.depot,care,preferShortcuts})}))
    .filter(x=>x.plan||exclude(x.c,'NO_ROUTE')).sort((a,b)=>recentlyReleased(a.c.id)-recentlyReleased(b.c.id)||a.plan.steps-b.plan.steps||a.c.id.localeCompare(b.c.id));
   // Only an isolated predictive research profile enables this preference.
   // Keep all eligible volunteers and preserve the emergency fallback.
   const ordered=predictive&&!request.marketId&&kitchenFood?preferFeasibleVolunteers(ranked.map(row=>{
    const {c,plan}=row;
    const candidate=basketPreview(snapshot,life,c.id,request.food).candidates[0];
    const usable=candidate&&(candidate.source==='HELD'||sharedSupplyBasket(world.propertyState?.()?.items?.[candidate.basketId]))&&allowBasket(snapshot,life,c.id,candidate,plan);
    return {...row,forecast:forecast(snapshot,life,c.id,plan,usable?candidate:undefined)};
   })):ranked;
   const attempted=[];
   const emit=(selected,deferred=false)=>{
    if(!exclusions)return;
    const rows=ordered.map(({c,plan,forecast})=>({id:c.id,steps:plan.steps,forecast:forecast??null,priority:forecastPriority(forecast)}));
    selectionObserver(structuredClone({minute:life.simMinute,version:snapshot.worldVersion,food:request.food,marketId:request.marketId??null,
     emergency:!kitchenFood,predictive:predictive&&!request.marketId&&kitchenFood,exclusions,baseline:ranked.map(r=>r.c.id),ordered:rows,attempted,selected,...(deferred?{deferred:"CARE_WINDOW"}:{})}));
   };
   if(careWindowPilot&&predictive&&!request.marketId&&deferCareConflictedCollection(ordered,{minute:life.simMinute,kitchenUnits:life.fridge.stock.bread+life.fridge.stock.apple})){emit(null,true);return;}
   for(const {c,plan} of ordered){
    if(exclusions)attempted.push(c.id);
    if(!act(world,c.id,{type:'LIFE_SUPPLY_ASSIGN',food:request.food,...(request.marketId?{marketId:request.marketId}:{})}))continue;
    emit(c.id);
    if(!request.marketId&&acquire(c.id,request.food))return c.id;
    if(plan.action)act(world,c.id,plan.action);
    return c.id;
   }
   emit(null);
   return;
  }
  for(const c of candidates){
   if(depotRoutes(snapshot,layout,c.id,supply.depot,care,!!chooseDepotRoute).length&&act(world,c.id,{type:'LIFE_SUPPLY_ASSIGN',food:request.food,
     ...(request.marketId?{marketId:request.marketId}:{})}))break;
  }
  return;
 }
 const actor=snapshot.residents.find(p=>p.id===task.actorId);
 // Expired, empty collection leases must not block other volunteers solely
 // because their holder is walking to care. Never cancel the movement or cargo.
 // Keep depot-directed journeys, unknown contexts, and market tasks unchanged.
 if(collectionContinuityPilot&&adaptive&&task.phase==='COLLECT'&&!task.marketId&&task.quantity===0&&
    life.simMinute-task.startedAt>=120&&actor?.localTile&&actor.localGoal&&!actor.transit&&
    !excludeActorIds.includes(actor.id)&&taskInterruption(world,actor.id)==='CARE'&&
    care?.careRooms?.some(room=>Object.values(room.fixtures??{}).some(tile=>tile?.x===actor.localGoal.x&&tile?.y===actor.localGoal.y))&&
    !close(actor.localGoal,supply.depot)){
  act(world,actor.id,{type:'LIFE_SUPPLY_RELEASE'});return;
 }
 if(!actor?.localTile||actor.transit||actor.localGoal||adaptive&&excludeActorIds.includes(actor.id))return;
 const interruption=taskInterruption(world,actor.id);
 const owned=life.residents[actor.id]?.inventory??{};
 const availableMeal=(owned.bread??0)+(owned.apple??0)+life.fridge.stock.bread+
  life.fridge.stock.apple+(world.gardenState()?.stored??0)>0;
 // The last carried food must be delivered even if its carrier is hungry:
 // yielding to an impossible meal would deadlock the household supply.
 const yielding=interruption==='CARE'||(interruption==='FOOD'&&availableMeal);
 if(task.phase==='DELIVER'&&yielding)return;
 if(task.phase==='COLLECT'&&life.simMinute-task.startedAt>=120){act(world,actor.id,{type:'LIFE_SUPPLY_RELEASE'});return;}
 if(yielding||careBusy(care,actor.id)||actor.id===water?.task?.actorId)return;
 const market=task.phase==='DELIVER'?deliveryMarketSite(world,task.marketId):null;
 const preferFridge=market&&(life.fridge.stock[task.food]<=3||life.simMinute-task.pickedAt>=MARKET_CARGO_DELAY_MINUTES);
 if(adaptive&&(!market||preferFridge)){
  if(task.phase==='COLLECT'&&!task.marketId&&acquire(actor.id,task.food))return actor.id;
  const station=task.phase==='COLLECT'?supply.depot:life.fridge;
  if(close(actor.localTile,station)&&actor.contextId===station.contextId){
   // Revalidate at the depot, whether acquired by this pilot or already held.
   if(basketPilot===true&&task.phase==='COLLECT'&&!task.marketId&&world.localSpaceState?.()?.config?.autonomy?.basketSupply===1){
    const preview=previewBasketSupply({snapshot,layout,life,property:world.propertyState?.(),garden:world.gardenState(),care,
     furnishings:world.furnishingState?.({includeSpots:false}),cottage:world.cottageState?.(),activity:world.activityAuditState?.(),
     personId:actor.id,food:task.food,stationApproach:supplyStationApproach,preferShortcuts});
    const held=preview.candidates.find(c=>c.source==='HELD'&&c.nextAction.type==='LIFE_SUPPLY_PICKUP');
    if(held&&act(world,actor.id,held.nextAction))return;
   }
   act(world,actor.id,{type:task.phase==='COLLECT'?'LIFE_SUPPLY_PICKUP':'LIFE_SUPPLY_DEPOSIT',...(market?{toFridge:true}:{})});return;
  }
  const approach=supplyStationApproach({snapshot,layout,personId:actor.id,station,care,preferShortcuts});
  if(approach?.action)act(world,actor.id,approach.action);
  return;
 }
 const fridgeTarget=(!market||preferFridge)&&task.phase==='DELIVER'?
  chooseFoodApproach({snapshot,layout,personId:actor.id,fridge:life.fridge,careClosed:careClosedFor(care,actor.id)}):null;
 if(market&&!fridgeTarget){
  const route=previewApproach({snapshot,layout,personId:actor.id,target:market.delivery,careClosed:careClosedFor(care,actor.id)});
  if(route?.steps===0&&actor.contextId===market.contextId)act(world,actor.id,{type:'LIFE_SUPPLY_DEPOSIT'});
  else if(route?.action)act(world,actor.id,route.action);
  return;
 }
 const target=task.phase==='COLLECT'?supply.depot:fridgeTarget;
 if(!target)return;
 const station=task.phase==='COLLECT'?supply.depot:life.fridge;
 if(close(actor.localTile,station)&&actor.contextId===station.contextId){
  act(world,actor.id,{type:task.phase==='COLLECT'?'LIFE_SUPPLY_PICKUP':'LIFE_SUPPLY_DEPOSIT',...(market?{toFridge:true}:{})});return;
 }
 if(task.phase==='COLLECT'&&chooseDepotRoute){
  const routes=depotRoutes(snapshot,layout,actor.id,supply.depot,care,true);
  if(!routes.length)return;
  const index=chooseDepotRoute({world,actorId:actor.id,depot:supply.depot,routes:structuredClone(routes)});
  // The adviser can only select one of the current route previews.
  const tile=(Number.isInteger(index)?routes[index]??routes[0]:routes[0]).tile;
  act(world,actor.id,{type:'MOVE_LOCAL',x:tile.x,y:tile.y});
  return;
 }
 const route=previewRoute({snapshot,layout,personId:actor.id,target,careClosed:careClosedFor(care,actor.id)});
 if(route.status==='REACHABLE')act(world,actor.id,{type:'MOVE_LOCAL',x:target.x,y:target.y});
}
