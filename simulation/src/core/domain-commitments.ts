import {activeExecutions,runningAction} from './domain-action-state.js';
/** ALW-013 initial vertical slice: private, actor-authorized, replay-verified social promises.
 * Offers and responses are deliberate NPC commands. Fulfillment requires a real
 * completed registered action. Missing a deadline is a scheduler fact, not prose. */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change} from './types.js';
import type {DomainStateV2,DomainEventV2,DomainPerson} from './domain-v2.js';

export interface SocialCommitmentConfigV1 {schemaVersion:1;ruleVersion:1;maxRecords:number;}
export interface SocialResponsePolicyV1 {
  schemaVersion:1;baseScore:number;acceptThreshold:number;fulfilledBonus:number;
  missedPenalty:number;cancelledPenalty:number;lookbackMinutes:number;maxEvidence:number;
}
export interface SocialCommitmentConfigV2 {
  schemaVersion:1;ruleVersion:2;maxRecords:number;autoRespond:boolean;responsePolicy:SocialResponsePolicyV1;
}
/** Rule V3 is opt-in: autonomously generate a bounded, consent-based request from a real goal. */
export interface SocialCommitmentConfigV3 extends Omit<SocialCommitmentConfigV2,'ruleVersion'> {
  ruleVersion:3;
  initiative:{enabled:true;intervalMinutes:number;dueMinutes:number;maxOpenPerRequester:number;minPartnerScore:number};
}
/** Rule V4: separate, explicitly accepted unsolicited help offers. */
export interface SocialCommitmentConfigV4 extends Omit<SocialCommitmentConfigV3,'ruleVersion'> {
  ruleVersion:4;
  offer:{enabled:true;intervalMinutes:number;dueMinutes:number;maxOpenPerOfferor:number;minPartnerScore:number};
}
export type SocialCommitmentConfig=SocialCommitmentConfigV1|SocialCommitmentConfigV2|SocialCommitmentConfigV3|SocialCommitmentConfigV4;
export const DEFAULT_SOCIAL_COMMITMENTS:SocialCommitmentConfigV1={schemaVersion:1,ruleVersion:1,maxRecords:128};
export const DEFAULT_SOCIAL_RESPONSE:SocialResponsePolicyV1={schemaVersion:1,baseScore:50,acceptThreshold:50,
  fulfilledBonus:35,missedPenalty:80,cancelledPenalty:45,lookbackMinutes:43200,maxEvidence:16};
export interface SocialDecisionEvidenceV1 {
  commitmentId:string;sourceEventId:string;memoryEventId:string;outcome:'FULFILLED'|'MISSED'|'CANCELLED';
  contribution:number;
}
export interface PartnerExperienceV1 {
  partnerId:string;score:number;base:number;threshold:number;evidence:SocialDecisionEvidenceV1[];
}
export interface SocialResponseTraceV1 {
  schemaVersion:1;actorId:string;partnerId:string;commitmentId:string;simMinute:number;
  response:'ACCEPTED'|'DECLINED';score:number;threshold:number;base:number;
  evidence:SocialDecisionEvidenceV1[];
}

export type SocialCommitmentStatus='PROPOSED'|'ACCEPTED'|'DECLINED'|'EXPIRED'|'CANCELLED'|'FULFILLED'|'MISSED';
export interface SocialCommitmentV1 {
  id:string;requesterId:string;promisorId:string;actionId:string;targetId:string|null;
  /** V4 only. An OFFER is initiated by the promisor and needs the beneficiary's consent. */
  origin?:'REQUEST'|'OFFER';
  contextId:string;dueAt:number;status:SocialCommitmentStatus;
  proposedAt:number;proposedEventId:string;responseEventId:string|null;acceptedAt:number|null;
  terminalAt:number|null;terminalEventId:string|null;proofEventId:string|null;cancelledBy:string|null;
}
export interface SocialCommitmentStateV1 {
  schemaVersion:1;config:SocialCommitmentConfig;records:Record<string,SocialCommitmentV1>;
  /** Mandatory derived events must remain in the same SQLite transaction. */
  pending:{id:string;proofEventId:string}[];
  /** Rule V2 only. Owner-only persisted reasons, never included in public projections or counterpart reads. */
  privateDecisions?:Record<string,SocialResponseTraceV1>;
}
export type SocialCommitmentAction =
  | {type:'PROPOSE_COMMITMENT';actorId:string;commitmentId:string;promisorId:string;actionId:string;targetId?:string;dueAt:number}
  | {type:'OFFER_COMMITMENT';actorId:string;commitmentId:string;beneficiaryId:string;actionId:string;targetId?:string;dueAt:number}
  | {type:'RESPOND_COMMITMENT';actorId:string;commitmentId:string;response:'ACCEPTED'|'DECLINED'}
  | {type:'CANCEL_COMMITMENT';actorId:string;commitmentId:string}
  | {type:'DECIDE_COMMITMENT';actorId:string;commitmentId:string};
