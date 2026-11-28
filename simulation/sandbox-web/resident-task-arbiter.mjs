import {canPlanPaidWork} from './paid-work-window.mjs';
import {sharedComputerAvailable} from './maintenance-foresight.mjs';
import {gardenRecoveryRequired} from './vital-reaction-policy.mjs';
import {gardenActorJob,gardenPlotJob,gardenFreeSeeds} from '../dist/core/domain-garden.js';
/**
 * First, deliberately small host-level arbitration gate for NEW optional tasks.
 * It does not replace the canonical domain planner or perform actions. The
 * selected domain policy must still authorize its task through the WorldStore.
 * Work already in progress always gets its normal progress/cancel pass.
 */
import {chooseWorkDeskApproach} from './livelihood-workstation.mjs';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {gardenPlotPhase,effectiveGardenGrowthMinutes} from '../dist/core/domain-garden.js';
import {evaluateSeasonWeather} from './weather-seasons.mjs';
import {commissionCanBeTaken} from '../dist/core/domain-livelihood.js';
import {paidWorkMotivation} from './task-policy-values.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {findFoodApproach} from './food-approach.mjs';
import {rankMarketVolunteers} from './local-market-policy.mjs';
import {rankExternalInvitation} from './external-visitor-policy.mjs';
import {civicGreenOpportunity} from './civic-green-policy.mjs';
import {civicGreenCandidates} from '../dist/core/domain-civic-green.js';
import {completedPracticeCount,WORK_EXPERIENCE_POLICY_V1} from './work-experience-policy.mjs';
import {scoreResidentCandidates,formatDecisionTrace} from './candidate-scorer.mjs';
import {checkInstitutionalSlotConflict} from './institutions-policy.mjs';

