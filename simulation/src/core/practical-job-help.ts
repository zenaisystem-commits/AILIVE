/** j.1c.3 – bounded, voluntary NPC cooperation on an actual operational job.
 * A helper's own DECIDE step starts the session. Completion (not mere presence)
 * is needed before any progress is credited to the existing GoalsJobs ledger.
 * No invented requests, conversations, skill, friendship or trust changes.
 */
import {canonical} from './canonical.js';
import {hasCalendarConflict} from './social.js';
import {isSleepingTime} from './daily-life.js';
import {WorldError} from './types.js';
import type {AgentRuntime,Change,DomainEvent,EngineTask,WorldState} from './types.js';
import type {GoalPerson} from './goals.js';

export const PRACTICAL_HELP_EVENTS=new Set(['PracticalJobHelpEnabledV1','PracticalJobHelpStartedV1','PracticalJobHelpResolvedV1']);
export const PRACTICAL_HELP_MINUTES=5;
export const PRACTICAL_HELP_CREDIT=4;
export const PRACTICAL_HELP_ENERGY_COST=2;
export type PracticalHelpOffer={contractVersion:1;model:'CoLocatedJobHelpV1';stepTaskId:number;finishTaskId:number;
  ownerId:string;helperId:string;goalId:string;jobId:string;locationId:string;jobStartedAt:number;
  startedAt:number;endsAt:number};
export type PracticalHelpSession=PracticalHelpOffer&{status:'ACTIVE'|'COMPLETED'|'INTERRUPTED';
  sourceStepEventId:string;startedEventId:string;resolvedEventId?:string;creditedMinutes?:number};
export type PracticalFinishProof={contractVersion:1;finishTaskId:number;at:number;goalId:string;
  helperId:string;ownerId:string;completed:boolean;reason:'COLOCATED_AND_WORKING'|'INTERRUPTED';
  startedEventId:string};
const same=(a:unknown,b:unknown)=>canonical(a)===canonical(b);
function valid(x:unknown,message:string):asserts x {if(!x)throw new WorldError('INVALID_PRACTICAL_HELP',message);}
const minute=(x:number)=>Number.isSafeInteger(x)&&x>=0;
const order=(a:EngineTask,b:EngineTask)=>a.at-b.at||a.priority-b.priority||a.id-b.id;
const sleeping=(s:WorldState,id:string,at:number)=>!!s.intelligence?.config.identities.some(x=>x.personId===id)&&isSleepingTime(s,id,at);

export function preparePracticalHelpEnable(s:WorldState):Change {
  valid(!!s.scheduler.enabled&&!!s.goalsJobs&&!s.practicalJobHelp,'Practical collaboration requires the existing operational jobs and a new opt-in');
  return {type:'PracticalJobHelpEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{
    contractVersion:1,model:'CoLocatedJobHelpV1',durationMinutes:PRACTICAL_HELP_MINUTES,
    creditMinutes:PRACTICAL_HELP_CREDIT,helperEnergyCost:PRACTICAL_HELP_ENERGY_COST,
    scope:'NEW_COLOCATED_VOLUNTARY_NPC_DECISIONS_ONLY'}};
}
/** Read only: only co-located NPCs with a social tie, sufficient energy and a
 * genuinely running goal can volunteer. No automatic teleport or implicit consent. */
