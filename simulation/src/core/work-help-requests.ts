/** ACAS-5b: opt-in, evidence-backed, voluntary V3 work-help invitations.
 * A positive answer means willingness, NOT reserved time or credited work.
 * No V3 job minutes or historical contracts are mutated here.
 */
import {canonical,clone} from './canonical.js';
import {activeWorkOrderV3} from './work-orders-v3.js';
import {inspectWorkCalendarCapacity} from './work-capacity-audit.js';
import {hasCalendarConflict} from './social.js';
import {travelMinutes} from './travel-routing.js';
import type {AgentRuntime,Change,DomainEvent,WorldState} from './types.js';
import {WorldError} from './types.js';

export const WORK_HELP_EVENTS=new Set(['WorkHelpRequestsEnabledV1','WorkHelpRequestedV1',
  'WorkHelpRespondedV1','WorkHelpExpiredV1','WorkHelpLapsedV1']);
export type WorkHelpRequestV1={
  contractVersion:1;id:string;orderId:string;ownerId:string;helperId:string;
  locationId:string;startsAt:number;endsAt:number;expiresAt:number;requestedAt:number;
  evidence:{model:'ACAS5B_LOW_SLACK_V1';remainingMinutes:number;optimisticAvailableMinutes:number;slackMinutes:number};
  status:'PENDING'|'WILLING'|'DECLINED'|'EXPIRED'|'LAPSED';respondedAt?:number;
  responseReason?:'AVAILABLE'|'CALENDAR'|'RELATIONSHIP'|'ENERGY'|'TRAVEL'|'WINDOW';
};
export type WorkHelpRequestsV1State={contractVersion:1;enabledByEventId:string;
  byOrder:Record<string,WorkHelpRequestV1>};
export type WorkHelpProposalV1={taskId:number;at:number;request:WorkHelpRequestV1};
export type WorkHelpResponseV1={taskId:number;at:number;requestId:string;helperId:string;
  response:'WILLING'|'DECLINED';reason:NonNullable<WorkHelpRequestV1['responseReason']>};
export type WorkHelpExpirationV1={taskId:number;at:number;requestId:string};
const eq=(a:unknown,b:unknown)=>canonical(a)===canonical(b);
function valid(v:unknown,msg:string):asserts v{if(!v)throw new WorldError('INVALID_WORK_HELP',msg);}
const safe=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const npc=(s:WorldState,id:string)=>s.people[id]?.kind==='NPC'&&id!==s.protagonistId;
const overlaps=(a:number,b:number,c:number,d:number)=>a<d&&c<b;
function overlappingAccepted(s:WorldState,id:string,start:number,end:number,exceptId?:string):boolean {
  return Object.values(s.workHelpRequests?.byOrder??{}).some(r=>r.id!==exceptId&&r.status==='WILLING'&&
    (r.ownerId===id||r.helperId===id)&&overlaps(start,end,r.startsAt,r.endsAt));
}
const safeTrip=(s:WorldState,from:string,to:string)=>{try{return travelMinutes(s,from,to);}catch{return Number.POSITIVE_INFINITY;}};
/** A travelling NPC is located at the *destination* only after arrival. */
export function earliestReachableAt(s:WorldState,agent:AgentRuntime,to:string,at:number):number {
  const readyAt=agent.transit?Math.max(at,agent.transit.arriveAt):at;
  const from=agent.transit?.toId??agent.locationId;
  return readyAt+safeTrip(s,from,to)+15;
}
export function prepareWorkHelpRequestsEnable(s:WorldState):Change {
  valid(s.scheduler.enabled&&!!s.workProfilesV3&&!s.workHelpRequests,
    'Work help requires the V3 scheduler and a separate opt-in');
  return {type:'WorkHelpRequestsEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,model:'ACAS5B_LOW_SLACK_V1',scope:'NPC_ONLY',
      semantics:'WILLING_IS_NOT_EXECUTION_OR_RESERVATION'}};
}
/** One request per live V3 job. Calendar capacity is only an optimistic bound;
 * ask at <=90 minutes of slack, never claim the work is already impossible.
 */
