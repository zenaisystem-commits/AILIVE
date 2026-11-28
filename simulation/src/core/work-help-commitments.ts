/** ACAS-5c: versioned, opt-in, atomic two-party work-help reservations.
 * Commitment is *not* evidence of attendance, shared execution or V3 work credit.
 * Existing ACAS-5b willingness events remain untouched.
 */
import {canonical,clone} from './canonical.js';
import {activeWorkOrderV3} from './work-orders-v3.js';
import {earliestReachableAt} from './work-help-requests.js';
import {hasCalendarConflict} from './social.js';
import type {AgentRuntime,Change,DomainEvent,WorldState} from './types.js';
import {WorldError} from './types.js';

export const WORK_HELP_COMMITMENT_EVENTS=new Set([
  'WorkHelpCommitmentsEnabledV1','WorkHelpCommitmentConfirmedV1',
  'WorkHelpCommitmentRejectedV1','WorkHelpCommitmentCancelledV1','WorkHelpCommitmentUnworkedV1'
]);
export type WorkCommitmentStatus='CONFIRMED'|'REJECTED'|'CANCELLED'|'UNWORKED';
export type WorkCommitmentReason='AVAILABLE'|'STALE_ORDER'|'CALENDAR'|'TRAVEL'|'ENERGY'|'WINDOW';
export type WorkHelpCommitment={contractVersion:1;requestId:string;orderId:string;
  ownerId:string;helperId:string;locationId:string;startsAt:number;endsAt:number;
  decidedAt:number;status:WorkCommitmentStatus;reason:WorkCommitmentReason;
  closedAt?:number;closeReason?:'ORDER_CLOSED'|'WINDOW_ENDED'|'CALENDAR_CONFLICT'};
export type WorkHelpCommitmentsState={contractVersion:1;enabledByEventId:string;
  byRequest:Record<string,WorkHelpCommitment>};
export type WorkCommitmentDecision={taskId:number;at:number;requestId:string;
  result:'CONFIRMED'|'REJECTED';reason:WorkCommitmentReason;reservation:WorkHelpCommitment};
export type WorkCommitmentClosure={taskId:number;at:number;requestId:string;
  result:'CANCELLED'|'UNWORKED';reason:NonNullable<WorkHelpCommitment['closeReason']>};
const minute=(n:unknown):n is number=>Number.isSafeInteger(n)&&Number(n)>=0;
function valid(ok:unknown,msg:string):asserts ok {if(!ok)throw new WorldError('INVALID_WORK_COMMITMENT',msg);}
const same=(a:unknown,b:unknown)=>canonical(a)===canonical(b);
const overlaps=(a:number,b:number,c:number,d:number)=>a<d&&c<b;

export function prepareWorkHelpCommitmentsEnable(s:WorldState):Change {
  valid(!!s.workHelpRequests&&!!s.workProfilesV3&&s.scheduler.enabled&&!s.workHelpCommitments,
    'Work commitments require the existing 5b voluntary help feature');
  return {type:'WorkHelpCommitmentsEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,model:'ACAS5C_ATOMIC_TWO_PARTY_RESERVATION_V1',
      semantics:'CONFIRMED_IS_NOT_EXECUTION_OR_WORK_CREDIT'}};
}

/** Commit is decided by the OWNER one scheduler tick after helper willingness.
 * Calendars and both routes are checked again against the current world state.
 */
export function planWorkCommitment(s:WorldState,agent:AgentRuntime,at:number,taskId:number,requestId?:string):WorkCommitmentDecision|null {
  if(!s.workHelpCommitments||!requestId||!minute(at)||!minute(taskId))return null;
  const r=Object.values(s.workHelpRequests?.byOrder??{}).find(x=>x.id===requestId);
  if(!r||r.status!=='WILLING'||r.ownerId!==agent.personId||s.workHelpCommitments.byRequest[r.id])return null;
  const order=activeWorkOrderV3(s,r.ownerId);
  let reason:WorkCommitmentReason='AVAILABLE';
  if(!order||order.id!==r.orderId||order.status!=='OPEN')reason='STALE_ORDER';
  else if(at>=r.startsAt||at>=r.endsAt||r.endsAt>order.expiresAt)reason='WINDOW';
  else if(hasCalendarConflict(s,r.ownerId,r.startsAt,r.endsAt)||
          hasCalendarConflict(s,r.helperId,r.startsAt,r.endsAt))reason='CALENDAR';
  else if(agent.needs.energy<30||s.scheduler.agents[r.helperId]?.needs.energy<35)reason='ENERGY';
  else if(earliestReachableAt(s,agent,r.locationId,at)>r.startsAt||
          !s.scheduler.agents[r.helperId]||
          earliestReachableAt(s,s.scheduler.agents[r.helperId],r.locationId,at)>r.startsAt)reason='TRAVEL';
  const result=reason==='AVAILABLE'?'CONFIRMED':'REJECTED';
  const reservation:WorkHelpCommitment={contractVersion:1,requestId:r.id,orderId:r.orderId,
    ownerId:r.ownerId,helperId:r.helperId,locationId:r.locationId,
    startsAt:r.startsAt,endsAt:r.endsAt,decidedAt:at,status:result,reason};
  return {taskId,at,requestId:r.id,result,reason,reservation};
}

