/** DEV68f3b3c5: pure, actor-scoped advice over existing route and needs evidence.
 * No authorization, commands, assignment ledger or changes to biological rates. */
import {forecastTaskWindow} from './task-feasibility.mjs';
import {careBusy} from './care-view.mjs';

export function supplyForecast({snapshot,layout,life,care,activity,garden,personId,stationApproach,preferShortcuts,collectionPlan,basketCandidate,leaseRemaining=120}){
 const n=care?.needs?.[personId],v=activity?.actors?.[personId],own=life.residents?.[personId]?.inventory;
 const mealAvailable=(own?.bread??0)+(own?.apple??0)+life.fridge.stock.bread+life.fridge.stock.apple+(garden?.stored??0)>0;
 let collection=null,delivery=null,returnCost=0;
 if(basketCandidate){
  collection=basketCandidate.collection+1;
  delivery=basketCandidate.firstDelivery-collection;
  returnCost=basketCandidate.total-basketCandidate.firstDelivery;
 }else if(collectionPlan?.tile){
  const next={...snapshot,residents:snapshot.residents.map(r=>r.id===personId?{...r,localTile:collectionPlan.tile,localGoal:null,contextId:life.supply.depot.contextId}:r)};
  const drop=stationApproach({snapshot:next,layout,personId,station:life.fridge,care,preferShortcuts});
  collection=collectionPlan.steps+1;delivery=drop?drop.steps+1:null;
 }
 return forecastTaskWindow({hunger:life.hunger?.[personId],bladder:n?.bladder,hygiene:n?.hygiene,energy:v?.energy,stress:v?.stress,recoveryRequired:v?.recoveryRequired,careActive:careBusy(care,personId),mealAvailable,collection,delivery,returnCost,leaseRemaining});
}
// Explicitly ordinal, not a probability. Earlier/nominal risks dominate
// delay-only signals; no resident is disqualified by the score.
export function forecastPriority(f){
 if(!f||f.status==='UNKNOWN')return null;
 const severity={OUTSIDE_SCENARIO:0,POSSIBLE_DELAY:1,POSSIBLE_NOMINAL:2,WITHIN_NOMINAL:3};
 const flags=f.flags??[];
 return [Number(flags.includes('COLLECTION_LEASE_AT_RISK')),Number(flags.includes('COLLECTION_LEASE_DELAY_RISK')),
  flags.filter(x=>['CARE_ACTIVE','RECOVERY_NOW','LOW_ENERGY_NOW','HIGH_STRESS_NOW'].includes(x)).length,
  ...['collection','delivery','return'].map(phase=>Object.values(f.crossings).reduce((sum,c)=>sum+severity[c[phase]],0))];
}
function compare(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;}
/** Preserve original order if evidence is incomplete, or emergency supply is needed. */
export function preferFeasibleVolunteers(ranked,{emergency=false}={}){
 if(emergency)return ranked;
 const rows=ranked.map((r,index)=>({r,index,priority:forecastPriority(r.forecast)}));
 if(rows.some(r=>r.priority===null))return ranked;
 return rows.sort((a,b)=>compare(a.priority,b.priority)||a.index-b.index).map(r=>r.r);
}
/** A basket detour must not worsen known forecast risk; unknown retains direct transport. */
export function allowsPredictiveDetour(normal,basket,{emergency=false}={}){
 if(emergency)return true;
 const n=forecastPriority(normal),b=forecastPriority(basket);
 return n!==null&&b!==null&&compare(b,n)<=0;
}

/** DEV68f5e2: only defer a new, non-emergency household collection when
 * every reachable volunteer is forecast to reach a care threshold before
 * pickup. The fixed world-clock retry boundary preserves a bounded fallback
 * without introducing a second task ledger or a persistent reservation. */
export function deferCareConflictedCollection(ranked,{minute,kitchenUnits}={}){
 if(!Number.isSafeInteger(minute)||minute<0||minute%15===0||!Number.isSafeInteger(kitchenUnits)||kitchenUnits<2||!ranked.length)return false;
 return ranked.every(({forecast:f})=>f?.status==='RISK_OBSERVED'&&['bladder','hygiene'].some(k=>f.crossings?.[k]?.collection==='WITHIN_NOMINAL'));
}
