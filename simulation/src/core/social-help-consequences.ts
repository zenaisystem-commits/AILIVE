/** A2-02j: opt-in factual outcomes. Refusal is a recorded answer; a missed
 * appointment is NOT evidence of malicious intent, dishonesty or blame.
 * All projections are event-derived; no trust or sympathy is mutated here.
 */
import {canonical} from './canonical.js';
import {isSleepingTime} from './daily-life.js';
import {addMemory,memoryFromEvent} from './memory.js';
import {WorldError} from './types.js';
import type {Change,DomainEvent,EngineTask,WorldState} from './types.js';
export const HELP_CONSEQUENCE_EVENTS=new Set(['SocialHelpConsequencesEnabledV1','SocialHelpMissedV1']);
const same=(a:unknown,b:unknown)=>canonical(a)===canonical(b);
function requireEvidence(v:unknown,m:string):asserts v {if(!v)throw new WorldError('INVALID_HELP_CONSEQUENCE',m);}
export type HelpFailureReason='REQUESTER_UNAVAILABLE'|'HELPER_WORK_OR_SLEEP'|'HELPER_ABSENT_UNEXPLAINED'|'BOTH_PRESENT_NO_VERIFIED_HELP';
export type HelpMissedEvidence={contractVersion:1;requestId:string;scheduleEventId:string;at:number;senderId:string;helperId:string;locationId:string;reason:HelpFailureReason;requesterPresent:boolean;helperPresent:boolean};
export type HelpConsequence={requestId:string;kind:'DECLINED'|'MISSED';sourceEventId:string;recordedAt:number;senderId:string;helperId:string;reason:'EXPLICIT_REFUSAL'|HelpFailureReason;requesterPresent:boolean};
export function prepareHelpConsequencesEnable(s:WorldState):Change {
  requireEvidence(!s.socialHelpConsequences&&!!s.socialHelpFulfillment?.experienceMemoryEnabledByEventId&&
    !!s.contactHelpPolicy&&!!s.scheduler.enabled&&!!s.intelligence,
    'Consequences require E2, contact policy, scheduler, intelligence and unused host opt-in');
  return {type:'SocialHelpConsequencesEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,scope:'FUTURE_NPC_RESPONSES_AND_HELP_APPOINTMENTS',trustMutation:false}};
}
const present=(s:WorldState,id:string,loc:string,at:number)=>{
  const a=s.scheduler.agents[id];
  return !!a&&a.locationId===loc&&!a.transit&&!a.duty&&!['WORK','SLEEP','TRAVEL'].includes(a.activity)&&
    !(s.intelligence?.config.identities.some(p=>p.personId===id)&&isSleepingTime(s,id,at));
};
/** Evaluated at EXACTLY the end-of-window review task, not from an earlier guess. */
export function expectedMissedHelp(s:WorldState,t:EngineTask):HelpMissedEvidence|null {
  if(!s.socialHelpConsequences||t.kind!=='HELP_REVIEW'||!t.requestId)return null;
  const r=s.social.helpRequests[t.requestId];
  if(!r||r.status!=='ACCEPTED'||!r.scheduledEventId||r.fulfilledEventId||r.endsAt!==t.at||
    s.people[r.senderId]?.kind!=='NPC'||s.people[r.recipientId]?.kind!=='NPC'||
    s.socialHelpConsequences.outcomes[r.id])return null;
  const a=s.scheduler.agents[r.recipientId];
  const requesterPresent=present(s,r.senderId,r.locationId,t.at),helperPresent=present(s,r.recipientId,r.locationId,t.at);
  const unavailable=!!a&&(!!a.duty||['WORK','SLEEP'].includes(a.activity)||
    (s.intelligence?.config.identities.some(p=>p.personId===r.recipientId)&&isSleepingTime(s,r.recipientId,t.at)));
  const reason:HelpFailureReason=!requesterPresent?'REQUESTER_UNAVAILABLE':unavailable?'HELPER_WORK_OR_SLEEP':
    !helperPresent?'HELPER_ABSENT_UNEXPLAINED':'BOTH_PRESENT_NO_VERIFIED_HELP';
  return {contractVersion:1,requestId:r.id,scheduleEventId:r.scheduledEventId,at:t.at,
    senderId:r.senderId,helperId:r.recipientId,locationId:r.locationId,reason,requesterPresent,helperPresent};
}
export function missedHelpChange(s:WorldState,evidence:HelpMissedEvidence):Change {
  return {type:'SocialHelpMissedV1',actorId:null,affectedIds:[evidence.senderId,evidence.helperId],
    visibility:'PRIVATE',payload:{...evidence,sourceSchedulerStepEventId:`${s.worldId}:${s.version+1}`}};
}
/** The refusal itself is an event-backed fact; no secondary synthetic NPC action. */
export function applyDirectRefusal(s:WorldState,e:DomainEvent):void {
  if(!s.socialHelpConsequences||e.type!=='HelpResponded'||e.payload.response!=='DECLINED')return;
  const req=s.social.helpRequests[String(e.payload.requestId)];
  if(!req||s.people[req.senderId]?.kind!=='NPC'||s.people[req.recipientId]?.kind!=='NPC')return;
  const outcome:HelpConsequence={requestId:req.id,kind:'DECLINED',sourceEventId:e.eventId,recordedAt:s.simMinute,
    senderId:req.senderId,helperId:req.recipientId,reason:'EXPLICIT_REFUSAL',requesterPresent:false};
  s.socialHelpConsequences.outcomes[req.id]=outcome;
  if(s.intelligence){const m=memoryFromEvent(s,e,req.senderId,`${s.people[req.recipientId].name} hat meine Bitte um Hilfe abgelehnt.`,
    [req.senderId,req.recipientId],'experienced',65,0,'episodic','social-help:DECLINED');addMemory(s,m);}
}
export function validateHelpConsequenceEvent(s:WorldState,e:DomainEvent):void {
  requireEvidence(e.authorizationRef===null,'No delegated agency for help outcomes');
  if(e.type==='SocialHelpConsequencesEnabledV1'){
    const planned=prepareHelpConsequencesEnable(s);
    requireEvidence(e.actorId===null&&e.visibility===planned.visibility&&same(e.affectedIds,planned.affectedIds)&&same(e.payload,planned.payload),
      'Consequences require exact host opt-in');return;
  }
  const pending=s.scheduler.pendingHelpMissedEvidence;
  requireEvidence(!!pending&&s.scheduler.lastHelpReviewStepEventId===`${s.worldId}:${s.version}`&&
    e.causationId===`scheduler-task-${s.scheduler.lastHelpReviewTaskId}`&&
    e.actorId===null&&e.visibility==='PRIVATE'&&e.simMinute===pending.at&&
    same(e.affectedIds,[pending.senderId,pending.helperId])&&
    same(e.payload,{...pending,sourceSchedulerStepEventId:`${s.worldId}:${s.version}`}),
    'A missed help must immediately follow its own scheduler review');
  const r=s.social.helpRequests[pending.requestId];
  requireEvidence(r?.status==='ACCEPTED'&&!r.fulfilledEventId&&r.endsAt===s.simMinute,
    'Help was not an unfulfilled accepted appointment');
}
export function applyHelpConsequenceEvent(s:WorldState,e:DomainEvent):void {
  if(e.type==='SocialHelpConsequencesEnabledV1'){
    s.socialHelpConsequences={contractVersion:1,enabledByEventId:e.eventId,outcomes:{}};return;
  }
  const p=e.payload as unknown as HelpMissedEvidence;
  const outcome:HelpConsequence={requestId:p.requestId,kind:'MISSED',sourceEventId:e.eventId,
    recordedAt:s.simMinute,senderId:p.senderId,helperId:p.helperId,reason:p.reason,requesterPresent:p.requesterPresent};
  s.socialHelpConsequences!.outcomes[p.requestId]=outcome;
  s.social.helpRequests[p.requestId].status='UNFULFILLED';
  // Only the requester who was actually available receives a direct episode;
  // neither helper intention nor blame is inferred from absence.
  if(p.requesterPresent&&s.intelligence){
    const m=memoryFromEvent(s,e,p.senderId,`Die zugesagte Hilfe von ${s.people[p.helperId].name} fand zum vereinbarten Termin nicht statt.`,
      [p.senderId,p.helperId],'experienced',65,0,'episodic','social-help:UNFULFILLED');
    addMemory(s,m);
  }
  delete s.scheduler.pendingHelpMissedEvidence;
  delete s.scheduler.lastHelpReviewStepEventId;
  delete s.scheduler.lastHelpReviewTaskId;
}
export function validateHelpConsequenceState(s:WorldState):void {
  const c=s.socialHelpConsequences;if(!c)return;
  requireEvidence(c.contractVersion===1&&c.enabledByEventId.startsWith(`${s.worldId}:`)&&
    !!s.socialHelpFulfillment?.experienceMemoryEnabledByEventId&&!!s.contactHelpPolicy&&!!s.intelligence,
    'Invalid consequence configuration');
  for(const [id,o] of Object.entries(c.outcomes)){
    const r=s.social.helpRequests[id];
    requireEvidence(!!r&&o.requestId===id&&o.senderId===r.senderId&&o.helperId===r.recipientId&&
      o.sourceEventId.startsWith(`${s.worldId}:`)&&Number.isSafeInteger(o.recordedAt)&&o.recordedAt<=s.simMinute&&
      (o.kind==='DECLINED'&&r.status==='DECLINED'&&o.reason==='EXPLICIT_REFUSAL'||
       o.kind==='MISSED'&&r.status==='UNFULFILLED'&&o.reason!=='EXPLICIT_REFUSAL'),
      'Consequence must match the source request');
  }
}
/** A refusal is a choice, not moral wrongdoing. Small temporary preference only.
 * Unexplained helper absence receives an even smaller hesitation if requester was present;
 * conflict/sleep/unknown requester absence never has a contact penalty.
 */
export function helpConsequencePreference(s:WorldState,ownerId:string,otherId:string,at:number):{points:number;sourceEventId:string|null} {
  if(!s.socialHelpConsequences)return {points:0,sourceEventId:null};
  let best:{points:number;sourceEventId:string|null;at:number}={points:0,sourceEventId:null,at:-1};
  for(const o of Object.values(s.socialHelpConsequences.outcomes)){
    if(o.senderId!==ownerId||o.helperId!==otherId||at<o.recordedAt||at-o.recordedAt>=3*1440)continue;
    const ageDays=Math.floor((at-o.recordedAt)/1440);
    const points=o.kind==='DECLINED'?-(3-ageDays):
      o.reason==='HELPER_ABSENT_UNEXPLAINED'&&o.requesterPresent?-Math.max(0,2-ageDays):0;
    if(points&&o.recordedAt>best.at)best={points,sourceEventId:o.sourceEventId,at:o.recordedAt};
  }
  return {points:best.points,sourceEventId:best.sourceEventId};
}