export function planPracticalHelp(s:WorldState,agent:AgentRuntime,at:number,stepTaskId:number):Omit<PracticalHelpOffer,'finishTaskId'>|null {
  if(!s.practicalJobHelp||!s.goalsJobs||!minute(at)||!minute(stepTaskId)||
    s.people[agent.personId]?.kind!=='NPC'||agent.transit||agent.duty||
    ['WORK','SLEEP','TRAVEL'].includes(agent.activity)||agent.needs.energy<35||agent.needs.stress>=85||
    sleeping(s,agent.personId,at)||sleeping(s,agent.personId,at+PRACTICAL_HELP_MINUTES-1)||
    hasCalendarConflict(s,agent.personId,at,at+PRACTICAL_HELP_MINUTES)||
    Object.values(s.practicalJobHelp.sessions).some(x=>x.status==='ACTIVE'&&
      [x.ownerId,x.helperId].includes(agent.personId))||
    s.goalsJobs.byNpc[agent.personId as GoalPerson]?.active)return null;
  const candidates=Object.values(s.goalsJobs.byNpc).map(x=>x.active).filter(g=>!!g&&g.personId!==agent.personId&&
    g.job.status==='RUNNING'&&g.job.startedAt!==null&&g.job.startedAt<=at&&
    g.job.finishAt!==null&&g.job.finishAt>=at+PRACTICAL_HELP_MINUTES+2&&
    g.locationId===agent.locationId&&g.expiresAt>=at+PRACTICAL_HELP_MINUTES&&
    s.queue.some(t=>t.kind==='JOB_FINISH'&&t.jobId===g.job.id&&t.at===g.job.finishAt)&&
    !Object.values(s.practicalJobHelp!.sessions).some(x=>x.goalId===g.id)&&
    s.relationships.some(r=>r.fromId===agent.personId&&r.toId===g.personId&&r.familiarity>=10&&r.sympathy>=0&&r.trust>=0)&&
    !!s.scheduler.agents[g.personId]&&!s.scheduler.agents[g.personId].transit&&
    !s.scheduler.agents[g.personId].duty&&s.scheduler.agents[g.personId].locationId===g.locationId&&
    s.scheduler.agents[g.personId].activity==='WORK'&&
    !sleeping(s,g.personId,at)&&!sleeping(s,g.personId,at+PRACTICAL_HELP_MINUTES-1)&&
    !hasCalendarConflict(s,g.personId,at,at+PRACTICAL_HELP_MINUTES,g.job.id))
    .sort((a,b)=>a!.id.localeCompare(b!.id,'en'));
  const g=candidates[0];if(!g||g.job.startedAt===null)return null;
  return {contractVersion:1,model:'CoLocatedJobHelpV1',stepTaskId,ownerId:g.personId,
    helperId:agent.personId,goalId:g.id,jobId:g.job.id,locationId:g.locationId,
    jobStartedAt:g.job.startedAt,startedAt:at,endsAt:at+PRACTICAL_HELP_MINUTES};
}
export function activePracticalHelp(s:WorldState,id:string,at:number):PracticalHelpSession|null {
  return Object.values(s.practicalJobHelp?.sessions??{}).find(x=>x.status==='ACTIVE'&&
    at>=x.startedAt&&at<x.endsAt&&(x.helperId===id||x.ownerId===id))??null;
}
export function startPracticalHelpChange(s:WorldState,offer:PracticalHelpOffer):Change {
  return {type:'PracticalJobHelpStartedV1',actorId:offer.helperId,affectedIds:[offer.helperId,offer.ownerId],
    visibility:'PRIVATE',payload:{contractVersion:1,offer,sourceSchedulerStepEventId:`${s.worldId}:${s.version+1}`}};
}
export function expectedPracticalFinish(s:WorldState,task:EngineTask):PracticalFinishProof|null {
  if(task.kind!=='JOB_HELP_FINISH'||!task.jobId)return null;
  const x=s.practicalJobHelp?.sessions[task.jobId];
  if(!x||x.status!=='ACTIVE'||x.finishTaskId!==task.id||x.endsAt!==task.at||task.personId!==x.helperId)return null;
  const a=s.scheduler.agents[x.helperId],b=s.scheduler.agents[x.ownerId];
  const g=s.goalsJobs?.byNpc[x.ownerId as GoalPerson]?.active;
  const completed=!!a&&!!b&&!!g&&g.id===x.goalId&&g.job.id===x.jobId&&g.job.status==='RUNNING'&&
    g.job.startedAt===x.jobStartedAt&&g.job.finishAt!==null&&g.job.finishAt>task.at+1&&
    !a.duty&&!b.duty&&!a.transit&&!b.transit&&a.locationId===x.locationId&&b.locationId===x.locationId&&
    a.activity==='PROJECT'&&b.activity==='WORK'&&
    !sleeping(s,x.helperId,task.at-1)&&!sleeping(s,x.ownerId,task.at-1)&&
    !hasCalendarConflict(s,x.helperId,x.startedAt,x.endsAt)&&
    !hasCalendarConflict(s,x.ownerId,x.startedAt,x.endsAt,g.job.id);
  return {contractVersion:1,finishTaskId:task.id,at:task.at,goalId:x.goalId,helperId:x.helperId,
    ownerId:x.ownerId,completed,reason:completed?'COLOCATED_AND_WORKING':'INTERRUPTED',startedEventId:x.startedEventId};
}
export function resolvePracticalHelpChange(s:WorldState,proof:PracticalFinishProof):Change {
  const x=Object.values(s.practicalJobHelp!.sessions).find(y=>y.goalId===proof.goalId)!;
  const goal=s.goalsJobs!.byNpc[x.ownerId as GoalPerson].active;
  const timer=s.queue.find(t=>t.kind==='JOB_FINISH'&&t.jobId===x.jobId);
  // No completion is inferred from a meeting; the owner must still be running
  // exactly the same job, with a live future finish task.
  const credit=proof.completed&&goal&&timer&&goal.job.finishAt===timer.at
    ?Math.max(0,Math.min(PRACTICAL_HELP_CREDIT,timer.at-proof.at-1,20-goal.job.completedMinutes-(proof.at-goal.job.startedAt!))):0;
  const helper=s.scheduler.agents[x.helperId];
  const cost=credit>0?Math.min(PRACTICAL_HELP_ENERGY_COST,helper.needs.energy):0;
  return {type:'PracticalJobHelpResolvedV1',actorId:x.helperId,affectedIds:[x.helperId,x.ownerId],
    visibility:'PRIVATE',payload:{contractVersion:1,proof,sourceSchedulerStepEventId:`${s.worldId}:${s.version}`,
      creditedMinutes:credit,oldFinishAt:goal?.job.finishAt??null,newFinishAt:credit>0?goal!.job.finishAt!-credit:goal?.job.finishAt??null,
      helperEnergyBefore:helper.needs.energy,helperEnergyAfter:helper.needs.energy-cost}};
}
export function validatePracticalHelpEvent(s:WorldState,e:DomainEvent):void {
  valid(e.authorizationRef===null,'Practical assistance events are never player-delegated');
  if(e.type==='PracticalJobHelpEnabledV1'){
    const expected=preparePracticalHelpEnable(s);
    valid(e.causationId==='practical-job-help-enable-v1'&&e.actorId===null&&e.visibility==='INTERNAL'&&
      same(e.payload,expected.payload)&&same(e.affectedIds,[]),'Invalid host enable');return;
  }
  if(e.type==='PracticalJobHelpStartedV1'){
    const offer=(e.payload as {offer:PracticalHelpOffer}).offer,pending=s.scheduler.pendingPracticalHelpStart;
    valid(!!pending&&same(pending,offer)&&s.scheduler.lastPracticalHelpStepEventId===`${s.worldId}:${s.version}`&&
      e.causationId===`scheduler-task-${offer.stepTaskId}`&&e.simMinute===offer.startedAt&&
      e.payload.sourceSchedulerStepEventId===`${s.worldId}:${s.version}`&&
      e.actorId===offer.helperId&&e.visibility==='PRIVATE'&&same(e.affectedIds,[offer.helperId,offer.ownerId])&&
      !s.practicalJobHelp?.sessions[offer.jobId]&&
      s.queue.some(t=>t.kind==='JOB_HELP_FINISH'&&t.id===offer.finishTaskId&&t.personId===offer.helperId&&t.jobId===offer.jobId&&t.at===offer.endsAt),
      'Practical help must start in the volunteer NPC scheduler bundle');return;
  }
  const proof=s.scheduler.pendingPracticalHelpFinish,p=(e.payload as {proof:PracticalFinishProof}).proof;
  const proposed=proof?resolvePracticalHelpChange(s,proof):null;
  valid(!!proposed&&!!proof&&same(p,proof)&&s.scheduler.lastPracticalHelpStepEventId===`${s.worldId}:${s.version}`&&
    e.causationId===`scheduler-task-${proof.finishTaskId}`&&e.actorId===proposed.actorId&&e.visibility==='PRIVATE'&&
    same(e.affectedIds,proposed.affectedIds)&&same(e.payload,proposed.payload),
    'Only a verified task finish may change operational job progress or helper energy');
}
export function applyPracticalHelpEvent(s:WorldState,e:DomainEvent):void {
  if(e.type==='PracticalJobHelpEnabledV1'){
    s.practicalJobHelp={contractVersion:1,enabledByEventId:e.eventId,sessions:{}};return;
  }
  if(e.type==='PracticalJobHelpStartedV1'){
    const offer=e.payload.offer as PracticalHelpOffer;
    s.practicalJobHelp!.sessions[offer.jobId]={...offer,status:'ACTIVE',sourceStepEventId:e.payload.sourceSchedulerStepEventId as string,startedEventId:e.eventId};
    delete s.scheduler.pendingPracticalHelpStart;delete s.scheduler.lastPracticalHelpStepEventId;return;
  }
  const p=e.payload as {proof:PracticalFinishProof;creditedMinutes:number;newFinishAt:number|null;helperEnergyAfter:number};
  const session=Object.values(s.practicalJobHelp!.sessions).find(y=>y.goalId===p.proof.goalId)!;
  session.status=p.proof.completed?'COMPLETED':'INTERRUPTED';session.resolvedEventId=e.eventId;
  session.creditedMinutes=p.creditedMinutes;
  if(p.creditedMinutes>0){
    const goal=s.goalsJobs!.byNpc[session.ownerId as GoalPerson].active!;
    goal.job.completedMinutes+=p.creditedMinutes;
    goal.job.finishAt=p.newFinishAt;
    const timer=s.queue.find(t=>t.kind==='JOB_FINISH'&&t.jobId===session.jobId)!;
    timer.at=p.newFinishAt!;
    s.queue.sort(order);
  }
  s.scheduler.agents[session.helperId].needs.energy=p.helperEnergyAfter;
  // Retain bounded recent outcomes in the runtime; the full immutable history
  // remains available from the event log. Never prune active sessions.
  const history=s.practicalJobHelp!.sessions;
  const closed=Object.values(history).filter(y=>y.status!=='ACTIVE')
    .sort((a,b)=>a.endsAt-b.endsAt||a.jobId.localeCompare(b.jobId,'en'));
  while(Object.keys(history).length>64&&closed.length)delete history[closed.shift()!.jobId];
  delete s.scheduler.pendingPracticalHelpFinish;delete s.scheduler.lastPracticalHelpStepEventId;
}
export function validatePracticalHelpState(s:WorldState):void {
  const state=s.practicalJobHelp;if(!state)return;
  valid(state.contractVersion===1&&state.enabledByEventId.startsWith(`${s.worldId}:`)&&!!s.goalsJobs&&Object.keys(state.sessions).length<=64,
    'Invalid enabled practical job assistance');
  for(const [jobId,x] of Object.entries(state.sessions)){
    valid(jobId===x.jobId&&x.contractVersion===1&&s.people[x.ownerId]?.kind==='NPC'&&s.people[x.helperId]?.kind==='NPC'&&
      x.ownerId!==x.helperId&&x.endsAt-x.startedAt===PRACTICAL_HELP_MINUTES&&
      x.startedEventId.startsWith(`${s.worldId}:`)&&['ACTIVE','COMPLETED','INTERRUPTED'].includes(x.status),
      'Invalid practical job session');
    if(x.status==='ACTIVE')valid(s.queue.some(t=>t.kind==='JOB_HELP_FINISH'&&t.id===x.finishTaskId&&t.at===x.endsAt)||
      (s.scheduler.pendingPracticalHelpFinish?.finishTaskId===x.finishTaskId&&
       s.scheduler.lastPracticalHelpStepEventId===`${s.worldId}:${s.version+1}`),
      'Active practical help must retain its finish task or a same-bundle proof');
    else valid(!!x.resolvedEventId&&minute(x.creditedMinutes??-1),'Closed cooperation needs an outcome');
  }
}
