/** ALW-010/011: bounded, deterministic and private action choice for Domain V2.
 * Only a bound actor's own verified memory is consulted. This is a narrow,
 * read-only decision policy, NOT the general ALW-012 utility/goal planner. */
import {WorldError} from './types.js';
import {availableRegisteredActions} from './capabilities.js';
import type {DomainStateV2} from './domain-v2.js';
import type {DomainMemoryRecord,KnowledgeType} from './domain-memory.js';

export interface DomainDecisionPolicyV1 {
  schemaVersion:1;ruleVersion:1;memoryWindowMinutes:number;
  durationPenalty:number;completionBonus:number;failurePenalty:number;
  experienceWeight:number;observationWeight:number;reportWeight:number;
}
export type DomainDecisionOptions=Partial<DomainDecisionPolicyV1>;
export const DEFAULT_DOMAIN_DECISION:DomainDecisionPolicyV1={
  schemaVersion:1,ruleVersion:1,memoryWindowMinutes:10080,
  durationPenalty:1,completionBonus:200,failurePenalty:200,
  experienceWeight:100,observationWeight:75,reportWeight:25
};
export interface DecisionEvidenceV1 {
  memoryId:string;sourceEventId:string;memoryEventId:string;perceptionEventId:string|null;
  evidenceIds:string[];knowledgeType:KnowledgeType;status:DomainMemoryRecord['status'];
  outcome:'COMPLETED'|'FAILED';at:number;confidence:number;contribution:number;
}
export interface DecisionOptionV1 {
  actionId:string;allowed:boolean;reason:string|null;score:number|null;
  factors:{base:number;duration:number;memory:number}|null;
  evidence:DecisionEvidenceV1[];
}
export interface DecisionTraceV1 {
  schemaVersion:1;ruleVersion:1;personId:string;worldVersion:number;simMinute:number;
  targetId:string|null;chosenActionId:string|null;options:DecisionOptionV1[];
  uncertainty:'NONE'|'UNCONFIRMED_INFORMATION';
}
const integer=(v:unknown,lo:number,hi:number)=>Number.isSafeInteger(v)&&Number(v)>=lo&&Number(v)<=hi;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const error=(code:string,msg:string):never=>{throw new WorldError(code,msg);};
export function validateDomainDecisionPolicy(v:unknown):asserts v is DomainDecisionPolicyV1 {
  const expected=['schemaVersion','ruleVersion','memoryWindowMinutes','durationPenalty','completionBonus','failurePenalty',
    'experienceWeight','observationWeight','reportWeight'];
  if(!record(v)||Object.keys(v).length!==expected.length||!Object.keys(v).every(k=>expected.includes(k))||
    v.schemaVersion!==1||v.ruleVersion!==1||!integer(v.memoryWindowMinutes,1,525600)||
    !integer(v.durationPenalty,0,100)||!integer(v.completionBonus,1,1000)||!integer(v.failurePenalty,1,1000)||
    !integer(v.experienceWeight,0,100)||!integer(v.observationWeight,0,100)||!integer(v.reportWeight,0,100))
    error('INVALID_DECISION_POLICY','Unsupported/badly bounded domain decision policy');
}
/** A fixed-size read, with no public feed, global memory lookup or mutation.
 * One canonical source can count only once even if it has been relayed many times.
 * No inference is promoted into confirmed knowledge; no memory may bypass a hard action gate. */