export function planWorkHelpRequest(s:WorldState,agent:AgentRuntime,at:number,taskId:number):WorkHelpProposalV1|null {
  if(!s.workHelpRequests||!s.workProfilesV3||!npc(s,agent.personId)||!safe(at)||!safe(taskId)||
     at<s.simMinute)return null;
  const o=activeWorkOrderV3(s,agent.personId);
  if(!o||o.status!=='OPEN'||o.runStartedAt!==null||s.workHelpRequests.byOrder[o.id]||
     at+60>o.expiresAt)return null;
  const remaining=o.requiredWorkMinutes-o.completedMinutes;
  if(remaining<=0)return null;
  const capacity=inspectWorkCalendarCapacity({id:o.id,personId:o.personId,openedAt:at,
    expiresAt:o.expiresAt,requiredWorkMinutes:remaining},Object.values(s.obligations));
  const slack=capacity.optimisticAvailableMinutes-remaining;
  if(slack>90)return null;
  const evidence:WorkHelpRequestV1['evidence']={model:'ACAS5B_LOW_SLACK_V1',
    remainingMinutes:remaining,optimisticAvailableMinutes:capacity.optimisticAvailableMinutes,slackMinutes:slack};
  const owner=o.personId;
  const rels=s.relationships.filter(r=>r.fromId===owner&&npc(s,r.toId)&&
    r.familiarity>=15&&r.sympathy>=0&&r.trust>=0)
    .sort((a,b)=>(b.familiarity+b.sympathy+b.trust)-(a.familiarity+a.sympathy+a.trust)||
      a.toId.localeCompare(b.toId,'en'));
  for(const r of rels){
    const helper=r.toId,other=s.scheduler.agents[helper];
    if(!other||Object.values(s.workHelpRequests.byOrder).some(x=>x.helperId===helper&&
      (x.status==='PENDING'&&at<x.expiresAt||x.status==='WILLING'&&at<x.endsAt)))continue;
    for(const delta of [60,90,120,150,180,210,240,300,360,420]){
      const start=at+delta,end=start+30;
      if(!safe(end)||end>o.expiresAt||earliestReachableAt(s,other,o.workplaceId,at)>start||
        hasCalendarConflict(s,owner,start,end)||hasCalendarConflict(s,helper,start,end)||
        overlappingAccepted(s,owner,start,end)||overlappingAccepted(s,helper,start,end))continue;
      const expiresAt=Math.min(at+90,start-1);
      if(expiresAt<=at)continue;
      return {taskId,at,request:{contractVersion:1,id:`work-help:${o.id}`,orderId:o.id,
        ownerId:owner,helperId:helper,locationId:o.workplaceId,
        startsAt:start,endsAt:end,expiresAt,requestedAt:at,evidence,status:'PENDING'}};
    }
  }
  return null;
}
export function planWorkHelpResponse(s:WorldState,agent:AgentRuntime,at:number,taskId:number,requestId?:string):WorkHelpResponseV1|null {
  if(!s.workHelpRequests||!npc(s,agent.personId)||!safe(at)||at<s.simMinute)return null;
  const r=Object.values(s.workHelpRequests.byOrder).filter(x=>x.status==='PENDING'&&
    x.helperId===agent.personId&&at<x.expiresAt&&(!requestId||x.id===requestId)).sort((a,b)=>a.requestedAt-b.requestedAt||a.id.localeCompare(b.id,'en'))[0];
  if(!r)return null;
  const owner=s.relationships.find(x=>x.fromId===agent.personId&&x.toId===r.ownerId);
  const o=activeWorkOrderV3(s,r.ownerId);
  let reason:WorkHelpResponseV1['reason']='AVAILABLE';
  if(!o||o.id!==r.orderId||at>=r.startsAt)reason='WINDOW';
  else if(hasCalendarConflict(s,agent.personId,r.startsAt,r.endsAt)||
    hasCalendarConflict(s,r.ownerId,r.startsAt,r.endsAt)||
    overlappingAccepted(s,agent.personId,r.startsAt,r.endsAt,r.id)||
    overlappingAccepted(s,r.ownerId,r.startsAt,r.endsAt,r.id))reason='CALENDAR';
  else if(!owner||owner.sympathy<0||owner.trust<0||owner.familiarity<10)reason='RELATIONSHIP';
  else if(agent.needs.energy<45||agent.needs.stress>70)reason='ENERGY';
  else if(earliestReachableAt(s,agent,r.locationId,at)>r.startsAt)reason='TRAVEL';
  return {taskId,at,requestId:r.id,helperId:agent.personId,
    response:reason==='AVAILABLE'?'WILLING':'DECLINED',reason};
}
export function planWorkHelpExpirations(s:WorldState,at:number,taskId:number):WorkHelpExpirationV1[] {
  if(!s.workHelpRequests)return [];
  return Object.values(s.workHelpRequests.byOrder).filter(r=>r.status==='PENDING'&&at>=r.expiresAt)
    .sort((a,b)=>a.id.localeCompare(b.id,'en')).map(r=>({taskId,at,requestId:r.id}));
}
export function planWorkHelpLapses(s:WorldState,at:number,taskId:number):WorkHelpExpirationV1[] {
  if(!s.workHelpRequests)return [];
  return Object.values(s.workHelpRequests.byOrder).filter(r=>r.status==='WILLING'&&at>=r.endsAt)
    .sort((a,b)=>a.id.localeCompare(b.id,'en')).map(r=>({taskId,at,requestId:r.id}));
}
export function workHelpChanges(s:WorldState,at:number,proposal:WorkHelpProposalV1|null,
  response:WorkHelpResponseV1|null,expirations:WorkHelpExpirationV1[],
  lapses:WorkHelpExpirationV1[]):Change[]{
  const sourceSchedulerStepEventId=`${s.worldId}:${s.version+1}`;
  const out:Change[]=[];
  if(proposal)out.push({type:'WorkHelpRequestedV1',actorId:proposal.request.ownerId,
    affectedIds:[proposal.request.ownerId,proposal.request.helperId],visibility:'PRIVATE',
    payload:{contractVersion:1,...clone(proposal),sourceSchedulerStepEventId}});
  if(response){const r=Object.values(s.workHelpRequests!.byOrder).find(x=>x.id===response.requestId)!;
    out.push({type:'WorkHelpRespondedV1',actorId:response.helperId,
      affectedIds:[r.ownerId,r.helperId],visibility:'PRIVATE',
      payload:{contractVersion:1,...clone(response),sourceSchedulerStepEventId}});}
  for(const x of expirations){const r=Object.values(s.workHelpRequests!.byOrder).find(y=>y.id===x.requestId)!;
    out.push({type:'WorkHelpExpiredV1',actorId:null,affectedIds:[r.ownerId,r.helperId],
      visibility:'INTERNAL',payload:{contractVersion:1,...clone(x),sourceSchedulerStepEventId}});}
  for(const x of lapses){const r=Object.values(s.workHelpRequests!.byOrder).find(y=>y.id===x.requestId)!;
    out.push({type:'WorkHelpLapsedV1',actorId:null,affectedIds:[r.ownerId,r.helperId],
      visibility:'INTERNAL',payload:{contractVersion:1,...clone(x),sourceSchedulerStepEventId}});}
  return out;
}
export function validateWorkHelpEvent(s:WorldState,e:DomainEvent):void {
  valid(e.authorizationRef===null,'No player/delegated action may forge NPC work consent');
  if(e.type==='WorkHelpRequestsEnabledV1'){
    const expected=prepareWorkHelpRequestsEnable(s);
    valid(e.actorId===null&&e.visibility==='INTERNAL'&&e.causationId==='work-help-requests-enable-v1'&&
      eq(e.affectedIds,expected.affectedIds)&&eq(e.payload,expected.payload),'Invalid work-help opt-in');return;
  }
  valid(!!s.workHelpRequests&&e.causationId.startsWith('scheduler-task-'),
    'Work-help changes require a scheduler-owned source');
  const proof=s.scheduler.pendingWorkHelpProof?.[0];
  valid(!!proof&&proof.type===e.type&&eq(proof.payload,e.payload)&&
    proof.payload.sourceSchedulerStepEventId===s.scheduler.lastWorkHelpStepEventId&&
    e.causationId===`scheduler-task-${proof.payload.taskId}`&&
    e.simMinute===proof.payload.at&&e.visibility===proof.visibility&&
    e.actorId===proof.actorId&&eq(e.affectedIds,proof.affectedIds),
    'Work-help transition must match an atomic scheduler decision');
}
export function applyWorkHelpEvent(s:WorldState,e:DomainEvent):void {
  if(e.type==='WorkHelpRequestsEnabledV1'){
    s.workHelpRequests={contractVersion:1,enabledByEventId:e.eventId,byOrder:{}};return;
  }
  const p=e.payload;
  if(e.type==='WorkHelpRequestedV1'){
    const r=p.request as WorkHelpRequestV1;
    s.workHelpRequests!.byOrder[r.orderId]=clone(r);
  }else {
    const r=Object.values(s.workHelpRequests!.byOrder).find(x=>x.id===p.requestId)!;
    if(e.type==='WorkHelpRespondedV1'){
      r.status=p.response as WorkHelpRequestV1['status'];r.respondedAt=Number(p.at);
      r.responseReason=p.reason as WorkHelpRequestV1['responseReason'];
    }else r.status=e.type==='WorkHelpLapsedV1'?'LAPSED':'EXPIRED';
  }
  s.scheduler.pendingWorkHelpProof!.shift();
  if(s.scheduler.pendingWorkHelpProof?.length===0){
    delete s.scheduler.pendingWorkHelpProof;delete s.scheduler.lastWorkHelpStepEventId;
  }
}
export function validateWorkHelpState(s:WorldState):void {
  const w=s.workHelpRequests;if(!w)return;
  valid(w.contractVersion===1&&!!s.workProfilesV3&&
    w.enabledByEventId.startsWith(`${s.worldId}:`),'Invalid work-help opt-in state');
  for(const [id,r] of Object.entries(w.byOrder)){
    valid(id===r.orderId&&r.id===`work-help:${id}`&&r.contractVersion===1&&
      npc(s,r.ownerId)&&npc(s,r.helperId)&&r.ownerId!==r.helperId&&
      s.people[r.ownerId].workId===r.locationId&&
      safe(r.requestedAt)&&safe(r.startsAt)&&safe(r.endsAt)&&safe(r.expiresAt)&&
      r.requestedAt<r.expiresAt&&r.expiresAt<r.startsAt&&r.startsAt<r.endsAt&&
      r.evidence?.model==='ACAS5B_LOW_SLACK_V1'&&safe(r.evidence.remainingMinutes)&&
      safe(r.evidence.optimisticAvailableMinutes)&&Number.isSafeInteger(r.evidence.slackMinutes)&&
      ['PENDING','WILLING','DECLINED','EXPIRED','LAPSED'].includes(r.status)&&
      (['WILLING','DECLINED','LAPSED'].includes(r.status)?
        safe(r.respondedAt!)&&r.responseReason!==undefined:
        r.respondedAt===undefined&&r.responseReason===undefined),
      'Invalid work-help request state');
  }
}
