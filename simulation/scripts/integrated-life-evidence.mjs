/** Verification-only integration of exclusive activity minutes and exact goal-dispatch visits.
 * A reached planner, an unknown wait, and a completed personal activity are distinct. */
import {createActivityBudget} from './activity-budget.mjs';
const visitKinds=['RESERVED_BY_WORKSHOP','MISSING_ACTOR','PENDING_INTENT','CONTACT_COMMITMENT','PLANNER_REACHED'];
export function createIntegratedLifeEvidence(initial){
 const ids=Object.keys(initial.actors).sort();if(!ids.length)throw Error('NO_INTEGRATED_ACTORS');
 const budget=createActivityBudget(structuredClone(initial),ids),visits=Object.fromEntries(ids.map(id=>[id,Object.fromEntries(visitKinds.map(k=>[k,0]))]));
 const decisions={},workshop={},optional={};let prev=structuredClone(initial),dispatcherMinutes=0;
 const add=(dest,source)=>{for(const [k,v] of Object.entries(source??{})){if(!Number.isSafeInteger(v)||v<0)throw Error('INVALID_DIAGNOSTIC_COUNT');dest[k]=(dest[k]??0)+v;}};
 return {observe(next){if(next.minute!==prev.minute+1||next.version<prev.version||JSON.stringify(Object.keys(next.actors).sort())!==JSON.stringify(ids))throw Error('INTEGRATED_SNAPSHOT_ORDER');budget.observe(structuredClone(next));prev=structuredClone(next);},
  drain(d){const n=d.requestedMinutes;if(!Number.isSafeInteger(n)||n<0)throw Error('INVALID_DISPATCH_MINUTES');const staged=structuredClone(visits);
   for(const [key,v] of Object.entries(d.goalPilotVisits??{})){const [id,kind,...rest]=key.split(':');if(rest.length||!Object.hasOwn(staged,id)||!visitKinds.includes(kind)||!Number.isSafeInteger(v)||v<0)throw Error('INVALID_GOAL_VISIT');staged[id][kind]+=v;}
   for(const id of ids)if(Object.values(staged[id]).reduce((a,b)=>a+b,0)!==dispatcherMinutes+n)throw Error('GOAL_VISIT_COVERAGE');
   const a={...decisions},b={...workshop},c={...optional};add(a,d.goalPilotDecisions);add(b,d.workshopPilotDecisions);add(c,d.optionalTaskSelections);
   for(const id of ids)Object.assign(visits[id],staged[id]);Object.assign(decisions,a);Object.assign(workshop,b);Object.assign(optional,c);dispatcherMinutes+=n;
  },
  boundary(){return structuredClone(prev);},report(){const r=budget.report();if(dispatcherMinutes!==r.minutes)throw Error('INTEGRATED_COVERAGE');return structuredClone({schemaVersion:1,initialMinute:r.startMinute,throughMinute:r.endMinute,observedMinutes:r.minutes,dispatcherMinutes,actors:Object.fromEntries(ids.map(id=>[id,{occupation:r.actors[id].counts,goalVisits:visits[id]}])),goalChecks:decisions,workshopStatuses:workshop,optionalSelections:optional,limitations:'Exclusive minute-boundary occupation proxies; WAIT_UNKNOWN is not leisure. Goal visits are exact host prechecks, not all possible goals or completed actions; goal checks may include several per visit. The two measurements occur at different phases and cannot establish causality.'});}};
}
