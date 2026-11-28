/**
 * ACAS-1: internal, read-only capability inventory over the existing world.
 *
 * This is NOT an executor, planner, event source, or authority for actor intent.
 * An observation neither reserves a resource nor permits an action. All actual
 * changes continue to pass through the existing scheduler/domain validators.
 *
 * The first three providers deliberately delegate to the existing V1 domain
 * policies instead of implementing a second, divergent set of social rules.
 */
import {assessSocialNeed} from './social-needs.js';
import {planAutonomousHelpRequest} from './autonomous-help-requests.js';
import {planCommunication} from './communication.js';
import {decideJob} from './goals.js';
import type {OperationalGoal} from './goals.js';
import {travelMinutes} from './travel-routing.js';
import {WorldError} from './types.js';
import type {WorldState,AgentRuntime} from './types.js';

export type CapabilityActionId = 'work.solo.v1' | 'social.request_support.v1' | 'social.seek_company.v1';
export type CapabilityExecutorKey = 'GOALS_JOBS_V1' | 'AUTONOMOUS_HELP_V1' | 'COMMUNICATION_V1';
export type CapabilityCategory = 'WORK' | 'SOCIAL';
export type OpportunitySource = {kind:'GOAL_V1'|'MODELED_NEED_V1';id:string};
export type CapabilityDefinitionV1 = Readonly<{
  contractVersion:1;id:CapabilityActionId;category:CapabilityCategory;executorKey:CapabilityExecutorKey;
}>;
export type OpportunityEvaluationV1 = Readonly<{
  eligible:boolean;
  blockedBy:readonly string[];
}>;
export type ActionOpportunityV1 = Readonly<{
  contractVersion:1;actionId:CapabilityActionId;actorId:string;targetId?:string;
  source:OpportunitySource;earliestAt:number;expiresAt:number;
  evaluation:OpportunityEvaluationV1;
}>;

const DEFINITIONS: readonly CapabilityDefinitionV1[] = Object.freeze([
  Object.freeze({contractVersion:1,id:'work.solo.v1',category:'WORK',executorKey:'GOALS_JOBS_V1'}),
  Object.freeze({contractVersion:1,id:'social.request_support.v1',category:'SOCIAL',executorKey:'AUTONOMOUS_HELP_V1'}),
  Object.freeze({contractVersion:1,id:'social.seek_company.v1',category:'SOCIAL',executorKey:'COMMUNICATION_V1'})
]);
export function capabilityDefinitions():readonly CapabilityDefinitionV1[]{return DEFINITIONS;}

function candidate(actionId:CapabilityActionId, actorId:string, source:OpportunitySource, at:number, expiresAt:number,
  blockedBy:readonly string[], targetId?:string):ActionOpportunityV1 {
  return {contractVersion:1,actionId,actorId,...(targetId?{targetId}:{}),source,
    earliestAt:at,expiresAt,evaluation:{eligible:blockedBy.length===0,blockedBy:[...blockedBy]}};
}
const safeTime=(n:number)=>Number.isSafeInteger(n)&&n>=0;

/** One actor, one authoritative snapshot, bounded to three read-only candidates.
 * Results are strictly internal diagnostics, never Public Presentation v1.
 * `at` must equal the authoritative snapshot minute; future intents are not
 * inferred from potentially stale positions, obligations or memory.
 */
export function inspectActionOpportunities(world:Readonly<WorldState>,actorId:string,
  at:number=world.simMinute):readonly ActionOpportunityV1[]{
  if(!safeTime(at)||at!==world.simMinute||!world.scheduler.enabled||
     world.people[actorId]?.kind!=='NPC')return [];
  const a:AgentRuntime|undefined=world.scheduler.agents[actorId];
  if(!a||a.personId!==actorId)return [];
  // The current GOALS_V1 ledger is legacy-fixture-only. The provider itself
  // nevertheless uses actor IDs and a ledger entry, not a hard-coded name.
  const result:ActionOpportunityV1[]=[];
  const ledger=(world.goalsJobs?.byNpc as Record<string,{active:OperationalGoal|null}>|undefined)?.[actorId];
  const goal=ledger?.active;
  if(goal&&goal.status==='OPEN'&&goal.job.status!=='COMPLETED'){
    let blockedBy:string[]=[];
    try{
      const directive=decideJob(world as WorldState,a,at,(from,to)=>travelMinutes(world as WorldState,from,to));
      if(!directive||!directive.handled||!['JOB_CONTINUE','JOB_START','JOB_TRAVEL'].includes(directive.choice))
        blockedBy=[directive?.choice??'NO_EXECUTABLE_JOB'];
    }catch(err){
      if(!(err instanceof WorldError)||!['UNKNOWN_LOCATION','NO_ROUTE'].includes(err.code))throw err;
      blockedBy=['UNREACHABLE_WORKPLACE'];
    }
    result.push(candidate('work.solo.v1',actorId,{kind:'GOAL_V1',id:goal.id},at,goal.expiresAt,blockedBy));
  }
  const needs=assessSocialNeed(world as WorldState,a);
  if(needs?.route==='EMOTIONAL_SUPPORT'){
    let target:string|undefined;
    const proposal=planAutonomousHelpRequest(world as WorldState,a,at,Math.max(1,world.scheduler.nextTaskId));
    if(proposal)target=proposal.request.recipientId;
    const blockedBy=target?[]:['NO_VALID_HELP_PROPOSAL'];
    result.push(candidate('social.request_support.v1',actorId,
      {kind:'MODELED_NEED_V1',id:`stress:${actorId}:${at}`},at,at,target?[]:blockedBy,target));
  }
  if(needs?.route==='COMPANIONSHIP'){
    let target:string|undefined;
    const proposals=planCommunication(world as WorldState,a,at);
    const message=proposals.find(p=>p.type==='MessageScheduled'&&
      (p.payload.message as {reason?:string}|undefined)?.reason==='LONELINESS');
    target=message?(message.payload.message as {recipientId:string}).recipientId:undefined;
    const blockedBy=target?[]:['NO_VALID_COMPANIONSHIP_INITIATIVE'];
    result.push(candidate('social.seek_company.v1',actorId,
      {kind:'MODELED_NEED_V1',id:`social:${actorId}:${at}`},at,at,blockedBy,target));
  }
  return result.sort((x,y)=>x.actionId.localeCompare(y.actionId,'en')||
    (x.targetId??'').localeCompare(y.targetId??'','en'));
}
