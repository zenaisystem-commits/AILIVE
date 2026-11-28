/**
 * ACAS-2: bounded, deterministic, READ-ONLY shadow ranking of ACAS-1 opportunities.
 * Not an action authority. Eligibility stays with the domain providers; a high
 * score does not authorize an event, a reservation, or an executor invocation.
 *
 * Rule changes require a new model version before any productive use (ACAS-3).
 */
import {inspectActionOpportunities} from './acas.js';
import type {ActionOpportunityV1,CapabilityActionId} from './acas.js';
import type {AgentRuntime,WorldState} from './types.js';

export const ACAS_SHADOW_MODEL = 'ACAS_UTILITY_SHADOW_V1' as const;
const MINUTE=1440;
const integer=(x:number)=>Number.isSafeInteger(x)&&x>=0;
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));
const idCompare=(a:string,b:string)=>a<b?-1:a>b?1:0;

export type ActionUtilityTermsV1=Readonly<{
  urgency:number;expectedValue:number;socialAffinity:number;continuity:number;effortPenalty:number;
}>;
export type RankedActionV1=Readonly<{
  actionId:CapabilityActionId;actorId:string;targetId?:string;
  source:ActionOpportunityV1['source'];eligible:boolean;
  blockedBy:readonly string[];reasonCodes:readonly string[];
  utility:number|null;terms:ActionUtilityTermsV1|null;
}>;
export type ActionShadowDecisionV1=Readonly<{
  contractVersion:1;model:typeof ACAS_SHADOW_MODEL;actorId:string;at:number;
  inspected:number;eligible:number;selected:RankedActionV1|null;
  ranked:readonly RankedActionV1[];blocked:readonly RankedActionV1[];
  // Zero is valid when all opportunities are ineligible; no implicit fallback action.
}>;

function terms(state:Readonly<WorldState>,a:Readonly<AgentRuntime>,o:ActionOpportunityV1):ActionUtilityTermsV1{
  const n=a.needs;
  const effortPenalty=clamp(Math.floor((100-n.energy)/3)+Math.floor(n.stress/5),0,80);
  if(o.actionId==='work.solo.v1'){
    const goal=state.goalsJobs?.byNpc[a.personId as keyof NonNullable<WorldState['goalsJobs']>['byNpc']]?.active;
    // Time pressure is grounded in the actual goal window and outstanding work.
    const remaining=goal?Math.max(0,goal.job.durationMinutes-goal.job.completedMinutes):0;
    const window=goal?Math.max(1,goal.expiresAt-state.simMinute):MINUTE;
    const urgency=clamp(65+Math.floor(240*remaining/window),65,300);
    const continuity=goal?.job.status==='RUNNING'&&a.activity==='WORK'?90:0;
    return {urgency,expectedValue:155,socialAffinity:0,continuity,effortPenalty};
  }
  if(o.actionId==='social.request_support.v1'){
    const urgency=clamp((n.stress-35)*5,0,300);
    return {urgency,expectedValue:100,socialAffinity:affinity(state,a.personId,o.targetId),continuity:0,
      effortPenalty:Math.floor(effortPenalty/2)};
  }
  const urgency=clamp((45-n.social)*5,0,250);
  return {urgency,expectedValue:90,socialAffinity:affinity(state,a.personId,o.targetId),continuity:0,
    effortPenalty:Math.floor(effortPenalty/2)};
}
function affinity(s:Readonly<WorldState>,from:string,to:string|undefined):number{
  if(!to)return 0;
  const r=s.relationships.find(x=>x.fromId===from&&x.toId===to);
  // Existing relationship only; never re-add A2-02h experience or trust-learning.
  return r?clamp(Math.floor((r.trust+r.sympathy)/4),0,60):0;
}
function score(s:Readonly<WorldState>,a:Readonly<AgentRuntime>,o:ActionOpportunityV1):RankedActionV1{
  const base={actionId:o.actionId,actorId:o.actorId,...(o.targetId?{targetId:o.targetId}:{}),
    source:{...o.source},eligible:o.evaluation.eligible,blockedBy:[...o.evaluation.blockedBy]};
  if(!o.evaluation.eligible)return {...base,utility:null,terms:null,
    reasonCodes:['DOMAIN_NOT_ELIGIBLE',...o.evaluation.blockedBy]};
  const t=terms(s,a,o),utility=clamp(t.urgency+t.expectedValue+t.socialAffinity+t.continuity-t.effortPenalty,0,1000);
  const reasonCodes=[o.actionId==='work.solo.v1'?'GOAL_WINDOW':'MODELED_SOCIAL_NEED',
    ...(o.targetId?['ELIGIBLE_COUNTERPART']:[]),
    ...(t.continuity>0?['ONGOING_JOB_CONTINUITY']:[]),
    ...(t.effortPenalty>0?['ENERGY_STRESS_EFFORT']:[])];
  return {...base,utility,terms:t,reasonCodes};
}
/** ASCII tie-breaking is independent of source iteration and host locale. */
export function compareRankedActionScores(a:RankedActionV1,b:RankedActionV1):number {
  return (b.utility??0)-(a.utility??0)||idCompare(a.actionId,b.actionId)||
    idCompare(a.targetId??'',b.targetId??'')||idCompare(a.source.kind,b.source.kind)||idCompare(a.source.id,b.source.id);
}
/** All snapshots are evaluated with the existing ACAS-1 domain gates.
 *   `topK`: 1..3; the current catalog can produce at most 3 candidates.
 *   Re-querying the same snapshot is bit-for-bit repeatable. No random samples,
 *   language models, writes, scheduler clock overrides or persisted decisions.
 *   Missing/invalid actor/time => null (never an autonomous player choice).
 */
export function evaluateActionChoices(s:Readonly<WorldState>,actorId:string,
  options:Readonly<{at?:number;topK?:number}>={}):ActionShadowDecisionV1|null {
  const topK=options.topK??3;
  if(!Number.isSafeInteger(topK)||topK<1||topK>3)throw new RangeError('ACAS topK must be an integer in 1..3');
  const at=options.at??s.simMinute;
  if(!integer(at)||at!==s.simMinute||!s.scheduler.enabled||s.people[actorId]?.kind!=='NPC')return null;
  const agent=s.scheduler.agents[actorId];
  if(!agent||agent.personId!==actorId)return null;
  const observed=inspectActionOpportunities(s,actorId,at);
  const scored=observed.map(o=>score(s,agent,o));
  const ranked=scored.filter(x=>x.eligible).sort(compareRankedActionScores).slice(0,topK);
  const blocked=scored.filter(x=>!x.eligible).sort((a,b)=>idCompare(a.actionId,b.actionId)||
    idCompare(a.targetId??'',b.targetId??''));
  return {contractVersion:1,model:ACAS_SHADOW_MODEL,actorId,at,inspected:scored.length,
    eligible:scored.length-blocked.length,selected:ranked[0]??null,ranked,blocked};
}