/** One shared urgency check for elective work, garden jobs and Mind choices. */
export function primaryNeed({hunger=0,bladder=0,hygiene=100}={}){
  const needs=[];
  if(hunger>=FOOD_POLICY_THRESHOLD_V1)needs.push({kind:'FOOD',urgency:Math.min(100,60+(hunger-FOOD_POLICY_THRESHOLD_V1)*2)});
  // Toileting can be requested proactively at 73; only at 85 does it
  // become a hard veto on NEW voluntary work. Otherwise paid jobs can never
  // finish while the bladder increases gradually during a long physical trip.
  if(bladder>=85)needs.push({kind:'TOILET',urgency:Math.min(100,60+(bladder-85)*2)});
  if(hygiene<=43)needs.push({kind:'SHOWER',urgency:Math.min(100,60+(43-hygiene)*2)});
  return needs.sort((a,b)=>b.urgency-a.urgency||a.kind.localeCompare(b.kind))[0]??null;
}
/** First blocking reason, in the same order as the original elective gate. */
export function electiveBlockReason(world,actor,{life=world.lifeState(),care=world.careState(),water=world.waterState(),allowVisitorAppointment=false,pumpRecovery=false,allowCatchmentWorker=false}={}){
  if(!actor?.localTile)return 'NO_POSITION';
  if(world.propertyState?.()?.maintenance?.job?.actorId===actor.id||world.propertyState?.()?.maintenance?.infrastructure?.equipment?.job?.actorId===actor.id)return 'MAINTENANCE';
  if(world.furnishingUserBusy?.(actor.id))return 'FURNISHING';
  if(world.gardenState()?.cooking?.session?.actorId===actor.id)return 'COOKING';
  if(actor.transit||actor.localGoal)return 'MOVEMENT';
  if(careBusy(care,actor.id))return 'CARE';
  if(!allowVisitorAppointment&&world.frame().externalVisitors?.some(v=>v.inviterId===actor.id&&['INVITED','ACCEPTED','WALKING_IN','WAITING'].includes(v.status)))return 'VISITOR';
  if(world.constructionWorkerOnDuty?.(actor.id)||world.workshopWorkerOnDuty?.(actor.id)||world.marketWorkerOnDuty?.(actor.id))return 'ON_DUTY';
  if(water?.task?.actorId===actor.id)return 'WATER';
  const catchment=water?.catchment;
  if(!allowCatchmentWorker&&catchment?.installedAt===null&&catchment.lastWorkerId===actor.id&&
   catchment.lastWorkedAt!==null&&water.simMinute-catchment.lastWorkedAt<=1)return 'WATER_CATCHMENT';
  if(life?.supply?.task?.actorId===actor.id)return 'SUPPLY';
  if(gardenActorJob(world.gardenState(),actor.id))return 'GARDEN';
  if(world.civicGreenState?.()?.job?.actorId===actor.id)return 'CIVIC';
  if(world.livelihoodState()?.active?.actorId===actor.id)return 'PAID_WORK';
  const needs=care?.needs?.[actor.id]??{};
  return primaryNeed({hunger:life?.hunger?.[actor.id]??0,bladder:pumpRecovery&&(care?.waterRemaining??80)<1?0:needs.bladder??0,hygiene:pumpRecovery&&(care?.waterRemaining??80)<5?100:needs.hygiene??100})?.kind??null;
}
export function canStartElective(world,actor,options){return electiveBlockReason(world,actor,options)===null;}
const GARDEN_RANK={DELIVER:65,HARVEST:55,SAVE_SEED:48,TEND:43,PLANT:31};
// Called only for residents who can start an elective task. A plot is usable
// from any reachable standing tile within the domain's interaction radius.
export function gardenOpportunity({snapshot,layout,actor,garden,life,care,seed=17}){
 const access={snapshot,layout,personId:actor.id,careClosed:careClosedFor(care,actor.id)};
 const weatherOpts=garden?.weatherRuleVersion?{weatherRuleVersion:garden.weatherRuleVersion,seed}:undefined;
 const tasks=[];
 const offerPlot=(plot,phase)=>{
  const approach=findWaterStationApproach({...access,station:plot});
  if(approach)tasks.push({phase,plotId:plot.id,target:approach.tile,steps:approach.steps});
 };
 if(garden.advanced){
  for(const plot of garden.plots){
   const j=gardenPlotJob(garden,plot.id);
   if(j){if(j.phase==='DELIVER'&&j.actorId===null)offerPlot(plot,'DELIVER');continue;}
   const phase=gardenPlotPhase(plot,snapshot.simMinute,gardenFreeSeeds(garden),weatherOpts);if(phase)offerPlot(plot,phase);
  }
  if(gardenFreeSeeds(garden)===0&&garden.seeds<6&&garden.stored>=2&&garden.plots.some(p=>p.plantedAt===null&&!gardenPlotJob(garden,p.id))){
   const approach=findFoodApproach({...access,fridge:life.fridge});if(approach)tasks.push({phase:'SAVE_SEED',plotId:null,...approach});
  }
 }else if(garden.job){
  if(garden.job.actorId!==null||garden.job.phase!=='DELIVER')return null;
  const plot=garden.plots.find(p=>p.id===garden.job.plotId);
  if(plot)offerPlot(plot,'DELIVER');
 }else{
  for(const plot of garden.plots){
   const phase=gardenPlotPhase(plot,snapshot.simMinute,garden.seeds,weatherOpts);
   if(phase)offerPlot(plot,phase);
  }
  if(garden.seeds===0&&garden.stored>=2&&garden.plots.some(p=>p.plantedAt===null)){
   const approach=findFoodApproach({...access,fridge:life.fridge});
   if(approach)tasks.push({phase:'SAVE_SEED',plotId:null,...approach});
  }
 }
 return tasks.sort((a,b)=>GARDEN_RANK[b.phase]-GARDEN_RANK[a.phase]||a.steps-b.steps||
  (a.plotId??'').localeCompare(b.plotId??''))[0]??null;
}
function collectElectiveCandidates(world,layout,{allowWork=true,allowGarden=true,allowCivicGreen=true,allowMarket=true,allowVisit=true,preferredWorkActorId=null,preferredGardenActorId=null,excludeActorIds=[],enableWorkLearning=false,incomePilot=false,maintenancePilot=false,activeAgreements=[],founderOriginIds=[],activeMandateHolderIds=[],seed=17,multiFactorArbiter=false}={}){
 if(typeof enableWorkLearning!=='boolean')throw new TypeError('INVALID_WORK_LEARNING_MODE');
 const snapshot=world.frame(),life=world.lifeState(),care=world.careState(),water=world.waterState(),
  garden=world.gardenState(),livelihood=world.livelihoodState(),household=world.householdState();
 if(!life||!garden||!livelihood||!household)return null;
 const excluded=new Set(excludeActorIds);
 const free=snapshot.residents.filter(actor=>!excluded.has(actor.id)&&canStartElective(world,actor,{life,care,water}));
 const actorById=new Map(snapshot.residents.map(a=>[a.id,a]));
 // V2: yard contexts are considered adjacent for trip-chaining bonus.
 // park → garden, kitchen; garden → park, kitchen; kitchen → park, garden; well → park.
 const YARD_ADJACENT=Object.freeze({park:new Set(['garden','kitchen']),garden:new Set(['park','kitchen']),kitchen:new Set(['park','garden']),well:new Set(['park'])});
 const isAdjacentContext=(actorCtx,targetCtx)=>multiFactorArbiter&&(YARD_ADJACENT[actorCtx]?.has(targetCtx)??false);
 const weatherActive=water?.weatherRuleVersion===1||garden?.weatherRuleVersion===1;
 const weather=weatherActive?evaluateSeasonWeather(snapshot.simMinute,{seed}):null;
 const hasPergola=weatherActive&&Object.values(world.constructionState?.()?.structures??{}).some(st=>st?.blueprintId==='neighborhood-pergola-v1'||st?.civicStyle==='SHELTER');
 const outdoorDelta=weather?.outdoorRestPenalty?-(hasPergola?weather.outdoorRestPenalty*0.75:weather.outdoorRestPenalty*1.5):0;
 const candidates=[];
 const slotBlocked=(resourceId,actorId)=>activeAgreements?.length?checkInstitutionalSlotConflict(activeAgreements,{resourceId,actorId,simMinute:snapshot.simMinute,founderOriginIds,activeMandateHolderIds}).conflict:false;
 const visitOffer=allowVisit?rankExternalInvitation(world,free):null;
 if(visitOffer){
  const host=actorById.get(visitOffer.personId);
  candidates.push({...visitOffer,id:`VISIT:${visitOffer.personId}:${visitOffer.contactId??'guest'}`,
   baseScore:visitOffer.score+outdoorDelta,sameContext:host?.contextId==='park',reachable:true});
 }
 if(allowMarket){
  const eligible=new Set(free.map(actor=>actor.id));
  const market=world.localMarketState?.();
  for(const offer of rankMarketVolunteers(world,layout)){
   if(!eligible.has(offer.personId))continue;
   const actor=actorById.get(offer.personId);
   const stallId=offer.stallId??offer.marketId??'market-counter';
   const sales=market?.wallets?.[offer.personId]?.sales??0;
   candidates.push({id:`MARKET:${offer.personId}:${stallId}`,kind:'MARKET',personId:offer.personId,
    stallId,resourceId:stallId,score:offer.score,baseScore:offer.score+outdoorDelta*0.5,practiceCount:sales,
    steps:offer.steps,sameContext:actor?.contextId==='park',
    slotConflict:slotBlocked(stallId,offer.personId),reachable:true,
    reason:'FUNDED_CUSTOMER_NEAR_MARKET'});
  }
 }
 if(allowWork&&!livelihood.active&&livelihood.availableOffers>0){
  const practiceReceipts=enableWorkLearning?(livelihood.completed??[]).map(r=>({
   id:r.id,source:'livelihood',recipeId:'livelihood:commission',phase:'COMPLETED',
   actorId:r.actorId,minute:r.completedAt})):[];
  const market=world.localMarketState?.();
  const cottage=world.cottageState?.();
  for(const actor of free){
   const motive=paidWorkMotivation(household,market,actor.id,cottage,{adaptive:!!garden.advanced,residentCount:snapshot.residents.length-(cottage?.residentId?1:0),livelihood,simMinute:snapshot.simMinute,incomePilot});
   if((preferredWorkActorId&&actor.id!==preferredWorkActorId)||!motive.eligible||
      !commissionCanBeTaken(livelihood,actor.id,snapshot.simMinute))continue;
   const e=world.propertyState?.()?.maintenance?.infrastructure?.equipment;
   const route=chooseWorkDeskApproach({snapshot,layout,personId:actor.id,careClosed:careClosedFor(care,actor.id),sharedAvailable:sharedComputerAvailable(e,{maintenancePilot})});
   if(!route||!commissionCanBeTaken(livelihood,actor.id,snapshot.simMinute,route.steps)||!canPlanPaidWork(world,actor,route.steps,livelihood.requiredMinutes))continue;
   const traits=world.npc(actor.id).personality()?.traits??{};
   const pressure=motive.pressure;
   const practice=enableWorkLearning?completedPracticeCount({
    receipts:practiceReceipts,
    source:'livelihood',recipeId:'livelihood:commission',actorId:actor.id,
    simMinute:snapshot.simMinute}):0;
   const practiceBonus=practice*WORK_EXPERIENCE_POLICY_V1.bonusPerReceipt;
   const interest=(traits.persistence??0)/5;
   candidates.push({id:`WORK:${actor.id}`,kind:'WORK',personId:actor.id,resourceId:'house-desk',
    score:34+pressure+interest+practiceBonus,baseScore:34,needPressure:pressure,
    practiceCount:practice,interestDelta:interest,steps:route.steps,
    sameContext:actor.contextId==='work',slotConflict:slotBlocked('house-desk',actor.id),reachable:true,
    reason:practice?'PAID_WORK_AVAILABLE_OWN_COMPLETION':motive.reason});
  }
 }
 if(allowGarden){
  const recoveryAudit=garden.advanced?world.activityAuditState?.()?.actors:null;
  const gardenReceipts=Array.isArray(garden.records)?garden.records:[];
  for(const actor of free){
   if(preferredGardenActorId&&actor.id!==preferredGardenActorId)continue;
   const task=gardenOpportunity({snapshot,layout,actor,garden,life,care,seed});
   if(task&&garden.advanced&&gardenRecoveryRequired(world,actor.id,task.phase,recoveryAudit?.[actor.id]))continue;
   if(!task)continue;
   const traits=world.npc(actor.id).personality()?.traits??{};
   const interest=(traits.curiosity??0)/5;
   const targetContext=(task.phase==='DELIVER'||task.phase==='SAVE_SEED')?(life.fridge?.contextId??'kitchen'):'park';
   const gPractice=enableWorkLearning?Math.min(4,gardenReceipts.filter(r=>r.actorId===actor.id&&['PLANTED','TENDED','STORED','SEED_SAVED'].includes(r.type)).length):0;
   const resId=task.plotId??'garden-seed-table';
   const weatherAdj=targetContext==='park'?outdoorDelta:0;
   candidates.push({id:`GARDEN:${actor.id}:${resId}`,kind:'GARDEN',personId:actor.id,
    plotId:task.plotId??null,resourceId:resId,phase:task.phase,
    score:GARDEN_RANK[task.phase]+interest,baseScore:GARDEN_RANK[task.phase]+weatherAdj,
    practiceCount:gPractice,interestDelta:interest,steps:task.steps,
    sameContext:actor.contextId===targetContext||isAdjacentContext(actor.contextId,targetContext),slotConflict:slotBlocked(resId,actor.id),reachable:true,
    reason:`GARDEN_${task.phase}_READY`});
  }
 }
 if(allowCivicGreen&&typeof world.civicGreenState==='function'){
  const green=world.civicGreenState();
  const available=green?.job?[]:civicGreenCandidates({construction:world.constructionState(),
   civicGreen:green,simMinute:snapshot.simMinute,garden});
  for(const actor of available.length?free:[]){
   const task=civicGreenOpportunity(world,layout,actor,{snapshot,care,candidates:available});
   if(!task)continue;
   const traits=world.npc(actor.id).personality()?.traits??{};
   const interest=(traits.curiosity??0)/8+(traits.persistence??0)/12;
   const base=task.phase==='TEND'?49:task.phase==='REPLANT'?43:37;
   candidates.push({id:`CIVIC_GREEN:${actor.id}`,kind:'CIVIC_GREEN',personId:actor.id,
    score:base+interest,baseScore:base+outdoorDelta,interestDelta:interest,steps:task.steps,
    sameContext:actor.contextId==='park',reachable:true,
    reason:task.phase==='TEND'?'OBSERVED_PUBLIC_GREEN_CARE_NEEDED':'PUBLIC_GREEN_INITIATIVE'});
  }
 }
 return {snapshot,garden,candidates,free};
}

