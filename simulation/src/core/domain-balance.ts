/**
 * Host-operator diagnostics only: a pure observer, never a domain reducer.
 * Findings are hypotheses about system health, not subjective NPC judgments.
 * No scheduler task, memory, event, or private interpretation is modified.
 */
import {validateDomainState} from './domain-v2.js';
import type {DomainStateV2,DomainTask} from './domain-v2.js';
import {lifetimeMode,contactBudgetUsed,meetingBudgetUsed} from './domain-retention.js';

type Severity='WARNING'|'CRITICAL';
export type BalanceStatus='HEALTHY'|'WATCH'|'CRITICAL';
export type BalanceCode=
  'DOMAIN_INVARIANT_FAILED'|'QUEUE_ORDER_VIOLATION'|'QUEUE_PRESSURE'|
  'VISIT_TIMER_MULTIPLICATION'|'CONTACT_TIMER_MULTIPLICATION'|
  'CONTACT_HISTORY_NEAR_LIMIT'|'CONTACT_HISTORY_EXHAUSTED'|
  'MEETING_HISTORY_NEAR_LIMIT'|'MEETING_HISTORY_EXHAUSTED'|
  'MEETING_ORPHAN_TIMER'|'MEETING_CHECK_TIMER_MISMATCH'|
  'MEETING_COMPLETION_WITHOUT_CONTACT'|'MEETING_EVIDENCE_SOURCE_MISSING'|
  'CONTACTS_STALLED_AT_CAPACITY'|'MEETINGS_STALLED_AT_CAPACITY'|'QUEUE_GROWTH'|
  'CONTACT_CAPACITY_FORECAST'|'MEETING_CAPACITY_FORECAST'|
  'CONTACT_ACTIVE_NEAR_LIMIT'|'CONTACT_ACTIVE_EXHAUSTED'|
  'MEETING_ACTIVE_NEAR_LIMIT'|'MEETING_ACTIVE_EXHAUSTED'|'HISTORY_STATE_GROWTH';
export interface BalanceFinding {
  code:BalanceCode;severity:Severity;area:'integrity'|'scheduler'|'contacts'|'meetings'|'trend';
  observed:number;threshold:number;
  /** Aggregate-only diagnostic; never a named NPC or a private inferred emotion. */
  detail:string;
}
export interface BalanceMetrics {
  population:number; queuedTasks:number; queuePerNpcMax:number;
  activeTransits:number; visitTimers:number; maxVisitTimersPerNpc:number;
  contactSeekTimers:number; maxContactSeekTimersPerNpc:number;
  contactRecords:number; contactCapacity:number; completedContacts:number; activeContacts:number;
  meetingRecords:number; meetingCapacity:number; completedMeetings:number; activeMeetings:number;
  /** Only present in opt-in lifetime policy 4; no physical archive/pruning yet. */
  capacityMode?:'ACTIVE_ONLY';
}
export interface BalanceReport {
  schemaVersion:1; worldId:string; worldVersion:number; simMinute:number;
  status:BalanceStatus; metrics:BalanceMetrics; findings:BalanceFinding[];
  /** This is a heuristic diagnostics report, not proof of behavioral realism. */
  deepValidationPerformed:boolean;
}
const terminal=(status:string)=>!['INVITED','ACCEPTED','PROPOSED'].includes(status);
const taskOrder=(a:DomainTask,b:DomainTask)=>a.at-b.at||a.priority-b.priority||a.id-b.id;
const severityRank=(s:Severity)=>s==='CRITICAL'?0:1;
const sortFindings=(a:BalanceFinding,b:BalanceFinding)=>severityRank(a.severity)-severityRank(b.severity)||
  a.area.localeCompare(b.area)||a.code.localeCompare(b.code);
