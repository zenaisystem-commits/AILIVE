/** Read-only activity scenarios. The canonical activity reducer is the only
 * source of energy/stress deltas. No recovery authorization or world access. */
import {advanceNeeds} from '../dist/core/activity-policy.js';
const score=x=>Number.isSafeInteger(x)&&x>=0&&x<=100;
const activities=new Set(['TRAVEL','WORK','ACTION','LEISURE','REST']);
const minutes=x=>Number.isSafeInteger(x)&&x>=0&&x<=43200;
const range=values=>({min:Math.min(...values),max:Math.max(...values)});
const signal=(count,total)=>count===0?'NONE_IN_SCENARIO':count===total?'ALL_PHASES':'SOME_PHASES';
// These are existing work-admission reference thresholds, not the actual
// actor-specific home-recovery gate or a universal safety limit.
const low=n=>n.energy<=30, high=n=>n.stress>=85;
export function projectBiologicalReserves({energy,stress,segments,phase}={}){
 if(!score(energy)||!score(stress)||!Array.isArray(segments)||segments.length<1||segments.length>32||
    Array.from(segments).some(s=>!s||!activities.has(s.activity)||!minutes(s.minutes))||
    segments.reduce((n,s)=>n+s.minutes,0)>43200||
    (phase!==undefined&&(!Number.isSafeInteger(phase)||phase<0||phase>29)))return {status:'UNKNOWN',reason:'INVALID_ACTIVITY_EVIDENCE'};
 // Every possible residual minute is evaluated; preserve phase across segments
 // as advanceNeeds does. Synthetic social is immaterial for these activities.
 const phases=phase===undefined?Array.from({length:30},(_,i)=>i):[phase];
 const states=phases.map(p=>({updatedAt:30-p,activity:'ACTION',needs:{energy,stress,social:50}}));
 let at=30;
 const result=[];
 for(const segment of segments){
  at+=segment.minutes;
  for(const state of states){state.activity=segment.activity;advanceNeeds(state,at);}
  const values=states.map(s=>s.needs);
  result.push({activity:segment.activity,minutes:segment.minutes,elapsed:at-30,
   energy:range(values.map(n=>n.energy)),stress:range(values.map(n=>n.stress)),
   lowEnergy:signal(values.filter(low).length,values.length),highStress:signal(values.filter(high).length,values.length)});
 }
 return {status:'SCENARIO_ONLY',phaseCount:phases.length,initial:{energy,stress},segments:result,
  method:'canonical advanceNeeds; activity labels are hypothetical; unknown phase is enumerated; REST is explicit reducer REST, not home WAIT recovery; no forecast of interrupts or permission'};
}
/** Reusable itinerary comparison; no inference that local tile movement is TRAVEL. */
export function projectTaskReserveScenarios({energy,stress,collection,delivery,returnCost=0}={}){
 if(![collection,delivery,returnCost].every(minutes)||collection+delivery+returnCost>43200)return {status:'UNKNOWN',reason:'INVALID_ROUTE_EVIDENCE'};
 const lengths=[collection,delivery,returnCost];
 const scenario=activity=>projectBiologicalReserves({energy,stress,segments:lengths.map(minutes=>({activity,minutes}))});
 return {status:score(energy)&&score(stress)?'SCENARIO_ONLY':'UNKNOWN',travel:scenario('TRAVEL'),work:scenario('WORK')};
}
