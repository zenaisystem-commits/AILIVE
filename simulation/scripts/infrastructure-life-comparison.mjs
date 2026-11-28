/** Offline comparison of completed research reports. No NPC access or world writes.
 * Exclusive occupation deltas balance to zero; task windows and goal checks are
 * separate observations, not an allocation of the same saved minutes. */
import {CATEGORIES} from './activity-budget.mjs';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const require=(ok,code)=>{if(!ok)throw Error(code);};
const keys=o=>Object.keys(o??{}).sort();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const difference=(a,b)=>Object.fromEntries(keys(a).map(k=>[k,b[k]-a[k]]));
const visits=['CONTACT_COMMITMENT','MISSING_ACTOR','PENDING_INTENT','PLANNER_REACHED','RESERVED_BY_WORKSHOP'];
function countMap(o,expected,total){require(same(keys(o),[...expected].sort())&&Object.values(o).every(valid)&&sum(Object.values(o))===total,'INVALID_MINUTE_COVERAGE');return o;}
function extract(r){
 const n=r.elapsedMinutes,l=r.integratedLife,w=r.welfareEvidence,t=r.transportEvidence;
 require(r.status==='PASS_INVARIANTS'&&valid(n)&&n>0&&r.requestedMinutes===n&&valid(r.initialMinute),'INCOMPLETE_RUN');
 require(l?.schemaVersion===1&&l.initialMinute===r.initialMinute&&l.throughMinute===r.initialMinute+n&&l.observedMinutes===n&&l.dispatcherMinutes===n&&w?.initialMinute===r.initialMinute&&w.throughMinute===r.initialMinute+n&&w.observedMinutes===n,'INCOMPLETE_EVIDENCE');
 require(r.verifiedCheckpoints?.at(-1)?.elapsedMinutes===n&&r.verifiedCheckpoints.at(-1).coldReopen===true,'MISSING_FINAL_REOPEN');
 const ids=keys(l.actors);require(ids.length>0&&same(ids,keys(w.perActor)),'ROSTER_MISMATCH');
 const occupation=Object.fromEntries(CATEGORIES.map(k=>[k,0])), actorVisits=Object.fromEntries(visits.map(k=>[k,0]));
 const welfare=Object.fromEntries(keys(w.actorMinutes).map(k=>[k,0]));require(Object.hasOwn(welfare,'anyCritical')&&Object.hasOwn(welfare,'lowHygiene'),'MISSING_WELFARE_METRIC');
 const actors={};
 for(const id of ids){const a=l.actors[id],ex=w.perActor[id];countMap(a.occupation,CATEGORIES,n);countMap(a.goalVisits,visits,n);
  require(same(keys(ex),keys(welfare))&&Object.values(ex).every(v=>valid(v)&&v<=n),'INVALID_WELFARE');
  for(const k of CATEGORIES)occupation[k]+=a.occupation[k];for(const k of visits)actorVisits[k]+=a.goalVisits[k];for(const k of keys(welfare))welfare[k]+=ex[k];
  actors[id]={occupation:{...a.occupation},goalVisits:{...a.goalVisits},welfare:{...ex}};
 }
 require(keys(welfare).every(k=>welfare[k]===w.actorMinutes[k]),'WELFARE_TOTAL_MISMATCH');
 const checks=l.goalChecks??{},workshop=l.workshopStatuses??{};require([...Object.values(checks),...Object.values(workshop)].every(valid),'INVALID_CHECK_COUNT');
 const count=suffix=>sum(Object.entries(checks).filter(([k])=>k.endsWith(suffix)).map(([,v])=>v));
 require(t?.schemaVersion===1&&Array.isArray(t.completed),'MISSING_TRANSPORT_EVIDENCE');
 const windows=[...t.completed,...(t.active?[t.active]:[])].map(x=>{
  const end=x.observedUntil??r.initialMinute+n;
  require(ids.includes(x.actorId)&&valid(x.intervals)&&valid(x.observedFrom)&&x.observedFrom>=r.initialMinute&&end<=r.initialMinute+n&&end-x.observedFrom===x.intervals,'INVALID_TRANSPORT_WINDOW');
  require(Object.values(x.signals??{}).every(v=>valid(v)&&v<=x.intervals),'INVALID_TRANSPORT_SIGNAL');
  const outcome=x.outcome??'OPEN';require(['DELIVERED','RELEASED','OPEN','UNRESOLVED_TRANSITION'].includes(outcome),'INVALID_TRANSPORT_OUTCOME');
  require(outcome!=='DELIVERED'||(valid(x.deliveredQuantity)&&x.deliveredQuantity>0&&typeof x.receiptId==='string'),'MISSING_DELIVERY_RECEIPT');
  return {actorId:x.actorId,food:x.food,start:x.observedFrom,end,intervals:x.intervals,outcome,pickedAt:x.pickedAt??null,delivered:outcome==='DELIVERED'?x.deliveredQuantity:0,careSignal:x.signals?.care??null};
 });
 for(let i=1;i<windows.length;i++)require(windows[i].start>=windows[i-1].end,'OVERLAPPING_TRANSPORT_WINDOWS');
 return {seed:r.seed,mode:r.researchMode,minutes:n,start:r.initialMinute,ids,thresholds:w.thresholds,occupation,actorVisits,welfare,actors,checks:{connectNoOpportunity:count(':CONNECT:NO_LEISURE_OPPORTUNITY'),connectCarePriority:count(':CONNECT:CARE_HAS_PRIORITY'),studyNoOpportunity:count(':STUDY:NO_STUDY_OPPORTUNITY'),studyRegistered:count(':STUDY:REGISTERED'),workshopNoInterestedWorker:workshop.NO_INTERESTED_WORKER??0},transport:{windows,observedTaskMinutes:sum(windows.map(x=>x.intervals)),deliveredUnits:sum(windows.map(x=>x.delivered)),completedDeliveries:windows.filter(x=>x.outcome==='DELIVERED').length,released:windows.filter(x=>x.outcome==='RELEASED').length,open:windows.filter(x=>x.outcome==='OPEN').length}};
}
export function compareInfrastructureLife(control,pilot){
 const a=extract(control),b=extract(pilot);
 require(a.mode==='SOCIAL'&&b.mode==='INFRASTRUCTURE'&&a.seed===b.seed&&a.start===b.start&&a.minutes===b.minutes&&same(a.ids,b.ids)&&same(a.thresholds,b.thresholds)&&same(keys(a.welfare),keys(b.welfare)),'UNMATCHED_RESEARCH_RUNS');
 const occupationDelta=difference(a.occupation,b.occupation);require(sum(Object.values(occupationDelta))===0,'UNBALANCED_TIME_DELTA');
 const actors=Object.fromEntries(a.ids.map(id=>[id,{occupationDelta:difference(a.actors[id].occupation,b.actors[id].occupation),goalVisitDelta:difference(a.actors[id].goalVisits,b.actors[id].goalVisits),welfareDelta:difference(a.actors[id].welfare,b.actors[id].welfare)}]));
 return {schemaVersion:1,seed:a.seed,control:a,pilot:b,occupationDelta,goalVisitDelta:difference(a.actorVisits,b.actorVisits),welfareDelta:difference(a.welfare,b.welfare),checkDelta:difference(a.checks,b.checks),actors,transportDelta:{taskMinutes:b.transport.observedTaskMinutes-a.transport.observedTaskMinutes,deliveredUnits:b.transport.deliveredUnits-a.transport.deliveredUnits,completedDeliveries:b.transport.completedDeliveries-a.transport.completedDeliveries},limitations:'Archived matched-seed comparisons, not new runs. Exclusive activity proxy deltas balance; task windows overlap occupation and include unfinished tasks. Goal checks are not unique minutes across goals. WAIT_UNKNOWN is not leisure. Differences cannot identify where individual saved minutes causally went.'};
}