/**
 * Decide which optional assignment MAY be attempted this minute, not which
 * action succeeds. Need gates, reachability and Mind preference are read-only.
 * Returns at most one candidate. No parallel planner state or fake completion.
 */
export function chooseNewTask(world,layout,options={}){
 const collected=collectElectiveCandidates(world,layout,options);
 if(!collected)return null;
 const {candidates}=collected;
 if(options.multiFactorArbiter){
  const scored=scoreResidentCandidates(candidates,{weights:options.candidateWeights});
  const w=scored.winner;
  if(!w)return null;
  return {kind:w.kind,personId:w.personId,reason:w.reason,
   ...(w.kind==='VISIT'&&w.contactId?{contactId:w.contactId}:{}),
   ...(w.kind==='GARDEN'&&w.plotId?{plotId:w.plotId}:{}),
   trace:formatDecisionTrace(scored)};
 }
 // Legacy V1 exact score ordering for 100% replay parity on ALPHA_HOME_V1 saves.
 const picked=candidates.filter(c=>!c.slotConflict).sort((a,b)=>b.score-a.score||a.steps-b.steps||
   a.personId.localeCompare(b.personId)||a.kind.localeCompare(b.kind))[0]??null;
 return picked?{kind:picked.kind,personId:picked.personId,reason:picked.reason,
   ...(picked.kind==='VISIT'?{contactId:picked.contactId}:{})}:null;
}