const record=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const fields=(v:object,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k));
const ident=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
const actionIdentifier=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(v)&&
  !v.split('.').some(segment=>['constructor','prototype','__proto__'].includes(segment));
const safe=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):v is number=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
function requireOk(ok:unknown,reason:string,code='INVALID_COMMITMENT'):asserts ok{if(!ok)throw new WorldError(code,reason);}
export function validateSocialConfig(config:unknown,people:DomainPerson[]):asserts config is SocialCommitmentConfig {
  requireOk(record(config)&&config.schemaVersion===1&&safe(config.maxRecords,1,1024)&&people.length>=2,
    'Invalid social commitment module','INVALID_SOCIAL_CONFIG');
  if(config.ruleVersion===1){
    requireOk(fields(config,['schemaVersion','ruleVersion','maxRecords']),'V1 social contract has unknown keys','INVALID_SOCIAL_CONFIG');
    return;
  }
  const policy=config.responsePolicy;
  const v3=config.ruleVersion===3||config.ruleVersion===4;
  const v4=config.ruleVersion===4;
  const ini=v3?config.initiative:null;
  const offer=v4?config.offer:null;
  requireOk((config.ruleVersion===2||v3)&&fields(config,['schemaVersion','ruleVersion','maxRecords','autoRespond','responsePolicy',...(v3?['initiative']:[]),...(v4?['offer']:[])])&&
    (!v4||(record(offer)&&fields(offer,['enabled','intervalMinutes','dueMinutes','maxOpenPerOfferor','minPartnerScore'])&&
      offer.enabled===true&&safe(offer.intervalMinutes,30,1440)&&safe(offer.dueMinutes,60,43200)&&
      safe(offer.maxOpenPerOfferor,1,8)&&Number.isSafeInteger(offer.minPartnerScore)&&
      offer.minPartnerScore>=-1000&&offer.minPartnerScore<=1000))&&
    (!v3||(record(ini)&&fields(ini,['enabled','intervalMinutes','dueMinutes','maxOpenPerRequester','minPartnerScore'])&&
      ini.enabled===true&&safe(ini.intervalMinutes,30,1440)&&safe(ini.dueMinutes,60,43200)&&
      safe(ini.maxOpenPerRequester,1,8)&&Number.isSafeInteger(ini.minPartnerScore)&&
      ini.minPartnerScore>=-1000&&ini.minPartnerScore<=1000))&&
    typeof config.autoRespond==='boolean'&&record(policy)&&
    fields(policy,['schemaVersion','baseScore','acceptThreshold','fulfilledBonus','missedPenalty','cancelledPenalty','lookbackMinutes','maxEvidence'])&&
    policy.schemaVersion===1&&safe(policy.baseScore,0,1000)&&safe(policy.acceptThreshold,0,1000)&&
    safe(policy.fulfilledBonus,0,1000)&&safe(policy.missedPenalty,0,1000)&&safe(policy.cancelledPenalty,0,1000)&&
    safe(policy.lookbackMinutes,1,525600)&&safe(policy.maxEvidence,1,32),
    'Invalid social response policy','INVALID_SOCIAL_CONFIG');
}
export function initialSocialCommitments(config:SocialCommitmentConfig):SocialCommitmentStateV1 {
  return {schemaVersion:1,config:clone(config),records:{},pending:[],
    ...(config.ruleVersion!==1?{privateDecisions:{}}:{})};
}
/** Only verified first-hand bilateral experience retained in the actor's private memory. */
export function evaluatePartnerExperience(
  s:DomainStateV2,
  actorId:string,
  partnerId:string,
  policyOverride?:SocialResponsePolicyV1,
  excludeCommitmentId?:string
):PartnerExperienceV1 {
  const ledger=enabled(s);
  requireOk(Object.hasOwn(s.people,actorId)&&Object.hasOwn(s.people,partnerId),'Unknown actor or partner','POLICY_DENIED');
  const policy=policyOverride??(ledger.config.ruleVersion!==1?ledger.config.responsePolicy:DEFAULT_SOCIAL_RESPONSE);
  const own=s.memory?.byNpc[actorId]?.records??[];
  const eligible=Object.values(ledger.records).filter(x=>x.id!==excludeCommitmentId&&x.promisorId===partnerId&&
    x.requesterId===actorId&&x.terminalAt!==null&&x.terminalAt<=s.simMinute&&
    s.simMinute-x.terminalAt<=policy.lookbackMinutes&&
    (x.status==='FULFILLED'||x.status==='MISSED'||x.status==='CANCELLED'&&x.cancelledBy===x.promisorId))
    .sort((a,b)=>(b.terminalAt??0)-(a.terminalAt??0)||a.id.localeCompare(b.id));
  const evidence:SocialDecisionEvidenceV1[]=[];
  for(const row of eligible){
    const m=own.find(m=>m.sourceEventId===row.terminalEventId&&m.subjectId===partnerId&&
      m.knowledgeType==='EXPERIENCED'&&m.originKnowledgeType==='EXPERIENCED'&&m.status==='CONFIRMED'&&m.kind==='EPISODE');
    if(!m)continue; // Expired/pruned memory cannot silently be reconstructed from another NPC's private log.
    const outcome=row.status as SocialDecisionEvidenceV1['outcome'];
    const contribution=outcome==='FULFILLED'?policy.fulfilledBonus:
      outcome==='MISSED'?-policy.missedPenalty:-policy.cancelledPenalty;
    evidence.push({commitmentId:row.id,sourceEventId:row.terminalEventId!,memoryEventId:m.memoryEventId,
      outcome,contribution});
    if(evidence.length>=policy.maxEvidence)break;
  }
  const score=policy.baseScore+evidence.reduce((sum,x)=>sum+x.contribution,0);
  return {partnerId,score,base:policy.baseScore,threshold:policy.acceptThreshold,evidence};
}
export function evaluateSocialResponse(s:DomainStateV2,actorId:string,commitmentId:string):SocialResponseTraceV1 {
  const ledger=enabled(s),r=item(s,commitmentId);
  requireOk(ledger.config.ruleVersion!==1,'Social response decisions are not enabled','FEATURE_NOT_ENABLED');
  requireOk(actorId===(r.origin==='OFFER'?r.requesterId:r.promisorId)&&r.status==='PROPOSED'&&s.simMinute<=r.dueAt,
    'Only the addressee may decide an unanswered proposal','POLICY_DENIED');
  if(r.origin==='OFFER')requireOk(s.people[r.requesterId].contextId===s.people[r.promisorId].contextId&&
    !s.scheduler.agents[r.requesterId]?.transit&&!s.scheduler.agents[r.promisorId]?.transit,
    'An offer cannot be accepted after the participants separate','POLICY_DENIED');
  const exp=evaluatePartnerExperience(s,actorId,r.origin==='OFFER'?r.promisorId:r.requesterId,ledger.config.responsePolicy,commitmentId);
  return {schemaVersion:1,actorId,partnerId:r.origin==='OFFER'?r.promisorId:r.requesterId,commitmentId,simMinute:s.simMinute,
    score:exp.score,threshold:exp.threshold,base:exp.base,evidence:exp.evidence,
    response:exp.score>=exp.threshold?'ACCEPTED':'DECLINED'};
}
/** Only the deciding NPC can inspect the persisted provenance of its own answer. */
export function ownSocialDecision(s:DomainStateV2,actorId:string,commitmentId:string):SocialResponseTraceV1|null {
  const ledger=enabled(s);
  requireOk(ledger.config.ruleVersion!==1&&Object.hasOwn(s.people,actorId),'Social decisions not enabled','FEATURE_NOT_ENABLED');
  const r=item(s,commitmentId);
  requireOk((r.origin==='OFFER'?r.requesterId:r.promisorId)===actorId,'A decision explanation belongs to its actor','POLICY_DENIED');
  return ledger.privateDecisions&&Object.hasOwn(ledger.privateDecisions,commitmentId)?clone(ledger.privateDecisions[commitmentId]):null;
}

