import {isKnownResident} from './domain-emigration.js';
import {gardenActorJob} from './domain-garden-state.js';
/** Journaled AI cognition trail.
 *
 * The external mind service (LLM layer in the Python backend) only *proposes*:
 * plans, reflections, dialogue, intentions and storyteller incidents. None of
 * these records changes a tile, a resource or a need. Each record proves which
 * provider/model produced which proposal (prompt/response hashes, token usage)
 * and whether the canonical world accepted the resulting action. The trail is
 * replay-safe: ids and minutes derive from the world state, never from the caller.
 */
import type {DomainStateV2} from './domain-v2.js';
import {livelihoodCompletionCount} from './domain-livelihood.js';
import type {Change} from './types.js';
import {WorldError} from './types.js';
import {clone} from './canonical.js';
import {directSight} from './local-space-geometry.js';
import {hasStructuredLandmarkEvidence} from './house-experience.js';
import {studyCapability,structuredStudyDiscovery,alreadyStudied} from './study-capabilities.js';
import {constructionBlock,constructionOnDuty} from './domain-construction-worker-policy.js';
import {workshopOnDuty} from './domain-workshop-state.js';
import {ownRecovery,inRestWindow,recoveryProtected} from './domain-home-recovery.js';
import {lifeHunger} from './domain-life-needs.js';
import {careNeeds,careActivity} from './domain-house-care.js';
import {marketOnDuty} from './local-market-state.js';

export const COGNITION_KINDS=['PLAN','REFLECTION','CONVERSATION','INTENTION','INCIDENT','FALLBACK','MOOD'] as const;
export type CognitionKind=typeof COGNITION_KINDS[number];
export const COGNITION_OUTCOMES=['ACCEPTED','REJECTED','INFORMATIONAL'] as const;
export type CognitionOutcome=typeof COGNITION_OUTCOMES[number];
export const COGNITION_PROVIDERS=['gemini','radium','emergent','groq','mistral','openrouter','ollama_local','accompaniment','rules'] as const;
export const COGNITION_RING=60;
export const COGNITION_SUMMARY_MAX=240;
/** Real, physically validated speech. This is not a verified claim about the world. */
export const CONVERSATION_RING=64;
export interface ConversationTurnInput {
 sessionTraceId:string;traceId:string;speakerId:string;listenerId:string;text:string;
 provider:string;model:string;promptHash:string;responseHash:string;inputTokens:number;outputTokens:number;
}
export interface ConversationTurn extends ConversationTurnInput {id:string;simMinute:number;}

export interface CognitionRecordInput {
 traceId:string;personId:string|null;kind:CognitionKind;provider:string;model:string|null;
 promptHash:string|null;responseHash:string|null;inputTokens:number;outputTokens:number;
 summary:string;outcome:CognitionOutcome;
}
export interface CognitionRecord extends CognitionRecordInput {id:string;simMinute:number;}
export type MindIntentStage='REGISTERED'|'ACTIVE'|'CONFIRMED'|'FAILED'|'EXPIRED'|'CANCELLED'|'INVALIDATED';
export interface MindIntentChange {
 traceId:string;personId:string;kind:'GARDEN'|'WORK'|'ROAM'|'REST'|'SOCIAL'|'PANTRY'|'EAT'|'STUDY'|'COOK'|'MAINTAIN';
 stage:MindIntentStage;target:{x:number;y:number}|null;partnerId:string|null;food:'bread'|'apple'|null;
 reason:string|null;evidenceVersion:number|null;
 /** Explicit identity for structured study; absent in historical journals. */
 studyObjectId?:string;
}
export interface MindIntentEntry extends MindIntentChange {simMinute:number;updatedAt:number;createdVersion:number;lifeSeenAt:number;gardenSeenAt:number;workSeenAt:number;}
export interface MindIntentLedger {
 pending:Record<string,MindIntentEntry>;recent:MindIntentEntry[];
 counters:{registered:number;confirmed:number;failed:number;expired:number;cancelled:number;invalidated:number};
}
export interface CognitionState {
 schemaVersion:1;recorded:number;inputTokens:number;outputTokens:number;
 byKind:Record<CognitionKind,number>;byProvider:Record<string,number>;recent:CognitionRecord[];
 /** Optional for backwards compatible replay of pre-dialogue journals. */
 utterances?:ConversationTurn[];
 /** Optional to preserve replay compatibility with existing SQLite journals. */
 intentLedger?:MindIntentLedger;
 /** Optional upgraded multi-turn dialogue limit (default 2). */
 maxDialogueTurns?:4|6;
}
export type CognitionAction=
 |{type:'COGNITION_OPEN';actorId:'world'}
 |{type:'COGNITION_DIALOGUE_UPGRADE';actorId:'world';maxTurns:4|6}
 |{type:'COGNITION_RECORD';actorId:'world';record:CognitionRecordInput}
 |{type:'COGNITION_INTENT';actorId:'world';change:MindIntentChange}
 |{type:'COGNITION_SPEAK';actorId:'world';turn:ConversationTurnInput};