export function evaluateDomainDecision(s:DomainStateV2,personId:string,request:{targetId?:string}={}):DecisionTraceV1 {
  const {targetId}=request??{};
  if(!Object.hasOwn(s.people,personId))error('UNKNOWN_PERSON','Unknown decision actor');
  const p=s.decision,ownMemory=s.memory;
  if(!p||!s.actions||!ownMemory)return error('FEATURE_NOT_ENABLED','Domain decision policy is not enabled');
  if(!record(request)||Object.keys(request).some(k=>k!=='targetId')||
    targetId!==undefined&&(typeof targetId!=='string'||targetId.length>80))return error('INVALID_ACTION_TARGET','Invalid decision target options');
  const contextId=s.people[personId].contextId;
  const records=ownMemory.byNpc[personId].records;
  const options:DecisionOptionV1[]=availableRegisteredActions(s,personId,{targetId}).map(available=>{
    if(!available.allowed)return {actionId:available.actionId,allowed:false,reason:available.reason,score:null,
      factors:null,evidence:[]} satisfies DecisionOptionV1;
    const candidates=records.filter(m=>m.actionId===available.actionId&&m.contextId===contextId&&
      (m.outcome==='COMPLETED'||m.outcome==='FAILED')&&m.at<=s.simMinute&&s.simMinute-m.at<=p.memoryWindowMinutes&&
      m.knowledgeType!=='INFERRED'&&m.originKnowledgeType!=='INFERRED'&&m.kind!=='SUMMARY');
    // Deterministic recency order; dedupe relays by original evidence root.
    candidates.sort((a,b)=>b.at-a.at||(a.id<b.id?-1:a.id>b.id?1:0));
    const seen=new Set<string>(),evidence:DecisionEvidenceV1[]=[];
    for(const m of candidates){
      const root=m.evidenceIds[0]??m.sourceEventId;
      if(seen.has(root))continue;
      seen.add(root);
      const trust=m.knowledgeType==='EXPERIENCED'?p.experienceWeight:
        m.knowledgeType==='OBSERVED'?p.observationWeight:p.reportWeight;
      const uncertaintyDiscount=m.status==='DISPUTED'?25:100;
      const bonus=m.outcome==='COMPLETED'?p.completionBonus:-p.failurePenalty;
      const contribution=Math.trunc(bonus*trust*m.confidence*uncertaintyDiscount/1_000_000);
      evidence.push({memoryId:m.id,sourceEventId:m.sourceEventId,memoryEventId:m.memoryEventId,
        perceptionEventId:m.perceptionEventId,evidenceIds:[...m.evidenceIds],knowledgeType:m.knowledgeType,
        status:m.status,outcome:m.outcome as 'COMPLETED'|'FAILED',at:m.at,confidence:m.confidence,contribution});
      if(evidence.length>=4)break;
    }
    const base=1000,duration=-available.durationMinutes*p.durationPenalty;
    const memory=evidence.reduce((sum,e)=>sum+e.contribution,0);
    return {actionId:available.actionId,allowed:true,reason:null,score:base+duration+memory,
      factors:{base,duration,memory},evidence} satisfies DecisionOptionV1;
  });
  // A stable tie-break avoids RNG, host ordering, time-of-day and unstable explanations.
  options.sort((a,b)=>(b.allowed?1:0)-(a.allowed?1:0)||(b.score??-1e9)-(a.score??-1e9)||
    (a.actionId<b.actionId?-1:a.actionId>b.actionId?1:0));
  return {schemaVersion:1,ruleVersion:1,personId,worldVersion:s.version,simMinute:s.simMinute,
    targetId:targetId??null,chosenActionId:options.find(x=>x.allowed)?.actionId??null,options,
    uncertainty:options.some(o=>o.evidence.some(e=>e.knowledgeType==='REPORTED'||e.status!=='CONFIRMED'))?
      'UNCONFIRMED_INFORMATION':'NONE'};
}
export function whyNotDomainDecision(s:DomainStateV2,personId:string,actionId:string,options:{targetId?:string}={}){
  if(typeof actionId!=='string'||actionId.length>80)error('UNKNOWN_ACTION','Invalid action ID');
  const trace=evaluateDomainDecision(s,personId,options);
  const option=trace.options.find(o=>o.actionId===actionId);
  if(!option)return error('UNKNOWN_ACTION','Action is not in this decision policy');
  return {schemaVersion:1 as const,personId,actionId,chosenActionId:trace.chosenActionId,
    selected:option.allowed&&trace.chosenActionId===actionId,
    reason:option.allowed?(trace.chosenActionId===actionId?null:'LOWER_SCORE'):option.reason,
    option,winningOption:trace.options.find(x=>x.actionId===trace.chosenActionId)??null,
    worldVersion:trace.worldVersion,uncertainty:trace.uncertainty};
}