/**
 * Multi-actor non-colliding task assignment (DEV78 Phase 1A).
 * Eliminates the global 1-task-per-minute settlement bottleneck by assigning
 * up to one conflict-free elective task per free resident in deterministic
 * multi-factor score order while reserving shared work, plots and stalls.
 */
export function chooseNewTaskBatch(world,layout,options={}){
 const collected=collectElectiveCandidates(world,layout,options);
 if(!collected)return [];
 const {garden,candidates}=collected;
 const scored=scoreResidentCandidates(candidates,{weights:options.candidateWeights});
 const assignedActors=new Set();
 const usedSingletonKinds=new Set();
 const usedGardenResources=new Set();
 const usedMarketStalls=new Set();
 const chosen=[];

 for(const item of scored.ranked){
  if(!item.personId||assignedActors.has(item.personId))continue;
  if(['WORK','VISIT','CIVIC_GREEN'].includes(item.kind)&&usedSingletonKinds.has(item.kind))continue;
  if(item.kind==='GARDEN'){
   if(!garden.advanced&&usedSingletonKinds.has('GARDEN'))continue;
   const gRes=item.plotId??'SAVE_SEED';
   if(usedGardenResources.has(gRes))continue;
   usedGardenResources.add(gRes);
   usedSingletonKinds.add('GARDEN');
  }else if(item.kind==='MARKET'){
   const stall=item.stallId??'market-counter';
   if(usedMarketStalls.has(stall))continue;
   usedMarketStalls.add(stall);
  }else{
   usedSingletonKinds.add(item.kind);
  }
  assignedActors.add(item.personId);
  const perActorScored=scoreResidentCandidates(candidates.filter(c=>c.personId===item.personId),{weights:options.candidateWeights});
  chosen.push({
   kind:item.kind,
   personId:item.personId,
   reason:item.reason,
   score:item.total,
   trace:formatDecisionTrace(perActorScored),
   ...(item.kind==='VISIT'&&item.contactId?{contactId:item.contactId}:{}),
   ...(item.kind==='GARDEN'&&item.plotId?{plotId:item.plotId}:{}),
   ...(item.kind==='MARKET'&&item.stallId?{stallId:item.stallId}:{})
  });
 }
 return chosen;
}