const fail=(code:string):never=>{throw new WorldError(code,code);};
const integer=(n:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
const exact=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&Object.keys(v).every(k=>keys.includes(k));
const HASH=/^[0-9a-f]{64}$/;
const TRACE=/^[A-Za-z0-9_-]{8,80}$/;
const RECORD_KEYS=['traceId','personId','kind','provider','model','promptHash','responseHash','inputTokens','outputTokens','summary','outcome'];

function recordInputValid(s:DomainStateV2,r:unknown,allowDeparted=false):r is CognitionRecordInput{
 if(!exact(r,RECORD_KEYS))return false;
 const x=r as CognitionRecordInput;
 return typeof x.traceId==='string'&&TRACE.test(x.traceId)&&
  (x.personId===null||(typeof x.personId==='string'&&(allowDeparted?isKnownResident(s,x.personId):!!s.people[x.personId])))&&
  (COGNITION_KINDS as readonly string[]).includes(x.kind)&&
  (COGNITION_PROVIDERS as readonly string[]).includes(x.provider)&&
  (x.model===null||(typeof x.model==='string'&&x.model.length>0&&x.model.length<=80))&&
  (x.promptHash===null||(typeof x.promptHash==='string'&&HASH.test(x.promptHash)))&&
  (x.responseHash===null||(typeof x.responseHash==='string'&&HASH.test(x.responseHash)))&&
  // Rule-based records carry no model, no hashes and no tokens; LLM records carry a model.
  (x.provider==='rules'?x.model===null&&x.promptHash===null&&x.responseHash===null&&x.inputTokens===0&&x.outputTokens===0:x.model!==null)&&
  integer(x.inputTokens,0,10_000_000)&&integer(x.outputTokens,0,10_000_000)&&
  typeof x.summary==='string'&&x.summary.length>0&&x.summary.length<=COGNITION_SUMMARY_MAX&&
  (COGNITION_OUTCOMES as readonly string[]).includes(x.outcome);
}
function validTurn(s:DomainStateV2,t:unknown):t is ConversationTurnInput{
 if(!exact(t,['sessionTraceId','traceId','speakerId','listenerId','text','provider','model','promptHash','responseHash','inputTokens','outputTokens']))return false;
 const x=t as ConversationTurnInput;
 if(!TRACE.test(x.sessionTraceId)||!TRACE.test(x.traceId)||
   !s.people[x.speakerId]||!s.people[x.listenerId]||x.speakerId===x.listenerId||
   typeof x.text!=='string'||x.text.trim()!==x.text||x.text.length<2||x.text.length>220||
   !COGNITION_PROVIDERS.includes(x.provider as typeof COGNITION_PROVIDERS[number])||x.provider==='rules'||
   typeof x.model!=='string'||x.model.length<1||x.model.length>80||
   !HASH.test(x.promptHash)||!HASH.test(x.responseHash)||
   !integer(x.inputTokens,0,10_000_000)||!integer(x.outputTokens,0,10_000_000))return false;
 const pending=Object.values(s.cognition?.intentLedger?.pending??{}).find(e=>e.traceId===x.sessionTraceId);
 if(!pending||pending.kind!=='SOCIAL'||pending.traceId.startsWith('goalpilot_leisure_social_')||pending.stage!=='ACTIVE'||
    !((x.speakerId===pending.personId&&x.listenerId===pending.partnerId)||
      (x.speakerId===pending.partnerId&&x.listenerId===pending.personId)))return false;
 const a=s.localSpace?.positions[x.speakerId],b=s.localSpace?.positions[x.listenerId];
 if(s.scheduler.agents[x.speakerId]?.transit||s.scheduler.agents[x.listenerId]?.transit||
    !a?.tile||!b?.tile||a.contextId!==b.contextId||a.goal||b.goal||
    Math.max(Math.abs(a.tile.x-b.tile.x),Math.abs(a.tile.y-b.tile.y))>2)return false;
 const prior=(s.cognition?.utterances??[]).filter(z=>z.sessionTraceId===x.sessionTraceId);
 const maxTurns=s.cognition?.maxDialogueTurns??2;
 const expectedSpeaker=prior.length%2===0?pending.personId:pending.partnerId;
 if(prior.length>=maxTurns||x.speakerId!==expectedSpeaker||
    (s.cognition?.utterances??[]).some(z=>z.traceId===x.traceId))return false;
 return true;
}
const emptyKinds=():Record<CognitionKind,number>=>Object.fromEntries(COGNITION_KINDS.map(k=>[k,0])) as Record<CognitionKind,number>;
const INTENT_KINDS=['GARDEN','WORK','ROAM','REST','SOCIAL','PANTRY','EAT','STUDY','COOK','MAINTAIN'];
const INTENT_STAGES=['REGISTERED','ACTIVE','CONFIRMED','FAILED','EXPIRED','CANCELLED','INVALIDATED'];
const TERMINAL=['CONFIRMED','FAILED','EXPIRED','CANCELLED','INVALIDATED'];
const intentKeys=['traceId','personId','kind','stage','target','partnerId','food','reason','evidenceVersion'];
const isIntent=(s:DomainStateV2,c:unknown,allowDeparted=false):c is MindIntentChange=>{
 if(!exact(c,[...intentKeys,...(c&&typeof c==='object'&&Object.hasOwn(c,'studyObjectId')?['studyObjectId']:[])]))return false;
 const x=c as MindIntentChange;
 return typeof x.traceId==='string'&&TRACE.test(x.traceId)&&typeof x.personId==='string'&&(allowDeparted?isKnownResident(s,x.personId):!!s.people[x.personId])&&
  INTENT_KINDS.includes(x.kind)&&INTENT_STAGES.includes(x.stage)&&
  (!Object.hasOwn(x,'studyObjectId')||(x.kind==='STUDY'&&typeof x.studyObjectId==='string'&&!!studyCapability(x.studyObjectId)))&&
  (x.target===null||(exact(x.target,['x','y'])&&integer(x.target.x,0,Math.max(127,(s.localSpace?.config.width??128)-1))&&integer(x.target.y,0,Math.max(127,(s.localSpace?.config.height??128)-1))))&&
  (x.partnerId===null||(typeof x.partnerId==='string'&&(allowDeparted?isKnownResident(s,x.partnerId):!!s.people[x.partnerId])&&x.partnerId!==x.personId))&&
  (x.food===null||x.food==='bread'||x.food==='apple')&&
  (x.reason===null||(typeof x.reason==='string'&&x.reason.length>0&&x.reason.length<=100))&&
  (x.evidenceVersion===null||integer(x.evidenceVersion,0,s.version))&&
  (!['ROAM','STUDY'].includes(x.kind)||x.target!==null)&&
  (x.kind!=='SOCIAL'||x.partnerId!==null)&&
  (!['PANTRY','EAT'].includes(x.kind)||x.food!==null)&&
  (['ROAM','STUDY'].includes(x.kind)||x.target===null)&&
  (x.kind==='SOCIAL'||x.partnerId===null)&&
  (['PANTRY','EAT'].includes(x.kind)||x.food===null);
};
const emptyLedger=():MindIntentLedger=>({pending:{},recent:[],counters:{registered:0,confirmed:0,failed:0,expired:0,cancelled:0,invalidated:0}});

/** A bounded unpaid observation, not production or a skill certificate. Each
 * minute is checked against the same canonical physical/need state. */
function studyPresent(s:DomainStateV2,x:MindIntentChange):boolean{
 const id=x.personId,l=s.localSpace,pos=l?.positions[id],t=x.target;
 const capability=studyCapability(x.studyObjectId??'house-workbench');
 const m=l?.config.autonomy?.landmarks.find(p=>p.id===capability?.id&&p.contextId===capability?.contextId);
 if(!l||!pos?.tile||!t||!m||pos.contextId!==m.contextId||pos.goal||
    pos.tile.x!==t.x||pos.tile.y!==t.y||Math.abs(m.x-t.x)+Math.abs(m.y-t.y)>(l.config.perception?.radiusTiles??2)||
    (x.studyObjectId!==undefined&&(l.config.privateRooms??[]).some(r=>r.personId!==id&&m.x>=r.x&&m.x<r.x+r.w&&m.y>=r.y&&m.y<r.y+r.h))||
    (l.config.privateRooms??[]).some(r=>r.personId!==id&&t.x>=r.x&&t.x<r.x+r.w&&t.y>=r.y&&t.y<r.y+r.h)||
    constructionBlock(s,id)||constructionOnDuty(s.construction?.project,id)||workshopOnDuty(s,id)||
    marketOnDuty(s.localMarket,id,s.simMinute)||s.civicGreen?.job?.actorId===id)return false;
 return directSight(s,t,m);
}
function validateStudy(s:DomainStateV2,x:MindIntentChange,pending:MindIntentEntry|undefined):void{
 if(!x.traceId.startsWith('goalpilot_')&&!x.traceId.startsWith('mind-')&&!x.traceId.startsWith('accompany-'))fail('COGNITION_STUDY_EVIDENCE_DENIED');
 if(x.stage==='REGISTERED'){
  const target=x.target!,id=x.personId;
  const records=s.memory?.byNpc[id]?.records??[];
  if(x.studyObjectId!==undefined){
   const c=studyCapability(x.studyObjectId),l=s.localSpace;
   const mark=l?.config.autonomy?.landmarks.find(p=>p.id===c?.id&&p.contextId===c?.contextId);
   const seen=records.filter(m=>{const t=structuredStudyDiscovery(m,id,s.simMinute,x.studyObjectId!);return t?.x===target.x&&t.y===target.y;}).sort((a,b)=>b.at-a.at)[0];
   if(s.memory?.config.ruleVersion!==4||!l||!mark||!seen||alreadyStudied(records,id,s.simMinute,x.studyObjectId,seen.at)||
      Math.abs(mark.x-target.x)+Math.abs(mark.y-target.y)>(l.config.perception?.radiusTiles??2)||!directSight(s,target,mark)||
      (l.config.privateRooms??[]).some(r=>r.personId!==id&&[mark,target].some(t=>t.x>=r.x&&t.x<r.x+r.w&&t.y>=r.y&&t.y<r.y+r.h)))fail('COGNITION_STUDY_EVIDENCE_DENIED');
   return;
  }
  const seen=records.filter(m=>m.ownerId===id&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&m.knowledgeType==='EXPERIENCED'&&m.outcome==='COMPLETED'&&m.sourceEventId&&m.perceptionEventId&&m.contextId==='work'&&m.at<=s.simMinute&&s.simMinute-m.at<=2880&&m.topic===`alltag:erkundung:${target.x}:${target.y}`&&(s.memory?.config.ruleVersion===4?hasStructuredLandmarkEvidence(m,'house-workbench'):(m.summary.startsWith(`Ich war bei (${target.x},${target.y}) im Bereich work. Sichtbare Orientierungspunkte: `)&&m.summary.endsWith('.')&&m.summary.slice(0,-1).split(': ').at(-1)?.split(', ').includes('house-workbench')))).sort((a,b)=>b.at-a.at)[0];
  if(!seen||records.some(m=>m.ownerId===id&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&m.knowledgeType==='EXPERIENCED'&&m.topic==='alltag:interesse:werkbank'&&m.at>=seen.at))fail('COGNITION_STUDY_EVIDENCE_DENIED');
  return;
 }
 if(['FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(x.stage))return;
 const prior=pending?.reason;
 if(x.stage==='ACTIVE'&&x.reason==='MOVE_REQUESTED'&&pending?.stage==='REGISTERED'&&x.evidenceVersion===null)return;
 const allowed=x.stage==='ACTIVE'&&x.reason==='STUDY_AT_OBJECT_V1'&&
   (pending?.stage==='REGISTERED'||pending?.stage==='ACTIVE'&&prior==='MOVE_REQUESTED')||
   pending?.stage==='ACTIVE'&&s.simMinute===pending.updatedAt+1&&(
     x.stage==='ACTIVE'&&((prior==='STUDY_AT_OBJECT_V1'&&x.reason==='STUDY_MINUTE_1_V1')||
     (prior==='STUDY_MINUTE_1_V1'&&x.reason==='STUDY_MINUTE_2_V1'))||
     x.stage==='CONFIRMED'&&prior==='STUDY_MINUTE_2_V1'&&x.reason==='STUDY_COMPLETED_V1');
 if(!allowed||x.evidenceVersion!==s.version||!studyPresent(s,x))fail('COGNITION_STUDY_EVIDENCE_DENIED');
}

/** V2 waits at most one standard P07 perception interval for the canonical
 * 30-minute need accrual. V1 journal entries retain their original semantics. */
export const LEISURE_REST_V2_MAX_MINUTES=42;
/** Explicit leisure traces cannot turn mere arrival or proximity into success. */
function validateLeisure(s:DomainStateV2,x:MindIntentChange,pending:MindIntentEntry|undefined):void{
 const rest=x.kind==='REST'&&x.traceId.startsWith('goalpilot_leisure_rest_');
 const social=x.kind==='SOCIAL'&&x.traceId.startsWith('goalpilot_leisure_social_');
 if(!rest&&!social)return;
 if(!['ACTIVE','CONFIRMED'].includes(x.stage))return;
 if(social){
  const record=s.socialContacts?.records[x.traceId];
  if(!record||record.initiatorId!==x.personId||record.recipientId!==x.partnerId||record.invitedAt<(pending?.simMinute??s.simMinute)||x.evidenceVersion!==s.version||
    (x.stage==='ACTIVE'?x.reason!=='LEISURE_CONTACT_STARTED_V1'||record.status!=='INVITED':x.reason!=='LEISURE_CONTACT_COMPLETED_V1'||pending?.reason!=='LEISURE_CONTACT_STARTED_V1'||record.status!=='COMPLETED'))fail('COGNITION_LEISURE_EVIDENCE_DENIED');
  return;
 }
 if(x.stage==='ACTIVE'&&x.reason==='MOVE_REQUESTED'&&pending?.stage==='REGISTERED')return;
 const id=x.personId,agent=s.scheduler.agents[id],routine=ownRecovery(s,id),care=careNeeds(s,id);
 const prior=/^LEISURE_REST_V([12])_(\d+)_(\d+)$/.exec(pending?.reason??''),next=/^LEISURE_REST_V([12])_(\d+)_(\d+)$/.exec(x.reason??'');
 if(!routine||inRestWindow(routine,s.simMinute)||!recoveryProtected(s,id,s.simMinute)||!agent||careActivity(s,id)||
   (care?.bladder??0)>=85||(care?.hygiene??100)<=43||(lifeHunger(s,id)??0)>=78||
   s.water?.task?.actorId===id||(s.life?.schemaVersion===2&&s.life.supply?.task?.actorId===id)||!!gardenActorJob(s.garden,id)||s.civicGreen?.job?.actorId===id||s.livelihood?.active?.actorId===id||constructionOnDuty(s.construction?.project,id)||workshopOnDuty(s,id)||marketOnDuty(s.localMarket,id,s.simMinute)||x.evidenceVersion!==s.version)fail('COGNITION_LEISURE_EVIDENCE_DENIED');
 const elapsed=prior?Number(prior[3])+1:0;
 const max=prior?.[1]==='2'?LEISURE_REST_V2_MAX_MINUTES:30;
 if(x.stage==='CONFIRMED'){
  if(!prior||x.reason!==`LEISURE_REST_COMPLETED_V${prior[1]}`||elapsed<30||elapsed>max||s.simMinute!==pending!.updatedAt+1||agent.needs.energy<=Number(prior[2]))fail('COGNITION_LEISURE_EVIDENCE_DENIED');
 }else if(!next||(!prior&&(Number(next[2])!==agent.needs.energy||agent.needs.energy>67||Number(next[3])!==0))||
   (prior&&(next[1]!==prior[1]||next[2]!==prior[2]||Number(next[3])!==elapsed||elapsed>=max||s.simMinute!==pending!.updatedAt+1||
     (elapsed>=30&&(agent.needs.energy>Number(prior[2])||agent.updatedAt>=pending!.updatedAt-Number(prior[3])+30)))))fail('COGNITION_LEISURE_EVIDENCE_DENIED');
}
export function prepareCognitionAction(s:DomainStateV2,a:CognitionAction):Change{
 if(s.localSpace?.config.schemaVersion!==9)fail('COGNITION_NOT_AVAILABLE');
 if(a.type==='COGNITION_OPEN'){
  if(!exact(a,['type','actorId'])||a.actorId!=='world'||s.cognition)fail('COGNITION_ALREADY_OPEN');
  const state:CognitionState={schemaVersion:1,recorded:0,inputTokens:0,outputTokens:0,byKind:emptyKinds(),byProvider:{},recent:[]};
  return {type:'CognitionOpenedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{state}};
 }
 const c=s.cognition;if(!c)return fail('COGNITION_NOT_OPEN');
 if(a.type==='COGNITION_DIALOGUE_UPGRADE'){
  if(!exact(a,['type','actorId','maxTurns'])||a.actorId!=='world'||(a.maxTurns!==4&&a.maxTurns!==6)||c.maxDialogueTurns===a.maxTurns)fail('COGNITION_DIALOGUE_UPGRADE_INVALID');
  return {type:'CognitionDialogueUpgradedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{maxTurns:a.maxTurns}};
 }
 if(a.type==='COGNITION_INTENT'){
  if(!exact(a,['type','actorId','change'])||a.actorId!=='world'||!isIntent(s,a.change))fail('COGNITION_INVALID_INTENT');
  const x=a.change,pending=c.intentLedger?.pending?.[x.personId];
  if(x.stage==='REGISTERED'){
   if(pending)fail('COGNITION_INTENT_ALREADY_PENDING');
   if(c.intentLedger?.recent.some(e=>e.traceId===x.traceId)||
      Object.values(c.intentLedger?.pending??{}).some(e=>e.traceId===x.traceId))fail('COGNITION_INTENT_DUPLICATE_TRACE');
   if(x.reason!==null||x.evidenceVersion!==null)fail('COGNITION_INVALID_INTENT');
  }else if(!pending||pending.traceId!==x.traceId||pending.kind!==x.kind||
    pending.food!==x.food||pending.partnerId!==x.partnerId||pending.studyObjectId!==x.studyObjectId||JSON.stringify(pending.target)!==JSON.stringify(x.target)||
    (x.stage==='ACTIVE'&&!['REGISTERED','ACTIVE'].includes(pending.stage))||
    (x.stage==='ACTIVE'&&pending.stage==='ACTIVE'&&pending.reason===x.reason)||
    (x.stage!=='ACTIVE'&&!TERMINAL.includes(x.stage))||
    (TERMINAL.includes(x.stage)&&x.reason===null))fail('COGNITION_INTENT_TRANSITION_DENIED');
  // Versioned outcome: historical ARRIVAL_VERIFIED events retain their original
  // meaning. Only a presently arrived, active personal ROAM can create an episode.
  if(x.reason==='EXPLORATION_ARRIVAL_V1'){
   const pos=s.localSpace?.positions[x.personId],agent=s.scheduler.agents[x.personId];
   if(x.kind!=='ROAM'||x.stage!=='CONFIRMED'||pending?.stage!=='ACTIVE'||
      (!x.traceId.startsWith('goalpilot_')&&!x.traceId.startsWith('mind-')&&!x.traceId.startsWith('accompany-'))||x.evidenceVersion!==s.version||
      x.evidenceVersion<=pending.createdVersion||!pos?.tile||pos.goal||agent?.transit||
      pos.tile.x!==x.target?.x||pos.tile.y!==x.target?.y)
    fail('COGNITION_EXPLORATION_EVIDENCE_DENIED');
  }
  if(x.kind==='STUDY')validateStudy(s,x,pending);
  validateLeisure(s,x,pending);
  const entry:MindIntentEntry={...clone(x),simMinute:pending?.simMinute??s.simMinute,updatedAt:s.simMinute,
    createdVersion:pending?.createdVersion??s.version,lifeSeenAt:pending?.lifeSeenAt??((s.life?.archived?.count??0)+(s.life?.history.length??0)),
    gardenSeenAt:pending?.gardenSeenAt??((s.garden?.archived?.count??0)+(s.garden?.records.length??0)),
    workSeenAt:pending?.workSeenAt??livelihoodCompletionCount(s.livelihood)};
  return {type:'CognitionIntentChangedV1',actorId:null,affectedIds:[x.personId],visibility:'INTERNAL',payload:{entry}};
 }
 if(a.type==='COGNITION_SPEAK'){
  if(!exact(a,['type','actorId','turn'])||a.actorId!=='world'||!validTurn(s,a.turn))fail('COGNITION_SPEECH_DENIED');
  const turn:ConversationTurn={...clone(a.turn),id:`talk-${s.version+1}`,simMinute:s.simMinute};
  const record:CognitionRecord={traceId:turn.traceId,personId:turn.speakerId,kind:'CONVERSATION',
   provider:turn.provider,model:turn.model,promptHash:turn.promptHash,responseHash:turn.responseHash,
   inputTokens:turn.inputTokens,outputTokens:turn.outputTokens,
   summary:`${turn.speakerId} an ${turn.listenerId}: ${turn.text}`.slice(0,COGNITION_SUMMARY_MAX),
   outcome:'ACCEPTED',id:`cog-${s.version+1}`,simMinute:s.simMinute};
  return {type:'CognitionUtteredV1',actorId:null,affectedIds:[turn.speakerId,turn.listenerId],
   visibility:'INTERNAL',payload:{turn,record}};
 }
 if(a.type!=='COGNITION_RECORD'||!exact(a,['type','actorId','record'])||a.actorId!=='world')fail('COGNITION_INVALID_ACTION');
 if(!recordInputValid(s,a.record))fail('COGNITION_INVALID_RECORD');
 if(c.recent.some(r=>r.traceId===a.record.traceId&&r.kind===a.record.kind&&r.outcome===a.record.outcome))fail('COGNITION_DUPLICATE_TRACE');
 const record:CognitionRecord={...clone(a.record),id:`cog-${s.version+1}`,simMinute:s.simMinute};
 return {type:'CognitionRecordedV1',actorId:null,affectedIds:record.personId?[record.personId]:[],visibility:'INTERNAL',payload:{record}};
}
export function applyCognitionEvent(s:DomainStateV2,type:string,p:Record<string,any>):void{
 if(type==='CognitionOpenedV1'){s.cognition=clone(p.state as CognitionState);return;}
 const c=s.cognition!;
 if(type==='CognitionDialogueUpgradedV1'){c.maxDialogueTurns=p.maxTurns;return;}
 if(type==='CognitionIntentChangedV1'){
  const e=clone(p.entry as MindIntentEntry);
  const ledger=c.intentLedger??(c.intentLedger=emptyLedger());
  if(e.stage==='REGISTERED')ledger.counters.registered++;
  if(TERMINAL.includes(e.stage)){
   const key=e.stage.toLowerCase() as keyof MindIntentLedger['counters'];
   ledger.counters[key]++;
   delete ledger.pending[e.personId];ledger.recent.push(e);
   if(ledger.recent.length>60)ledger.recent.shift();
  }else ledger.pending[e.personId]=e;
  return;
 }
 if(type==='CognitionUtteredV1'){
  const turn=clone(p.turn as ConversationTurn);
  const turns=c.utterances??(c.utterances=[]);
  turns.push(turn);if(turns.length>CONVERSATION_RING)turns.splice(0,turns.length-CONVERSATION_RING);
 }
 const r=clone(p.record as CognitionRecord);
 c.recorded++;c.inputTokens+=r.inputTokens;c.outputTokens+=r.outputTokens;
 c.byKind[r.kind]=(c.byKind[r.kind]??0)+1;c.byProvider[r.provider]=(c.byProvider[r.provider]??0)+1;
 c.recent.push(r);if(c.recent.length>COGNITION_RING)c.recent.splice(0,c.recent.length-COGNITION_RING);
}
export function validateCognition(s:DomainStateV2):void{
 const c=s.cognition;if(!c)return;
 if(!exact(c,['schemaVersion','recorded','inputTokens','outputTokens','byKind','byProvider','recent',...(c.intentLedger!==undefined?['intentLedger']:[]),...(c.utterances!==undefined?['utterances']:[]),...(c.maxDialogueTurns!==undefined?['maxDialogueTurns']:[])])||c.schemaVersion!==1||(c.maxDialogueTurns!==undefined&&c.maxDialogueTurns!==4&&c.maxDialogueTurns!==6)||
  !integer(c.recorded)||!integer(c.inputTokens)||!integer(c.outputTokens)||
  !exact(c.byKind,[...COGNITION_KINDS])||!Object.values(c.byKind).every(n=>integer(n))||
  Object.values(c.byKind).reduce((a,b)=>a+b,0)!==c.recorded||
  !c.byProvider||typeof c.byProvider!=='object'||!Object.values(c.byProvider).every(n=>integer(n))||
  Object.values(c.byProvider).reduce((a,b)=>a+b,0)!==c.recorded||
  !Array.isArray(c.recent)||c.recent.length>COGNITION_RING||c.recent.length>c.recorded)fail('COGNITION_STATE_INVALID');
 if(c.utterances!==undefined){
  if(!Array.isArray(c.utterances)||c.utterances.length>CONVERSATION_RING||c.utterances.length>c.recorded)fail('COGNITION_CONVERSATION_INVALID');
  const seenTurns=new Set<string>();let minute=-1;
  for(const turn of c.utterances){
   if(!exact(turn,['sessionTraceId','traceId','speakerId','listenerId','text','provider','model','promptHash','responseHash','inputTokens','outputTokens','id','simMinute'])||
      !/^talk-\d+$/.test(turn.id)||!TRACE.test(turn.sessionTraceId)||!TRACE.test(turn.traceId)||
      !isKnownResident(s,turn.speakerId)||!isKnownResident(s,turn.listenerId)||turn.speakerId===turn.listenerId||
      typeof turn.text!=='string'||turn.text.length<2||turn.text.length>220||turn.text.trim()!==turn.text||
      !COGNITION_PROVIDERS.includes(turn.provider as typeof COGNITION_PROVIDERS[number])||turn.provider==='rules'||
      typeof turn.model!=='string'||turn.model.length<1||turn.model.length>80||
      !HASH.test(turn.promptHash)||!HASH.test(turn.responseHash)||
      !integer(turn.inputTokens,0,10_000_000)||!integer(turn.outputTokens,0,10_000_000)||
      !integer(turn.simMinute,minute,s.simMinute)||seenTurns.has(turn.traceId))fail('COGNITION_CONVERSATION_INVALID');
   seenTurns.add(turn.traceId);minute=turn.simMinute;
  }
 }
 if(c.intentLedger!==undefined){
  const l=c.intentLedger,keys=['registered','confirmed','failed','expired','cancelled','invalidated'];
  if(!exact(l,['pending','recent','counters'])||!exact(l.counters,keys)||!Object.values(l.counters).every(n=>integer(n))||
    !l.pending||typeof l.pending!=='object'||Array.isArray(l.pending)||!Array.isArray(l.recent)||l.recent.length>60||
    l.counters.registered<l.counters.confirmed+l.counters.failed+l.counters.expired+l.counters.cancelled+l.counters.invalidated||
    Object.keys(l.pending).length>Object.keys(s.people).length)fail('COGNITION_INTENT_STATE_INVALID');
  const seen=new Set<string>();
  for(const e of [...Object.values(l.pending),...l.recent]){
   const {simMinute,updatedAt,createdVersion,lifeSeenAt,gardenSeenAt,workSeenAt,...change}=e;
   if(!exact(e,[...intentKeys,...(e.studyObjectId!==undefined?['studyObjectId']:[]),'simMinute','updatedAt','createdVersion','lifeSeenAt','gardenSeenAt','workSeenAt'])||!isIntent(s,change,e.stage!=='REGISTERED'&&e.stage!=='ACTIVE')||!integer(simMinute,0,s.simMinute)||
     !integer(updatedAt,simMinute,s.simMinute)||!integer(createdVersion,0,s.version)||
     !integer(lifeSeenAt,0,(s.life?.archived?.count??0)+(s.life?.history.length??0))||!integer(gardenSeenAt,0,(s.garden?.archived?.count??0)+(s.garden?.records.length??0))||
     !integer(workSeenAt,0,livelihoodCompletionCount(s.livelihood))||seen.has(e.traceId))fail('COGNITION_INTENT_STATE_INVALID');
   seen.add(e.traceId);
  }
  for(const [personId,e] of Object.entries(l.pending))
   if(personId!==e.personId||!['REGISTERED','ACTIVE'].includes(e.stage))fail('COGNITION_INTENT_STATE_INVALID');
  for(const e of l.recent)if(!TERMINAL.includes(e.stage))fail('COGNITION_INTENT_STATE_INVALID');
 }
 const ids=new Set<string>();let lastMinute=-1;
 for(const r of c.recent){
  if(!exact(r,[...RECORD_KEYS,'id','simMinute'])||!/^cog-\d+$/.test(r.id)||ids.has(r.id)||
   !integer(r.simMinute,0,s.simMinute)||r.simMinute<lastMinute)fail('COGNITION_RECORD_INVALID');
  const {id:_id,simMinute:_m,...input}=r;
  if(!recordInputValid(s,input,true))fail('COGNITION_RECORD_INVALID');
  ids.add(r.id);lastMinute=r.simMinute;
 }
}