function statusFor(findings:BalanceFinding[]):BalanceStatus {
  return findings.some(f=>f.severity==='CRITICAL')?'CRITICAL':findings.length?'WATCH':'HEALTHY';
}
function capacityWarning(findings:BalanceFinding[],area:'contacts'|'meetings',count:number,limit:number):void {
  if(!limit)return;
  const exhausted=count>=limit;
  if(!exhausted && count/limit<0.8)return;
  findings.push({
    code:area==='contacts'?(exhausted?'CONTACT_HISTORY_EXHAUSTED':'CONTACT_HISTORY_NEAR_LIMIT'):
      (exhausted?'MEETING_HISTORY_EXHAUSTED':'MEETING_HISTORY_NEAR_LIMIT'),
    severity:exhausted?'CRITICAL':'WARNING',area,observed:count,threshold:limit,
    detail:exhausted?'A bounded journal retains terminal records; new activity can stop. No record is deleted automatically.':
      'Persistent records are nearing their configured limit; schedule a retention/migration review.'
  });
}
/** One immutable aggregate report from a previously verified world projection. */
export function analyzeDomainBalance(state:DomainStateV2,{deepValidation=false}:{deepValidation?:boolean}={}):BalanceReport {
  if(state?.domainContractVersion!==2)throw new TypeError('Expected domain contract V2');
  const population=Object.keys(state.people).length;
  const contacts=state.socialContacts;
  const meetingState=contacts?.schemaVersion===7?contacts:undefined;
  const records=Object.values(contacts?.records??{});
  const meetings=Object.values(meetingState?.meetings??{});
  const queue=state.queue??[];
  const rolling=lifetimeMode(state);
  const findings:BalanceFinding[]=[];
  const add=(code:BalanceCode,severity:Severity,area:BalanceFinding['area'],observed:number,threshold:number,detail:string)=>
    findings.push({code,severity,area,observed,threshold,detail});
  const visits=new Map<string,number>(),seeks=new Map<string,number>();
  const checks=new Map<string,number>();
  let visitTimers=0,seekTimers=0,orphanTimers=0;
  for(const task of queue){
    if(task.kind==='VISIT_PLAN'){
      visitTimers++;visits.set(task.personId,(visits.get(task.personId)??0)+1);
    }
    if(task.kind==='CONTACT_SEEK'){
      seekTimers++;seeks.set(task.personId,(seeks.get(task.personId)??0)+1);
    }
    if(task.kind==='MEETING_CHECK'||task.kind==='MEETING_WAKE'||task.kind==='MEETING_EXPIRE'){
      if(!meetingState?.meetings[task.meetingId])orphanTimers++;
      if(task.kind==='MEETING_CHECK')checks.set(task.meetingId,(checks.get(task.meetingId)??0)+1);
    }
  }
  const maxVisits=[...visits.values()].reduce((max,n)=>Math.max(max,n),0);
  const maxSeeks=[...seeks.values()].reduce((max,n)=>Math.max(max,n),0);
  const pressureLimit=population*50+100;
  if(queue.length>pressureLimit)add('QUEUE_PRESSURE','WARNING','scheduler',queue.length,pressureLimit,
    'Queue size is high relative to population; inspect recurring tasks and update cadence.');
  if(state.socialVisits?.config.ruleVersion===10&&maxVisits>1)add('VISIT_TIMER_MULTIPLICATION','CRITICAL','scheduler',maxVisits,1,
    'V10 visit scheduling should retain at most one future visit plan per NPC.');
  if(maxSeeks>2)add('CONTACT_TIMER_MULTIPLICATION','WARNING','scheduler',maxSeeks,2,
    'Multiple periodic contact searches for one NPC may amplify scheduler work.');
  const ordered=queue.every((t,i)=>i===0||taskOrder(queue[i-1],t)<=0);
  if(!ordered)add('QUEUE_ORDER_VIOLATION','CRITICAL','integrity',1,0,
    'Scheduler tasks are not ordered by simulation time, priority, and task ID.');
  if(rolling){
    const warnActive=(area:'contacts'|'meetings',count:number,limit:number)=>{
      if(!limit||count/limit<0.8)return;
      const full=count>=limit;
      add(area==='contacts'?(full?'CONTACT_ACTIVE_EXHAUSTED':'CONTACT_ACTIVE_NEAR_LIMIT'):
        (full?'MEETING_ACTIVE_EXHAUSTED':'MEETING_ACTIVE_NEAR_LIMIT'),
        'WARNING',area,count,limit,'Concurrent activity is nearing its safety quota; closed records do not occupy slots.');
    };
    warnActive('contacts',contactBudgetUsed(state),contacts?.config.maxRecords??0);
    warnActive('meetings',meetingBudgetUsed(state),meetingState?.config.meetingPolicy.maxRecords??0);
    // Lifetime policy fixes artificial starvation but intentionally does NOT prune
    // canonical state. An operator must still budget long-run storage and replay.
    const threshold=Math.max(100,(contacts?.config.maxRecords??0)*8);
    if(records.length+meetings.length>threshold)add('HISTORY_STATE_GROWTH','WARNING','integrity',
      records.length+meetings.length,threshold,
      'Terminal history still lives in canonical state. Export is read-only; real compaction requires a separate versioned migration.');
  }else{
    capacityWarning(findings,'contacts',records.length,contacts?.config.maxRecords??0);
    capacityWarning(findings,'meetings',meetings.length,meetingState?.config.meetingPolicy.maxRecords??0);
  }
  if(orphanTimers)add('MEETING_ORPHAN_TIMER','CRITICAL','integrity',orphanTimers,0,
    'Meeting scheduler tasks reference missing records.');
  let mismatches=0,invalidCompletions=0,missingEvidence=0;
  if(meetingState){
    for(const meeting of meetings){
      const expected=meeting.status==='ACCEPTED'&&meetingState.config.meetingPolicy.schemaVersion>=2?1:0;
      if((checks.get(meeting.id)??0)!==expected)mismatches++;
      if(meeting.status==='COMPLETED'){
        const contact=meeting.completedContactId&&meetingState.records[meeting.completedContactId];
        if(!contact||contact.status!=='COMPLETED'||contact.contextId!==meeting.venueContextId||
           ![contact.initiatorId,contact.recipientId].includes(meeting.initiatorId)||
           ![contact.initiatorId,contact.recipientId].includes(meeting.recipientId))invalidCompletions++;
      }
    }
    for(const owner of Object.values(meetingState.relationshipEvidence))for(const experience of Object.values(owner)){
      if(!meetingState.meetings[experience.sourceId]&&!meetingState.records[experience.sourceId])missingEvidence++;
    }
  }
  if(mismatches)add('MEETING_CHECK_TIMER_MISMATCH','CRITICAL','integrity',mismatches,0,
    'Accepted meetings have missing or duplicate outcome tasks.');
  if(invalidCompletions)add('MEETING_COMPLETION_WITHOUT_CONTACT','CRITICAL','integrity',invalidCompletions,0,
    'A completed meeting has no matching completed contact at its venue.');
  if(missingEvidence)add('MEETING_EVIDENCE_SOURCE_MISSING','CRITICAL','integrity',missingEvidence,0,
    'Directed experience refers to a record no longer retained in the current projection.');
  if(deepValidation){
    try{validateDomainState(state)}catch{
      add('DOMAIN_INVARIANT_FAILED','CRITICAL','integrity',1,0,
        'The authoritative domain invariant validator rejected this projection.');
    }
  }
  const perNpc=new Map<string,number>();
  for(const t of queue)perNpc.set(t.personId,(perNpc.get(t.personId)??0)+1);
  const metrics:BalanceMetrics={
    population,queuedTasks:queue.length,queuePerNpcMax:[...perNpc.values()].reduce((max,n)=>Math.max(max,n),0),
    activeTransits:Object.values(state.scheduler.agents).filter(a=>a.transit!==null).length,
    visitTimers,maxVisitTimersPerNpc:maxVisits,contactSeekTimers:seekTimers,maxContactSeekTimersPerNpc:maxSeeks,
    contactRecords:records.length,contactCapacity:contacts?.config.maxRecords??0,
    completedContacts:records.filter(r=>r.status==='COMPLETED').length,
    activeContacts:records.filter(r=>!terminal(r.status)).length,
    meetingRecords:meetings.length,meetingCapacity:meetingState?.config.meetingPolicy.maxRecords??0,
    completedMeetings:meetings.filter(m=>m.status==='COMPLETED').length,
    activeMeetings:meetings.filter(m=>!terminal(m.status)).length,
    ...(rolling?{capacityMode:'ACTIVE_ONLY' as const}:{}),
  };
  findings.sort(sortFindings);
  return {schemaVersion:1,worldId:state.worldId,worldVersion:state.version,simMinute:state.simMinute,
    status:statusFor(findings),metrics,findings,deepValidationPerformed:deepValidation};
}
/** Compare already collected checkpoints; no hidden state or rate tuning. */
export function analyzeBalanceTrend(samples:readonly BalanceReport[]):BalanceFinding[] {
  if(samples.length<2)return [];
  const ordered=[...samples].sort((a,b)=>a.simMinute-b.simMinute||a.worldVersion-b.worldVersion);
  if(new Set(ordered.map(s=>s.worldId)).size!==1)throw new TypeError('Cannot compare different worlds');
  const first=ordered[0],last=ordered[ordered.length-1];
  if(first.simMinute===last.simMinute)return [];
  const findings:BalanceFinding[]=[];
  if(last.simMinute-first.simMinute>=4320 &&
     first.metrics.capacityMode!=='ACTIVE_ONLY'&&last.metrics.capacityMode!=='ACTIVE_ONLY'&&
     first.metrics.contactCapacity>0&&first.metrics.contactRecords>=first.metrics.contactCapacity&&
     last.metrics.contactCapacity===first.metrics.contactCapacity&&
     last.metrics.contactRecords>=last.metrics.contactCapacity&&
     first.metrics.completedContacts===last.metrics.completedContacts){
    findings.push({code:'CONTACTS_STALLED_AT_CAPACITY',severity:'CRITICAL',area:'trend',
      observed:last.simMinute-first.simMinute,threshold:4320,
      detail:'Contact completions did not increase across at least three simulation days at full ledger capacity.'});
  }
  if(last.simMinute-first.simMinute>=4320&&
     first.metrics.capacityMode!=='ACTIVE_ONLY'&&last.metrics.capacityMode!=='ACTIVE_ONLY'&&
     first.metrics.meetingCapacity>0&&
     first.metrics.meetingRecords>=first.metrics.meetingCapacity&&
     first.metrics.meetingCapacity===last.metrics.meetingCapacity&&
     last.metrics.meetingRecords>=last.metrics.meetingCapacity&&
     first.metrics.completedMeetings===last.metrics.completedMeetings){
    findings.push({code:'MEETINGS_STALLED_AT_CAPACITY',severity:'CRITICAL',area:'trend',
      observed:last.simMinute-first.simMinute,threshold:4320,
      detail:'Meeting completions did not increase across at least three simulation days at full ledger capacity.'});
  }
  // Coarse linear projection, not a behavioral target or a guarantee.
  // Require at least three elapsed simulation days to avoid minute-scale noise.
  if(last.simMinute-first.simMinute>=4320){
    const elapsedDays=(last.simMinute-first.simMinute)/1440;
    const forecast=(area:'contacts'|'meetings',firstCount:number,lastCount:number,capacity:number)=>{
      const growth=lastCount-firstCount;
      if(capacity<=0||lastCount>=capacity||growth<=0)return;
      const daysToCapacity=(capacity-lastCount)/(growth/elapsedDays);
      if(daysToCapacity>30)return;
      findings.push({code:area==='contacts'?'CONTACT_CAPACITY_FORECAST':'MEETING_CAPACITY_FORECAST',
        severity:'WARNING',area:'trend',observed:Math.round(daysToCapacity*10)/10,threshold:30,
        detail:'If the observed linear growth persists, retained records could fill the configured ledger within 30 simulation days. This is a projection, not a certainty.'});
    };
    if(first.metrics.capacityMode!=='ACTIVE_ONLY'&&last.metrics.capacityMode!=='ACTIVE_ONLY'&&
       first.metrics.contactCapacity===last.metrics.contactCapacity)
      forecast('contacts',first.metrics.contactRecords,last.metrics.contactRecords,last.metrics.contactCapacity);
    if(first.metrics.capacityMode!=='ACTIVE_ONLY'&&last.metrics.capacityMode!=='ACTIVE_ONLY'&&
       first.metrics.meetingCapacity===last.metrics.meetingCapacity)
      forecast('meetings',first.metrics.meetingRecords,last.metrics.meetingRecords,last.metrics.meetingCapacity);
  }
  if(ordered.length>=3&&last.metrics.queuedTasks>Math.max(100,first.metrics.queuedTasks*2)&&
     ordered.every((s,i)=>i===0||s.metrics.queuedTasks>=ordered[i-1].metrics.queuedTasks)){
    findings.push({code:'QUEUE_GROWTH',severity:'WARNING',area:'trend',
      observed:last.metrics.queuedTasks,threshold:Math.max(100,first.metrics.queuedTasks*2),
      detail:'Scheduler queue has grown monotonically and more than doubled across checkpoints.'});
  }
  return findings.sort(sortFindings);
}