/** Pure per-resident diagnostic trace projection for AP07 ("Warum jetzt?"). */
export function projectResidentArbitrationTraces(world,layout,options={}){
 const snapshot=world.frame?.();
 if(!snapshot?.residents)return {};
 const collected=collectElectiveCandidates(world,layout,options);
 const candidates=collected?.candidates??[];
 const life=world.lifeState?.(),care=world.careState?.(),water=world.waterState?.();
 const out={};
 for(const actor of snapshot.residents){
  const blockReason=electiveBlockReason(world,actor,{life,care,water});
  const own=candidates.filter(c=>c.personId===actor.id);
  const scored=scoreResidentCandidates(own,{weights:options.candidateWeights});
  out[actor.id]={
   blockReason,
   winner:scored.winner?{kind:scored.winner.kind,total:scored.winner.total,steps:scored.winner.steps,reason:scored.winner.reason}:null,
   candidateCount:scored.ranked.length,
   rejectedCount:scored.rejected.length,
   trace:blockReason?`Gebunden / Vorrang: ${blockReason}`:formatDecisionTrace(scored)
  };
 }
 return out;
}

/** Pure diagnostic trace helper for explaining multi-factor task arbitration. */
export function explainTaskArbitration(candidates, options){
 const scored=scoreResidentCandidates(candidates,options);
 return {...scored,trace:formatDecisionTrace(scored)};
}
