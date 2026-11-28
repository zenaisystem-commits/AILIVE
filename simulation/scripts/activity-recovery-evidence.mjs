/** Verification-only calibration from consecutive canonical activity audit snapshots.
 * Boundary observations are not proof of uninterrupted activity or causal accrual. */
import {createActivityBudget,classifyMinute,CATEGORIES} from './activity-budget.mjs';
import {projectBiologicalReserves} from '../sandbox-web/biological-reserves.mjs';
const modeled=new Set(['WORK','TRAVEL','ACTION','LEISURE','REST']);
const validScore=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
function validate(s,ids){
 if(!Number.isSafeInteger(s?.minute)||!Number.isSafeInteger(s?.version)||!s.actors||Object.keys(s.actors).sort().join('\0')!==ids.join('\0'))throw Error('INVALID_RECOVERY_SNAPSHOT');
 for(const id of ids){const a=s.actors[id];if(!a||!validScore(a.energy)||!validScore(a.stress)||!Number.isSafeInteger(a.needsUpdatedAt)||a.needsUpdatedAt>s.minute||typeof a.activity!=='string'||![null,'REST_WINDOW','DAY_RECOVERY'].includes(a.rest))throw Error('INVALID_RECOVERY_ACTOR');}
}
const bucket=()=>({minutes:0,energyGained:0,energyLost:0,stressGained:0,stressLost:0,energyGainMinutes:0,clockAdvancedMinutes:0});
const add=(b,de,ds,advance)=>{b.minutes++;b.energyGained+=Math.max(0,de);b.energyLost+=Math.max(0,-de);b.stressGained+=Math.max(0,ds);b.stressLost+=Math.max(0,-ds);b.energyGainMinutes+=Number(de>0);b.clockAdvancedMinutes+=Number(advance>0);};
export function createActivityRecoveryEvidence(initial){
 const ids=Object.keys(initial?.actors??{}).sort();if(!ids.length)throw Error('NO_RECOVERY_ACTORS');validate(initial,ids);
 let prev=structuredClone(initial);const start=prev.minute,budget=createActivityBudget(prev,ids);
 const actors=Object.fromEntries(ids.map(id=>[id,{initial:{energy:prev.actors[id].energy,stress:prev.actors[id].stress},final:{energy:prev.actors[id].energy,stress:prev.actors[id].stress},byOccupation:Object.fromEntries(CATEGORIES.map(k=>[k,bucket()])),protectedBoth:{REST_WINDOW:bucket(),DAY_RECOVERY:bucket()},projection:{matched:0,different:0,notComparable:0,examples:[]}}]));
 return {observe(next){
  validate(next,ids);if(next.minute!==prev.minute+1||next.version<prev.version)throw Error('RECOVERY_NONCONTIGUOUS');
  for(const id of ids)if(next.actors[id].needsUpdatedAt<prev.actors[id].needsUpdatedAt)throw Error('RECOVERY_CLOCK_REVERSED');
  // All input checked before any accumulation. The canonical clock may retain a partial span.
  for(const id of ids){const a=prev.actors[id],b=next.actors[id],r=actors[id],de=b.energy-a.energy,ds=b.stress-a.stress,advance=b.needsUpdatedAt-a.needsUpdatedAt;
   const category=classifyMinute(a,b);add(r.byOccupation[category],de,ds,advance);
   if(a.rest&&a.rest===b.rest&&category===a.rest)add(r.protectedBoth[a.rest],de,ds,advance);
   r.final={energy:b.energy,stress:b.stress};
   const phase=prev.minute-a.needsUpdatedAt;
   // Only stable explicit labels and an exact residual phase are comparable. Other events
   // can affect needs even then, so differences are evidence, not reducer failures.
   if(a.activity!==b.activity||!modeled.has(a.activity)||phase>29||advance!==(phase===29?30:0)){r.projection.notComparable++;continue;}
   const p=projectBiologicalReserves({energy:a.energy,stress:a.stress,segments:[{activity:a.activity,minutes:1}],phase}).segments[0];
   if(b.energy===p.energy.min&&b.stress===p.stress.min)r.projection.matched++;
   else{r.projection.different++;if(r.projection.examples.length<12)r.projection.examples.push({minute:next.minute,activity:a.activity,phase,expected:{energy:p.energy.min,stress:p.stress.min},observed:r.final});}
  }
  budget.observe(next);prev=structuredClone(next);
 },report(){const time=budget.report();return structuredClone({schemaVersion:1,initialMinute:start,throughMinute:prev.minute,observedMinutes:prev.minute-start,actors,occupationCounts:Object.fromEntries(ids.map(id=>[id,time.actors[id].counts])),method:'consecutive canonical activity audit; existing occupation classification; both-boundary protected rest; exact residual phase comparison for stable explicit activities only',limitations:'Not actual sleep or causal attribution; WAIT excluded from explicit reducer comparison; endpoint changes may include other effects; no inferred continuous rest, work or movement.'});}};
}
