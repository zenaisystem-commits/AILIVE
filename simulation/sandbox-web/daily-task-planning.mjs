/** Read-only timing alternatives using existing task and biological forecasts.
 * No future care, availability, permission or home-rest gain is fabricated. */
import {forecastTaskWindow} from './task-feasibility.mjs';
import {projectTaskReserveScenarios} from './biological-reserves.mjs';
export function previewDailyTaskPlanning(input={}){
 const baseline=forecastTaskWindow({...input,startDelay:0});
 if(baseline.status==='UNKNOWN')return {status:'UNKNOWN',reason:baseline.reason};
 const alternatives=[0,15,30].map(startDelay=>{
  const forecast=startDelay===0?baseline:forecastTaskWindow({...input,startDelay});
  return {kind:startDelay===0?'START_NOW':'WAIT_WITHOUT_CONFIRMED_RELIEF',startDelay,
   collectionAt:forecast.horizons.collection,deliveryAt:forecast.horizons.delivery,returnAt:forecast.horizons.return,
   delayedCollectionAt:forecast.delayHorizons.collection,flags:forecast.flags,crossings:forecast.crossings,
   leaseSlack:input.leaseRemaining-forecast.horizons.collection,status:forecast.status};
 });
 const reasons=[];
 if(baseline.flags.some(f=>f.startsWith('BLADDER_')||f.startsWith('HYGIENE_')||f==='CARE_ACTIVE'))reasons.push('CARE');
 if(baseline.flags.some(f=>f.startsWith('HUNGER_')||f==='NO_CURRENT_MEAL'))reasons.push('FOOD');
 if(baseline.flags.some(f=>['LOW_ENERGY_NOW','HIGH_STRESS_NOW','RECOVERY_NOW'].includes(f)))reasons.push('RECOVERY');
 const reserves=projectTaskReserveScenarios({energy:input.energy,stress:input.stress,collection:input.collection,delivery:input.delivery,returnCost:input.returnCost??0});
 // Recheck actual location, remaining lease and needs after a prerequisite; no assumption
 // that a wait or care can be completed or that the existing assignment may be released.
 const conditional=reasons.map(reason=>({kind:'REASSESS_AFTER_CONFIRMED_'+reason,status:'REQUIRES_FRESH_EVIDENCE',duration:null,mayReleaseAssignment:false}));
 return {status:'SCENARIOS_ONLY',alternatives,conditional,reserves,
  constraints:{leaseRemaining:input.leaseRemaining,mealAvailable:input.mealAvailable,careActive:input.careActive??false},
  method:'fixed 0/15/30-minute start offsets within the same lease; uninterrupted need drift; no rest credit for WAIT; conditional recheck after observed changes; direct-route activity scenarios only; no authority, ranking or automatic deferral'};
}