function enabled(s:DomainStateV2):SocialCommitmentStateV1 {
  requireOk(s.socialCommitments,'Social commitments not enabled','FEATURE_NOT_ENABLED');return s.socialCommitments;
}
function item(s:DomainStateV2,id:string):SocialCommitmentV1 {
  const records=enabled(s).records;
  const r=Object.hasOwn(records,id)?records[id]:undefined;requireOk(r,'Unknown social commitment','UNKNOWN_COMMITMENT');return r;
}
export function prepareSocialAction(s:DomainStateV2,a:SocialCommitmentAction):Change {
  enabled(s);requireOk(record(a)&&ident(a.actorId)&&Object.hasOwn(s.people,a.actorId),'Unknown commitment actor','POLICY_DENIED');
  requireOk(ident(a.commitmentId),'Invalid commitment ID');
  if(a.type==='PROPOSE_COMMITMENT'||a.type==='OFFER_COMMITMENT'){
    const offer=a.type==='OFFER_COMMITMENT';
    requireOk((!offer||s.socialCommitments!.config.ruleVersion===4)&&
      fields(a,['type','actorId','commitmentId',offer?'beneficiaryId':'promisorId','actionId','targetId','dueAt'])&&
      ident(offer?a.beneficiaryId:a.promisorId)&&
      (offer?a.beneficiaryId:a.promisorId)!==a.actorId&&
      Object.hasOwn(s.people,offer?a.beneficiaryId:a.promisorId)&&actionIdentifier(a.actionId)&&
      (a.targetId===undefined||ident(a.targetId))&&safe(a.dueAt,s.simMinute+1,s.simMinute+43200)&&
      s.scheduler.enabled,'Invalid social proposal or scheduler not enabled');
    requireOk(!Object.hasOwn(s.socialCommitments!.records,a.commitmentId)&&
      Object.keys(s.socialCommitments!.records).length<s.socialCommitments!.config.maxRecords,'Commitment ID used or record budget reached','COMMITMENT_LIMIT');
    const promisorId=offer?a.actorId:a.promisorId;
    const requesterId=offer?a.beneficiaryId:a.actorId;
    const action=s.actions?.pack.actions.find(x=>x.id===a.actionId);
    requireOk(action&&action.requiresTarget===(a.targetId!==undefined)&&
      (!a.targetId||s.actions?.resources[a.targetId]?.contextId===s.people[promisorId].contextId),
      'Action/target not declared for the promisor context','INVALID_COMMITMENT');
    // Explicit offer takes place only while both actors are present and able to communicate.
    const requester=s.people[requesterId],promisor=s.people[promisorId];
    requireOk(requester.contextId===promisor.contextId&&!s.scheduler.agents[requesterId]?.transit&&
      !s.scheduler.agents[promisorId]?.transit,'Both parties must be co-present','POLICY_DENIED');
    // Grants are checked again on real execution; never promise a non-granted capability.
    requireOk(s.actions!.pack.grants.some(g=>g.personId===promisorId&&g.capabilityId===action.capabilityId&&
      (g.contextId===undefined||g.contextId===promisor.contextId)),'Promisor has no matching capability','POLICY_DENIED');
    return {type:offer?'CommitmentOfferedV2':'CommitmentProposedV2',actorId:a.actorId,affectedIds:[requesterId,promisorId],visibility:'PRIVATE',
      payload:{contractVersion:1,id:a.commitmentId,requesterId,promisorId,actionId:a.actionId,
        targetId:a.targetId??null,contextId:promisor.contextId,dueAt:a.dueAt}};
  }
  const r=item(s,a.commitmentId);
  if(a.type==='DECIDE_COMMITMENT'){
    requireOk(fields(a,['type','actorId','commitmentId']),'Invalid social decision fields','INVALID_COMMITMENT');
    const trace=evaluateSocialResponse(s,a.actorId,a.commitmentId);
    if(trace.response==='ACCEPTED')requireOk(!activeExecutions(s).some(x=>
      x.status==='RUNNING'&&x.actorId===r.promisorId&&x.actionId===r.actionId&&x.targetId===r.targetId),
      'An already running action cannot be promised retroactively','ACTION_BUSY');
    return {type:'CommitmentRespondedV2',actorId:a.actorId,affectedIds:[r.requesterId,r.promisorId],visibility:'PRIVATE',
      payload:{contractVersion:2,id:r.id,response:trace.response,decisionRuleVersion:1}};
  }
  if(a.type==='RESPOND_COMMITMENT'){
    if(r.origin==='OFFER')requireOk(s.people[r.requesterId].contextId===s.people[r.promisorId].contextId&&
      !s.scheduler.agents[r.requesterId]?.transit&&!s.scheduler.agents[r.promisorId]?.transit,
      'An offer cannot be answered after the participants separate','POLICY_DENIED');
    requireOk(fields(a,['type','actorId','commitmentId','response'])&&a.actorId===(r.origin==='OFFER'?r.requesterId:r.promisorId)&&
      ['ACCEPTED','DECLINED'].includes(a.response)&&r.status==='PROPOSED'&&s.simMinute<=r.dueAt,
      'Only the addressee can answer an open proposal','POLICY_DENIED');
    if(a.response==='ACCEPTED')requireOk(!activeExecutions(s).some(x=>
      x.status==='RUNNING'&&x.actorId===r.promisorId&&x.actionId===r.actionId&&x.targetId===r.targetId),
      'An already running action cannot serve as newly promised work','ACTION_BUSY');
    return {type:'CommitmentRespondedV2',actorId:a.actorId,affectedIds:[r.requesterId,r.promisorId],visibility:'PRIVATE',
      payload:{contractVersion:1,id:r.id,response:a.response}};
  }
  requireOk(a.type==='CANCEL_COMMITMENT'&&fields(a,['type','actorId','commitmentId'])&&
    (a.actorId===r.requesterId||a.actorId===r.promisorId)&&['PROPOSED','ACCEPTED'].includes(r.status),
    'Cancellation requires an involved actor and an open agreement','POLICY_DENIED');
  return {type:'CommitmentCancelledV2',actorId:a.actorId,affectedIds:[r.requesterId,r.promisorId],visibility:'PRIVATE',
    payload:{contractVersion:1,id:r.id,cancelledBy:a.actorId}};
}
export function findVerifiedFulfillments(s:DomainStateV2,e:DomainEventV2):void {
  if(!s.socialCommitments||e.type!=='ActionCompletedV2'||(e.payload as {execution?:{status:string}}).execution?.status!=='COMPLETED')return;
  const x=(e.payload as {execution:{status:string;actorId:string;actionId:string;targetId:string|null;contextId:string;startedAt:number}}).execution;
  for(const r of Object.values(s.socialCommitments.records).sort((a,b)=>a.proposedAt-b.proposedAt||a.id.localeCompare(b.id))){
    if(r.status==='ACCEPTED'&&r.promisorId===x.actorId&&r.actionId===x.actionId&&r.targetId===x.targetId&&
      r.contextId===x.contextId&&r.acceptedAt!==null&&x.startedAt>=r.acceptedAt&&
      (e.payload as {effects?:{before:number;after:number}[]}).effects?.some(effect=>effect.before!==effect.after)&&
      s.simMinute<=r.dueAt){
      s.socialCommitments.pending.push({id:r.id,proofEventId:e.eventId});
      break; // A single executed action discharges at most one promise.
    }
  }
}
export function nextSocialConsequence(s:DomainStateV2):Change|null {
  const proof=s.socialCommitments?.pending[0];if(!proof)return null;
  const r=item(s,proof.id);
  return {type:'CommitmentFulfilledV2',actorId:null,affectedIds:[r.requesterId,r.promisorId],visibility:'PRIVATE',
    payload:{contractVersion:1,id:r.id,proofEventId:proof.proofEventId}};
}
export function applySocialChange(s:DomainStateV2,e:DomainEventV2):void {
  const l=enabled(s),p=e.payload as Record<string,any>;
  if(e.type==='CommitmentProposedV2'||e.type==='CommitmentOfferedV2'){
    if(p.taskId!==undefined){
      const isOffer=e.type==='CommitmentOfferedV2';
      const cfg=l.config;
      const initiative=cfg.ruleVersion===3||cfg.ruleVersion===4?cfg.initiative:null;
      const offer=cfg.ruleVersion===4?cfg.offer:null;
      const schedule=isOffer?offer:initiative;
      requireOk(schedule?.enabled===true&&s.queue[0]?.kind===(isOffer?'SOCIAL_OFFER':'SOCIAL_INITIATIVE')&&
        s.queue[0].id===p.taskId&&s.queue[0].personId===(isOffer?p.promisorId:p.requesterId),'No verified social task','INVALID_COMMITMENT');
      s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
      const nextAt=p.at+schedule.intervalMinutes;
      if(Number.isSafeInteger(nextAt)&&nextAt<Number.MAX_SAFE_INTEGER-1440&&
        Object.keys(l.records).length+1<l.config.maxRecords){
        s.queue.push({id:s.scheduler.nextTaskId++,kind:isOffer?'SOCIAL_OFFER':'SOCIAL_INITIATIVE',personId:isOffer?p.promisorId:p.requesterId,
          at:nextAt,priority:4});
        s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
      }
    }
    l.records[p.id]={id:p.id,...(l.config.ruleVersion===4?{origin:e.type==='CommitmentOfferedV2'?'OFFER':'REQUEST' as const}:{}),requesterId:p.requesterId,promisorId:p.promisorId,
      actionId:p.actionId,targetId:p.targetId,contextId:p.contextId,dueAt:p.dueAt,
      status:'PROPOSED',proposedAt:s.simMinute,proposedEventId:e.eventId,
      responseEventId:null,acceptedAt:null,terminalAt:null,terminalEventId:null,proofEventId:null,cancelledBy:null};
    const taskId=s.scheduler.nextTaskId++;
    s.queue.push({id:taskId,kind:'COMMITMENT_DUE',personId:p.promisorId,commitmentId:p.id,at:p.dueAt+1,priority:2});
    if(l.config.ruleVersion!==1&&l.config.autoRespond){
      s.queue.push({id:s.scheduler.nextTaskId++,kind:'COMMITMENT_REPLY',personId:e.type==='CommitmentOfferedV2'?p.requesterId:p.promisorId,
        commitmentId:p.id,at:s.simMinute+1,priority:3});
    }
    s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
  }else{
    const r=item(s,p.id);
    if(e.type==='CommitmentRespondedV2'){
      if(p.taskId!==undefined){
        s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
      }
      if(p.decisionRuleVersion===1){
        l.privateDecisions![r.id]=evaluateSocialResponse(s,r.origin==='OFFER'?r.requesterId:r.promisorId,r.id);
      }
      r.status=p.response;r.responseEventId=e.eventId;
      if(p.response==='ACCEPTED'){
        r.acceptedAt=s.simMinute;
        if(s.planning?.ruleVersion===5&&s.planning.autoExecute){
          // Wake the promisor's single DECIDE task as soon as they are available so
          // short-horizon accepted commitments are evaluated before the 180m fallback.
          const decide=s.queue.find((t):t is typeof t&{kind:'DECIDE'}=>t.kind==='DECIDE'&&t.personId===r.promisorId);
          if(decide){
            const agent=s.scheduler.agents[r.promisorId];
            const running=runningAction(s,r.promisorId);
            const wakeAt=running?running.finishesAt:agent?.transit?agent.transit.arriveAt:s.simMinute;
            if(wakeAt>=s.simMinute&&wakeAt<decide.at){
              decide.at=wakeAt;
              s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
            }
          }
        }
      }
      if(p.response==='DECLINED'){r.terminalAt=s.simMinute;r.terminalEventId=e.eventId;}
    }else if(e.type==='CommitmentFulfilledV2'){
      r.status='FULFILLED';r.terminalAt=s.simMinute;r.terminalEventId=e.eventId;r.proofEventId=p.proofEventId;
      l.pending.shift();
    }else if(e.type==='CommitmentMissedV2'||e.type==='CommitmentExpiredV2'){
      r.status=e.type==='CommitmentExpiredV2'?'EXPIRED':'MISSED';r.terminalAt=p.at;r.terminalEventId=e.eventId;
      s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
    }else {
      r.status='CANCELLED';r.terminalAt=s.simMinute;r.terminalEventId=e.eventId;r.cancelledBy=p.cancelledBy;
    }
  }
}
export function nextDueChange(s:DomainStateV2,task:{id:number;at:number;personId:string;commitmentId:string}):Change|null {
  const r=item(s,task.commitmentId);
  if(r.status!=='ACCEPTED'&&r.status!=='PROPOSED')return null;
  return {type:r.status==='PROPOSED'?'CommitmentExpiredV2':'CommitmentMissedV2',actorId:null,affectedIds:[r.requesterId,r.promisorId],visibility:'PRIVATE',
    payload:{contractVersion:1,id:r.id,taskId:task.id,at:task.at,reason:'DEADLINE_PASSED'}};
}
export function validateSocialState(s:DomainStateV2, configurationAlreadyChecked=false):void {
  if(!s.socialCommitments)return;
  const l=s.socialCommitments;
  if(!configurationAlreadyChecked)validateSocialConfig(l.config,Object.values(s.people));
  requireOk(l.schemaVersion===1&&fields(l,['schemaVersion','config','records','pending',...(l.config.ruleVersion!==1?['privateDecisions']:[])])&&
    (l.config.ruleVersion===1?l.privateDecisions===undefined:record(l.privateDecisions))&&record(l.records)&&
    Object.keys(l.records).length<=l.config.maxRecords&&Array.isArray(l.pending)&&l.pending.length<=l.config.maxRecords,'Corrupt social ledger','INVALID_SOCIAL_STATE');
  for(const [id,r] of Object.entries(l.records)){
    requireOk(record(r)&&fields(r,['id',...(l.config.ruleVersion===4?['origin']:[]),'requesterId','promisorId','actionId','targetId','contextId','dueAt','status','proposedAt','proposedEventId','responseEventId','acceptedAt','terminalAt','terminalEventId','proofEventId','cancelledBy'])&&
      ident(id)&&r.id===id&&(l.config.ruleVersion===4?['REQUEST','OFFER'].includes(r.origin??''):r.origin===undefined)&&r.requesterId!==r.promisorId&&Object.hasOwn(s.people,r.requesterId)&&Object.hasOwn(s.people,r.promisorId)&&
      s.actions?.pack.actions.some(a=>a.id===r.actionId&&a.requiresTarget===(r.targetId!==null))&&
      (r.targetId===null||Object.hasOwn(s.actions!.resources,r.targetId))&&Object.hasOwn(s.contexts,r.contextId)&&
      safe(r.proposedAt,0,s.simMinute)&&safe(r.dueAt,r.proposedAt+1,r.proposedAt+43200)&&
      ['PROPOSED','ACCEPTED','DECLINED','EXPIRED','CANCELLED','FULFILLED','MISSED'].includes(r.status)&&
      typeof r.proposedEventId==='string'&&(r.responseEventId===null||typeof r.responseEventId==='string')&&
      (r.acceptedAt===null||safe(r.acceptedAt,r.proposedAt,s.simMinute))&&
      (r.terminalAt===null||safe(r.terminalAt,r.proposedAt,s.simMinute))&&
      (r.terminalEventId===null||typeof r.terminalEventId==='string')&&
      (r.proofEventId===null||typeof r.proofEventId==='string')&&
      (r.status==='CANCELLED'?[r.requesterId,r.promisorId].includes(r.cancelledBy??''):r.cancelledBy===null)&&
      (['ACCEPTED','FULFILLED','MISSED'].includes(r.status)?r.acceptedAt!==null:r.acceptedAt===null||r.status==='CANCELLED')&&
      (r.status==='FULFILLED'?r.proofEventId!==null:r.proofEventId===null), 'Invalid social commitment record','INVALID_SOCIAL_STATE');
  }
  if(l.config.ruleVersion!==1){
    for(const [id,trace] of Object.entries(l.privateDecisions??{})){
      const row=l.records[id];
      requireOk(row&&(row.origin==='OFFER'?row.requesterId:row.promisorId)===trace.actorId&&
        (row.origin==='OFFER'?row.promisorId:row.requesterId)===trace.partnerId&&
        trace.commitmentId===id&&trace.schemaVersion===1&&
        (trace.response==='ACCEPTED'||trace.response==='DECLINED')&&
        (trace.response==='DECLINED'?row.status==='DECLINED':row.status!=='DECLINED')&&
        row.responseEventId!==null,'Invalid social decision provenance','INVALID_SOCIAL_STATE');
      requireOk(safe(trace.simMinute,0,s.simMinute)&&Number.isSafeInteger(trace.score)&&
        trace.response===(trace.score>=trace.threshold?'ACCEPTED':'DECLINED')&&
        trace.score===trace.base+trace.evidence.reduce((sum,x)=>sum+x.contribution,0)&&
        safe(trace.threshold,0,1000)&&safe(trace.base,0,1000)&&Array.isArray(trace.evidence)&&
        trace.evidence.length<=l.config.responsePolicy.maxEvidence&&trace.evidence.every(x=>
          record(x)&&fields(x,['commitmentId','sourceEventId','memoryEventId','outcome','contribution'])&&
          typeof x.sourceEventId==='string'&&x.sourceEventId.startsWith(s.worldId+':')&&
          typeof x.memoryEventId==='string'&&x.memoryEventId.startsWith(s.worldId+':')&&ident(x.commitmentId)&&
          l.records[x.commitmentId]?.terminalEventId===x.sourceEventId&&
          l.records[x.commitmentId]?.promisorId===trace.partnerId&&
          l.records[x.commitmentId]?.requesterId===trace.actorId&&
          ['FULFILLED','MISSED','CANCELLED'].includes(x.outcome)&&Number.isSafeInteger(x.contribution)),
        'Invalid private social decision trace','INVALID_SOCIAL_STATE');
    }
  }
  const seen=new Set<string>();
  for(const p of l.pending){
    requireOk(record(p)&&fields(p,['id','proofEventId'])&&Object.hasOwn(l.records,p.id)&&
      l.records[p.id].status==='ACCEPTED'&&typeof p.proofEventId==='string'&&!seen.has(p.id),'Invalid derived commitment proof','INVALID_SOCIAL_STATE');
    seen.add(p.id);
  }
}
/** Private on a bound NPC port; never called from snapshot/public events. */
export function ownSocialCommitments(s:DomainStateV2,personId:string):SocialCommitmentV1[] {
  enabled(s);requireOk(Object.hasOwn(s.people,personId),'Unknown owner','POLICY_DENIED');
  return Object.values(s.socialCommitments!.records).filter(r=>r.requesterId===personId||r.promisorId===personId)
    .sort((a,b)=>a.proposedAt-b.proposedAt||a.id.localeCompare(b.id)).map(r=>clone(r));
}
/** Observed bilateral reliability, not unverified reported reputation. */
export function ownSocialExpectations(s:DomainStateV2,personId:string){
  const rows=ownSocialCommitments(s,personId);
  return Object.keys(s.people).filter(x=>x!==personId).sort().map(partnerId=>{
    const provided=rows.filter(r=>r.promisorId===partnerId&&r.requesterId===personId);
    return {partnerId,accepted:provided.filter(r=>r.responseEventId&&r.status!=='DECLINED').length,
      fulfilled:provided.filter(r=>r.status==='FULFILLED').length,
      missed:provided.filter(r=>r.status==='MISSED').length,
      cancelled:provided.filter(r=>r.status==='CANCELLED'&&r.cancelledBy===r.promisorId&&r.responseEventId).length};
  });
}