/** Explicitly release the booking. If time passes with no ACAS-5d session,
 * record UNWORKED rather than presenting agreement as completed cooperation.
 */
export function planWorkCommitmentClosures(s:WorldState,at:number,taskId:number):WorkCommitmentClosure[] {
  if(!s.workHelpCommitments)return [];
  return Object.values(s.workHelpCommitments.byRequest).filter(x=>x.status==='CONFIRMED').sort((a,b)=>a.requestId.localeCompare(b.requestId,'en')).flatMap(r=>{
    const order=activeWorkOrderV3(s,r.ownerId);
    const reason=at>=r.endsAt?'WINDOW_ENDED':(!order||order.id!==r.orderId||order.status!=='OPEN')?'ORDER_CLOSED':
      (hasCalendarConflict(s,r.ownerId,r.startsAt,r.endsAt,r.requestId)||
       hasCalendarConflict(s,r.helperId,r.startsAt,r.endsAt,r.requestId))?'CALENDAR_CONFLICT':null;
    return reason?[{taskId,at,requestId:r.requestId,result:reason==='WINDOW_ENDED'?'UNWORKED' as const:'CANCELLED' as const,reason}]:[];
  });
}

export function workCommitmentChanges(s:WorldState,decision:WorkCommitmentDecision|null,
  closures:WorkCommitmentClosure[]):Change[]{
  const sourceSchedulerStepEventId=`${s.worldId}:${s.version+1}`;
  const changes:Change[]=[];
  if(decision){
    changes.push({type:decision.result==='CONFIRMED'?'WorkHelpCommitmentConfirmedV1':'WorkHelpCommitmentRejectedV1',
      actorId:decision.reservation.ownerId,affectedIds:[decision.reservation.ownerId,decision.reservation.helperId],
      visibility:'PRIVATE',payload:{contractVersion:1,taskId:decision.taskId,at:decision.at,
        requestId:decision.requestId,reservation:clone(decision.reservation),sourceSchedulerStepEventId}});
  }
  for(const closure of closures){const r=s.workHelpCommitments!.byRequest[closure.requestId];
    changes.push({type:closure.result==='CANCELLED'?'WorkHelpCommitmentCancelledV1':'WorkHelpCommitmentUnworkedV1',
      actorId:null,affectedIds:[r.ownerId,r.helperId],visibility:'INTERNAL',
      payload:{contractVersion:1,...clone(closure),sourceSchedulerStepEventId}});
  }
  return changes;
}

/** All NPC booking and release events must share the exact scheduler proof.
 * A separate host enable action never grants player or delegated authorization.
 */
export function validateWorkCommitmentEvent(s:WorldState,e:DomainEvent):void {
  valid(e.authorizationRef===null,'Only trusted scheduler or host may write commitments');
  if(e.type==='WorkHelpCommitmentsEnabledV1'){
    const expected=prepareWorkHelpCommitmentsEnable(s);
    valid(e.actorId===null&&e.visibility==='INTERNAL'&&e.causationId==='work-help-commitments-enable-v1'&&
      same(e.affectedIds,expected.affectedIds)&&same(e.payload,expected.payload),'Invalid commitment opt-in');return;
  }
  valid(!!s.workHelpCommitments&&e.causationId.startsWith('scheduler-task-'),
    'Work commitments require enabled host-controlled scheduler');
  const p=s.scheduler.pendingWorkHelpProof?.[0];
  valid(!!p&&p.type===e.type&&same(p.payload,e.payload)&&
    p.payload.sourceSchedulerStepEventId===s.scheduler.lastWorkHelpStepEventId&&
    e.causationId===`scheduler-task-${p.payload.taskId}`&&e.simMinute===p.payload.at&&
    e.visibility===p.visibility&&e.actorId===p.actorId&&same(e.affectedIds,p.affectedIds),
    'Work commitment requires an atomic scheduler proof');
  if(e.type==='WorkHelpCommitmentConfirmedV1'||e.type==='WorkHelpCommitmentRejectedV1'){
    const r=e.payload.reservation as WorkHelpCommitment;
    valid(!s.workHelpCommitments.byRequest[r.requestId]&&
      s.workHelpRequests?.byOrder[r.orderId]?.status==='WILLING','Reservation needs unique prior consent');
  }else{
    valid(s.workHelpCommitments.byRequest[String(e.payload.requestId)]?.status==='CONFIRMED',
      'Only confirmed reservations may be released');
  }
}
export function applyWorkCommitmentEvent(s:WorldState,e:DomainEvent):void {
  if(e.type==='WorkHelpCommitmentsEnabledV1'){
    s.workHelpCommitments={contractVersion:1,enabledByEventId:e.eventId,byRequest:{}};return;
  }
  if(e.type==='WorkHelpCommitmentConfirmedV1'||e.type==='WorkHelpCommitmentRejectedV1'){
    const r=e.payload.reservation as WorkHelpCommitment;
    s.workHelpCommitments!.byRequest[r.requestId]=clone(r);
  }else{
    const r=s.workHelpCommitments!.byRequest[String(e.payload.requestId)];
    r.status=e.type==='WorkHelpCommitmentUnworkedV1'?'UNWORKED':'CANCELLED';
    r.closedAt=Number(e.payload.at);
    r.closeReason=e.payload.reason as WorkHelpCommitment['closeReason'];
  }
  s.scheduler.pendingWorkHelpProof!.shift();
  if(!s.scheduler.pendingWorkHelpProof?.length){
    delete s.scheduler.pendingWorkHelpProof;delete s.scheduler.lastWorkHelpStepEventId;
  }
}
export function validateWorkCommitmentState(s:WorldState):void {
  const w=s.workHelpCommitments;if(!w)return;
  valid(w.contractVersion===1&&!!s.workHelpRequests&&!!s.workProfilesV3&&
    w.enabledByEventId.startsWith(`${s.worldId}:`),'Invalid booking feature state');
  const active:WorkHelpCommitment[]=[];
  for(const [id,r] of Object.entries(w.byRequest)){
    const help=s.workHelpRequests.byOrder[r.orderId];
    valid(id===r.requestId&&r.contractVersion===1&&r.requestId===help?.id&&
      help.ownerId===r.ownerId&&help.helperId===r.helperId&&help.locationId===r.locationId&&
      help.startsAt===r.startsAt&&help.endsAt===r.endsAt&&
      minute(r.decidedAt)&&r.decidedAt>=help.respondedAt!&&
      (r.status==='REJECTED'||r.decidedAt<r.startsAt)&&
      ['CONFIRMED','REJECTED','CANCELLED','UNWORKED'].includes(r.status)&&
      ['AVAILABLE','STALE_ORDER','CALENDAR','TRAVEL','ENERGY','WINDOW'].includes(r.reason)&&
      (r.status==='REJECTED'?r.reason!=='AVAILABLE':r.reason==='AVAILABLE')&&
      (r.status==='UNWORKED'?r.closeReason==='WINDOW_ENDED':
        r.status==='CANCELLED'?r.closeReason!=='WINDOW_ENDED':true)&&
      (['CANCELLED','UNWORKED'].includes(r.status)?minute(r.closedAt)&&
        ['ORDER_CLOSED','WINDOW_ENDED','CALENDAR_CONFLICT'].includes(r.closeReason??''):r.closedAt===undefined&&r.closeReason===undefined),
      'Invalid work-help reservation state');
    if(r.status==='CONFIRMED')active.push(r);
  }
  for(let i=0;i<active.length;i++)for(let j=0;j<i;j++){
    const a=active[i],b=active[j];
    valid(!overlaps(a.startsAt,a.endsAt,b.startsAt,b.endsAt)||
      ![a.ownerId,a.helperId].some(x=>x===b.ownerId||x===b.helperId),
      'Overlapping active bookings for one participant');
  }
}
