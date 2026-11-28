import {contactBusy} from './domain-contact-activity.js';
export {contactBusy} from './domain-contact-activity.js';
import {dailyPhase,routineFor,untilProtected} from './domain-daily-routine.js';
/** ALW-013 / opt-in contact V1. Contact is not a registered work action or a
 * social commitment. Consent, duration and first-hand evidence are canonical. */
import {clone} from './canonical.js';
import {recoveryProtected} from './domain-home-recovery.js';
import {directSight} from './local-space-geometry.js';
import {WorldError} from './types.js';
import type {Change} from './types.js';
import type {DomainStateV2,DomainEventV2,DomainPerson} from './domain-v2.js';
import {effectiveDomainProfile} from './domain-effective-profile.js';
import {validateMeetingPolicy,validateMeetingState,applyMeetingReconnection} from './domain-meetings.js';
import {contactBudgetUsed,keepContactSeek,lifetimeMode} from './domain-retention.js';
import type {MeetingPolicy,SocialMeetingV1,DirectedMeetingExperienceV1} from './domain-meetings.js';

export interface DomainContactConfigV1 {
  schemaVersion:1;ruleVersion:1;enabled:true;autoRespond:boolean;
  intervalMinutes:number;durationMinutes:number;responseWindowMinutes:number;
  cooldownMinutes:number;needThreshold:number;minInviteScore:number;minAcceptScore:number;
  maxRecords:number;
}
/** Opt-in relationship V2. These are bounded, owner-specific interpretations of
 * direct contact outcomes, NOT facts about the other character's inner state. */
export interface DomainContactConfigV2 extends Omit<DomainContactConfigV1,'ruleVersion'> {
  ruleVersion:2;
  relationship:{schemaVersion:1;familiarityDecayDays:number;inclinationDecayDays:number;expectationDecayDays:number};
}
/** Rule V3 separates fading contact opportunity from deliberate withdrawal. */
export interface DomainContactConfigV3 extends Omit<DomainContactConfigV2,'ruleVersion'> {ruleVersion:3;}
/** Rule V4 is opt-in: a broken, directly witnessed promise can inform social
 * boundaries. Meeting again never resets the separate reliability history. */
export interface DomainContactConfigV4 extends Omit<DomainContactConfigV3,'ruleVersion'> {ruleVersion:4;}
/** V5: optional attention allocation across multiple eligible partners. No fixed friendship quotas. */
export interface DomainContactConfigV5 extends Omit<DomainContactConfigV4,'ruleVersion'> {
  ruleVersion:5;
  attention:{schemaVersion:1;windowMinutes:number;balanceWeight:number};
}
export interface DomainContactConfigV6 extends Omit<DomainContactConfigV5,'ruleVersion'> {ruleVersion:6;}
export interface DomainContactConfigV7 extends Omit<DomainContactConfigV6,'ruleVersion'> {
  ruleVersion:7;
  meetingPolicy:MeetingPolicy;
}
export type DomainContactConfig=DomainContactConfigV1|DomainContactConfigV2|DomainContactConfigV3|DomainContactConfigV4|DomainContactConfigV5|DomainContactConfigV6|DomainContactConfigV7;
export interface DirectedReliabilityV1 {
  ownerId:string;partnerId:string;confidence:number;fulfilled:number;broken:number;
  lastOutcome:'FULFILLED'|'MISSED'|'CANCELLED';at:number;sourceEventId:string;
  lastBrokenEventId:string|null;lastBrokenOutcome:'MISSED'|'CANCELLED'|null;
}
export interface ContactBoundaryV1 {
  ownerId:string;partnerId:string;stance:'WITHDRAWN'|'OPEN';at:number;
  sourceEventId:string;decisionEventId:string;
  reason:'REJECTION'|'RECONNECTION'|'BROKEN_PROMISE'|'UNFULFILLED_MEETINGS';
}
export interface ContactBoundaryDecisionV1 {
  actorId:string;partnerId:string;at:number;choice:'WITHDRAW'|'REACH_OUT'|'WAIT';
  options:{withdraw:number;reachOut:number;wait:number};
  sourceEventId:string|null;lastOutcome:ContactStatus|'MISSED'|'CANCELLED'|null;
  stance:'OPEN'|'WITHDRAWN';
}

export interface DirectedRelationshipV1 {
  ownerId:string;partnerId:string;familiarity:number;inclination:number;expectation:number;
  encounters:number;lastContactAt:number;lastPositiveAt:number|null;updatedAt:number;sourceEventId:string;
}
export type ContactStatus='INVITED'|'ACCEPTED'|'DECLINED'|'EXPIRED'|'COMPLETED'|'INTERRUPTED';
export interface DomainContactRecordV1 {
  id:string;initiatorId:string;recipientId:string;contextId:string;status:ContactStatus;
  invitedAt:number;repliedAt:number|null;endedAt:number|null;
  invitationEventId:string;responseEventId:string|null;terminalEventId:string|null;
  /** Rule V3 only; explicit cautious reconnection, not ordinary contact. */
  purpose?:'RECONNECT';
}
export interface DomainContactStateV1 {schemaVersion:1;config:DomainContactConfigV1;records:Record<string,DomainContactRecordV1>;}
export interface DomainContactStateV2 {schemaVersion:2;config:DomainContactConfigV2;records:Record<string,DomainContactRecordV1>;
  relationships:Record<string,Record<string,DirectedRelationshipV1>>;}
export interface DomainContactStateV3 {schemaVersion:3;config:DomainContactConfigV3;
  records:Record<string,DomainContactRecordV1>;
  relationships:Record<string,Record<string,DirectedRelationshipV1>>;
  boundaries:Record<string,Record<string,ContactBoundaryV1>>;
  archived?:{count:number;ids:string[]};
}
export interface DomainContactStateV4 {schemaVersion:4;config:DomainContactConfigV4;
  records:Record<string,DomainContactRecordV1>;
  relationships:Record<string,Record<string,DirectedRelationshipV1>>;
  boundaries:Record<string,Record<string,ContactBoundaryV1>>;
  reliability:Record<string,Record<string,DirectedReliabilityV1>>;
}
export interface DomainContactStateV5 extends Omit<DomainContactStateV4,'schemaVersion'|'config'> {
  schemaVersion:5;config:DomainContactConfigV5;
}
export interface DomainContactStateV6 extends Omit<DomainContactStateV5,'schemaVersion'|'config'> {
  schemaVersion:6;config:DomainContactConfigV6;
  /** Bilateral, owner-only interests learned from actual completed contacts. */
  knownPartnerInterests:Record<string,Record<string,string[]>>;
}
export interface DomainContactStateV7 extends Omit<DomainContactStateV6,'schemaVersion'|'config'> {
  schemaVersion:7;config:DomainContactConfigV7;
  meetings:Record<string,SocialMeetingV1>;
  relationshipEvidence:Record<string,Record<string,DirectedMeetingExperienceV1>>;
}
export type DomainContactState=DomainContactStateV1|DomainContactStateV2|DomainContactStateV3|DomainContactStateV4|DomainContactStateV5|DomainContactStateV6|DomainContactStateV7;
export interface ContactAttentionOptionV1 {
  partnerId:string;purpose:'ORDINARY'|'RECONNECT';eligible:boolean;exclusion:'BUSY'|'COOLDOWN'|'WITHDRAWN'|'BELOW_THRESHOLD'|null;
  baseScore:number|null;recentMinutes:number;attentionCost:number;finalScore:number|null;
  supportingEventIds:string[];
}
export interface ContactAttentionTraceV1 {
  actorId:string;at:number;chosenPartnerId:string|null;chosenPurpose:'ORDINARY'|'RECONNECT'|null;
  windowMinutes:number;balanceWeight:number;totalRecentMinutes:number;
  options:ContactAttentionOptionV1[];
}
export type DomainContactAction=
  | {type:'INVITE_CONTACT';actorId:string;contactId:string;recipientId:string}
  | {type:'RESPOND_CONTACT';actorId:string;contactId:string;response:'ACCEPTED'|'DECLINED'}
  | {type:'DECIDE_CONTACT';actorId:string;contactId:string}
  | {type:'RECONNECT_CONTACT';actorId:string;contactId:string;recipientId:string}
  | {type:'ASSESS_CONTACT_BOUNDARY';actorId:string;partnerId:string}
  | {type:'ARCHIVE_CONTACTS';actorId:'world'};
export interface ContactEvaluationV1 {
  actorId:string;partnerId:string;at:number;score:number;threshold:number;
  components:{base:number;interest:number;personality:number;need:number;history:number;relationship?:number;reliability?:number;meetingExperience?:number};
  evidence:{contactId:string;eventId:string;memoryEventId:string;status:'COMPLETED'|'DECLINED'|'INTERRUPTED';contribution:number}[];
  /** Present only in relationship V2. Private, derived from first-hand events. */
  relationship?:DirectedRelationshipV1|null;
  choice:'ACCEPTED'|'DECLINED';
}
const rec=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const safe=(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max;
const fields=(v:object,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k));
const id=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
function check(ok:unknown,msg:string,code='INVALID_CONTACT'):asserts ok {if(!ok)throw new WorldError(code,msg);}
function enabled(s:DomainStateV2):DomainContactState{
  if(!s.socialContacts)throw new WorldError('FEATURE_NOT_ENABLED','Social contact module not enabled');
  return s.socialContacts;
}
export function validateContactConfig(c:unknown,people:DomainPerson[]):asserts c is DomainContactConfig {
  check(rec(c)&&fields(c,['schemaVersion','ruleVersion','enabled','autoRespond','intervalMinutes','durationMinutes',
    'responseWindowMinutes','cooldownMinutes','needThreshold','minInviteScore','minAcceptScore','maxRecords',
    ...([2,3,4,5,6,7].includes(c.ruleVersion)?['relationship']:[]),...([5,6,7].includes(c.ruleVersion)?['attention']:[]),...(c.ruleVersion===7?['meetingPolicy']:[])])&&
    c.schemaVersion===1&&(c.ruleVersion===1||c.ruleVersion===2||c.ruleVersion===3||c.ruleVersion===4||(c.ruleVersion===5||c.ruleVersion===6||c.ruleVersion===7))&&c.enabled===true&&
    typeof c.autoRespond==='boolean'&&safe(c.intervalMinutes,30,1440)&&safe(c.durationMinutes,10,180)&&
    safe(c.responseWindowMinutes,2,120)&&safe(c.cooldownMinutes,30,43200)&&safe(c.needThreshold,0,100)&&
    safe(c.minInviteScore,-100,200)&&safe(c.minAcceptScore,-100,200)&&
    safe(c.maxRecords,1,1024)&&people.length>=2,'Invalid contact policy','INVALID_CONTACT_CONFIG');
  if(c.ruleVersion===2||c.ruleVersion===3||c.ruleVersion===4||(c.ruleVersion===5||c.ruleVersion===6||c.ruleVersion===7)){
    const r=c.relationship;
    check(rec(r)&&fields(r,['schemaVersion','familiarityDecayDays','inclinationDecayDays','expectationDecayDays'])&&
      r.schemaVersion===1&&safe(r.familiarityDecayDays,1,365)&&safe(r.inclinationDecayDays,1,365)&&
      safe(r.expectationDecayDays,1,365),'Invalid relationship decay policy','INVALID_CONTACT_CONFIG');
  }
  if((c.ruleVersion===5||c.ruleVersion===6||c.ruleVersion===7)){
    const a=c.attention;
    check(rec(a)&&fields(a,['schemaVersion','windowMinutes','balanceWeight'])&&a.schemaVersion===1&&
      safe(a.windowMinutes,1440,43200)&&safe(a.balanceWeight,0,100),
      'Invalid contact-attention policy','INVALID_CONTACT_CONFIG');
  }
  if(c.ruleVersion===7){
    validateMeetingPolicy(c.meetingPolicy);
    check(c.meetingPolicy.durationMinutes>=c.durationMinutes+5,
      'A scheduled meeting must allow a full contact and closing buffer','INVALID_CONTACT_CONFIG');
  }
}
export function initialContacts(c:DomainContactConfig):DomainContactState {
  return c.ruleVersion===7?{schemaVersion:7,config:clone(c),records:{},relationships:{},boundaries:{},reliability:{},knownPartnerInterests:{},meetings:{},relationshipEvidence:{}}:
    c.ruleVersion===6?{schemaVersion:6,config:clone(c),records:{},relationships:{},boundaries:{},reliability:{},knownPartnerInterests:{}}:
    c.ruleVersion===5?{schemaVersion:5,config:clone(c),records:{},relationships:{},boundaries:{},reliability:{}}:
    c.ruleVersion===4?{schemaVersion:4,config:clone(c),records:{},relationships:{},boundaries:{},reliability:{}}:
    c.ruleVersion===3?{schemaVersion:3,config:clone(c),records:{},relationships:{},boundaries:{}}:
    c.ruleVersion===2?{schemaVersion:2,config:clone(c),records:{},relationships:{}}:
    {schemaVersion:1,config:clone(c),records:{}};
}
const ownValue=<V>(map:Record<string,V>|undefined,key:string):V|undefined=>
  map&&Object.hasOwn(map,key)?map[key]:undefined;
const bound=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const towardZero=(v:number,steps:number)=>v>0?Math.max(0,v-steps):Math.min(0,v+steps);
/** Decay is projected at logical time, without an invisible background mutation.
 * On the next verified contact the projected values become the new persisted baseline. */
function projectedRelationship(edge:DirectedRelationshipV1,at:number,cfg:DomainContactConfigV2|DomainContactConfigV3|DomainContactConfigV4|DomainContactConfigV5|DomainContactConfigV6|DomainContactConfigV7):DirectedRelationshipV1 {
  const days=Math.floor((at-edge.updatedAt)/1440);
  check(days>=0,'Relationship projection cannot travel backwards','INVALID_CONTACT');
  const dec=cfg.relationship;
  return {...edge,
    familiarity:Math.max(0,edge.familiarity-Math.floor(days/dec.familiarityDecayDays)),
    inclination:towardZero(edge.inclination,Math.floor(days/dec.inclinationDecayDays)),
    expectation:towardZero(edge.expectation,Math.floor(days/dec.expectationDecayDays))};
}
/** Must be called only through a bound NPC port, never a public world projection. */
export function ownRelationship(s:DomainStateV2,ownerId:string,partnerId:string):DirectedRelationshipV1|null {
  const l=enabled(s);
  check((l.schemaVersion===2||l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))),'Directed relationships require contact rule V2+','FEATURE_NOT_ENABLED');
  check(Object.hasOwn(s.people,ownerId)&&Object.hasOwn(s.people,partnerId)&&ownerId!==partnerId,
    'Invalid relationship owner or partner','POLICY_DENIED');
  const edge=ownValue(ownValue(l.relationships,ownerId),partnerId);
  return edge?clone(projectedRelationship(edge,s.simMinute,l.config)):null;
}
export function ownRelationships(s:DomainStateV2,ownerId:string):DirectedRelationshipV1[] {
  const l=enabled(s);
  check(l.schemaVersion===2||l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)),'Directed relationships require contact rule V2+','FEATURE_NOT_ENABLED');
  check(Object.hasOwn(s.people,ownerId),'Invalid relationship owner','POLICY_DENIED');
  return Object.keys(ownValue(l.relationships,ownerId)??{}).sort().map(partnerId=>ownRelationship(s,ownerId,partnerId)!);
}
/** Deliberate boundaries belong to the owner; silence is NOT an event or a break. */
export function ownContactBoundary(s:DomainStateV2,ownerId:string,partnerId:string):ContactBoundaryV1|null {
  const l=enabled(s);
  check(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)),'Contact boundaries require contact rule V3+','FEATURE_NOT_ENABLED');
  check(Object.hasOwn(s.people,ownerId)&&Object.hasOwn(s.people,partnerId)&&ownerId!==partnerId,
    'Invalid contact-boundary principal','POLICY_DENIED');
  return clone(ownValue(ownValue(l.boundaries,ownerId),partnerId)??null);
}
/** Directly affected requester only. This is a bounded subjective summary
 * of verified fulfilled/missed promises, not public reputation or forgiveness. */
/** V6 only: owner-scoped interests learned from completed bilateral meetings. */
export function ownKnownPartnerInterests(s:DomainStateV2,ownerId:string,partnerId?:string):string[]|Record<string,string[]>|null {
  const l=enabled(s);
  check(Object.hasOwn(s.people,ownerId)&&(partnerId===undefined||(Object.hasOwn(s.people,partnerId)&&partnerId!==ownerId)),
    'Invalid interest-disclosure principal','POLICY_DENIED');
  if(l.schemaVersion!==6&&l.schemaVersion!==7)return null;
  const map=ownValue(l.knownPartnerInterests,ownerId)??{};
  if(partnerId!==undefined)return clone(ownValue(map,partnerId)??[]);
  return clone(map);
}
export function ownCommitmentReliability(s:DomainStateV2,ownerId:string,partnerId:string):DirectedReliabilityV1|null {
  const l=enabled(s);
  check((l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))),'Reliability requires contact rule V4','FEATURE_NOT_ENABLED');
  check(Object.hasOwn(s.people,ownerId)&&Object.hasOwn(s.people,partnerId)&&ownerId!==partnerId,
    'Invalid reliability principal','POLICY_DENIED');
  return clone(ownValue(ownValue(l.reliability,ownerId),partnerId)??null);
}
/** Called only following a verified social event in the same SQLite transaction.
 * The requester has firsthand standing; unrelated NPCs receive no signal. */
export function applyContactCommitmentEvidence(s:DomainStateV2,e:DomainEventV2):void {
  const l=s.socialContacts;
  if(!l||(l.schemaVersion!==4&&(l.schemaVersion!==5&&l.schemaVersion!==6&&l.schemaVersion!==7))||!s.socialCommitments)return;
  if(!['CommitmentFulfilledV2','CommitmentMissedV2','CommitmentCancelledV2'].includes(e.type))return;
  const row=s.socialCommitments.records[(e.payload as {id:string}).id];
  if(!row||row.terminalEventId!==e.eventId)return;
  if(row.status==='CANCELLED'&&row.cancelledBy!==row.promisorId)return;
  if(!['FULFILLED','MISSED','CANCELLED'].includes(row.status))return;
  const ownerId=row.requesterId,partnerId=row.promisorId;
  const owner=(Object.hasOwn(l.reliability,ownerId)?l.reliability[ownerId]:(l.reliability[ownerId]={}));
  const prev=ownValue(owner,partnerId);
  const amount=row.status==='FULFILLED'?12:row.status==='MISSED'?-32:-20;
  owner[partnerId]={ownerId,partnerId,
    confidence:bound((prev?.confidence??0)+amount,-100,100),
    fulfilled:(prev?.fulfilled??0)+(row.status==='FULFILLED'?1:0),
    broken:(prev?.broken??0)+(row.status!=='FULFILLED'?1:0),
    lastOutcome:row.status as DirectedReliabilityV1['lastOutcome'],at:s.simMinute,sourceEventId:e.eventId,
    lastBrokenEventId:row.status==='FULFILLED'?(prev?.lastBrokenEventId??null):e.eventId,
    lastBrokenOutcome:row.status==='FULFILLED'?(prev?.lastBrokenOutcome??null):row.status as 'MISSED'|'CANCELLED'};
}
/** Private, deterministic competing options. Never uses a global reputation,
 * the partner's private traits, or an arbitrary affinity cutoff. */
export function evaluateContactBoundary(s:DomainStateV2,actorId:string,partnerId:string):ContactBoundaryDecisionV1 {
  const l=enabled(s);
  check(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)),'Contact boundaries require contact rule V3+','FEATURE_NOT_ENABLED');
  const relation=ownRelationship(s,actorId,partnerId);
  const stance=ownValue(ownValue(l.boundaries,actorId),partnerId)?.stance??'OPEN';
  const profile=s.personalities.profiles.find(p=>p.personId===actorId)!;
  const socialNeed=s.scheduler.agents[actorId]?.needs.social??60;
  const trace=evaluateContact(s,actorId,partnerId,'INVITE');
  const negative=Object.values(l.records).filter(r=>r.initiatorId===actorId&&r.recipientId===partnerId&&
    ['DECLINED','EXPIRED','INTERRUPTED'].includes(r.status)&&r.terminalEventId===relation?.sourceEventId)
    .sort((a,b)=>b.invitedAt-a.invitedAt)[0];
  const reliability=(l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))?ownValue(ownValue(l.reliability,actorId),partnerId):undefined;
  // A later VERIFIED repair may improve reliability, but cannot erase history.
  // Only a still-negative, directly experienced promise outcome is a withdrawal reason.
  const brokenPromise=!!reliability&&reliability.confidence<0&&reliability.lastBrokenEventId!==null;
  const negativeEvidence=negative?.terminalEventId??(brokenPromise?reliability!.lastBrokenEventId:null);
  const risk=negativeEvidence?Math.max(0,-(relation?.expectation??0))+
    (brokenPromise?Math.max(0,-reliability!.confidence):0):0;
  const withdraw=negativeEvidence?20+3*risk+3*profile.traits.quietPreference:0;
  const reachOut=trace.score+Math.floor((100-socialNeed)/4)+Math.floor((relation?.familiarity??0)/3);
  const wait=20+2*profile.traits.quietPreference;
  const boundary=ownValue(ownValue(l.boundaries,actorId),partnerId);
  const elapsedDays=boundary?Math.floor((s.simMinute-boundary.at)/1440):0;
  const recencyCost=boundary?Math.floor(60/(1+elapsedDays)):0;
  const keepDistance=wait+Math.max(0,-(relation?.expectation??0))*4+recencyCost;
  const choice=stance==='WITHDRAWN'? (reachOut>keepDistance?'REACH_OUT':'WAIT'):
    negativeEvidence&&withdraw>reachOut&&withdraw>wait?'WITHDRAW':'WAIT';
  return {actorId,partnerId,at:s.simMinute,choice,options:{withdraw,reachOut,wait},
    sourceEventId:negativeEvidence??relation?.sourceEventId??null,
    lastOutcome:negative?.status??(brokenPromise?reliability!.lastBrokenOutcome:null),stance};
}
/** At the actor's contact decision tick: either record a meaningful withdrawal
 * or attempt a consent-based reconnection; no hidden relationship reset. */
export function nextContactBoundaryChoice(s:DomainStateV2,actorId:string,contactId:string):Change|null {
  const l=enabled(s);if(l.schemaVersion!==3&&l.schemaVersion!==4&&(l.schemaVersion!==5&&l.schemaVersion!==6&&l.schemaVersion!==7))return null;
  if(!Object.hasOwn(s.scheduler.agents,actorId)||!available(s,actorId)||openFor(s,actorId))return null;
  const candidates=[...new Set([...Object.keys(ownValue(l.relationships,actorId)??{}),
    ...((l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))?Object.keys(ownValue(l.reliability,actorId)??{}):[])])].sort();
  for(const partnerId of candidates){
    const choice=evaluateContactBoundary(s,actorId,partnerId);
    if(choice.choice==='WITHDRAW')return prepareContactAction(s,{type:'ASSESS_CONTACT_BOUNDARY',actorId,partnerId});
    if((l.schemaVersion!==5&&l.schemaVersion!==6&&l.schemaVersion!==7)&&choice.choice==='REACH_OUT'&&coPresent(s,actorId,partnerId)&&!openFor(s,partnerId)&&
       contactBudgetUsed(s)<l.config.maxRecords){
      const last=lastPair(s,actorId,partnerId);
      if(last===null||s.simMinute-last>=l.config.cooldownMinutes)
        return prepareContactAction(s,{type:'RECONNECT_CONTACT',actorId,recipientId:partnerId,contactId});
    }
  }
  return null;
}
/** Replayed canonical private outcome; only the two involved owners can gain
 * an interpretation. Declining is not symmetrical with being declined. */
function updateRelationships(s:DomainStateV2,l:DomainContactStateV2|DomainContactStateV3|DomainContactStateV4|DomainContactStateV5|DomainContactStateV6|DomainContactStateV7,r:DomainContactRecordV1,e:DomainEventV2,at:number):void {
  const outcome=r.status;
  if(!['COMPLETED','DECLINED','EXPIRED','INTERRUPTED'].includes(outcome))return;
  for(const ownerId of [r.initiatorId,r.recipientId]){
    const initiator=ownerId===r.initiatorId;
    // A rejection or silence is experienced by the inviter; the recipient has
    // not learned something equivalent about the inviter's reliability.
    if(!initiator&&(outcome==='DECLINED'||outcome==='EXPIRED'))continue;
    const partnerId=initiator?r.recipientId:r.initiatorId;
    const edges=(Object.hasOwn(l.relationships,ownerId)?l.relationships[ownerId]:(l.relationships[ownerId]={}));
    const prev=ownValue(edges,partnerId);
    const base=prev?projectedRelationship(prev,at,l.config):{
      ownerId,partnerId,familiarity:0,inclination:0,expectation:0,encounters:0,
      lastContactAt:at,lastPositiveAt:null,updatedAt:at,sourceEventId:e.eventId};
    const delta=outcome==='COMPLETED'?
      {fam:6,incl:initiator?5:4,exp:initiator?5:3}:
      outcome==='DECLINED'?{fam:1,incl:-7,exp:-12}:
      outcome==='EXPIRED'?{fam:0,incl:-3,exp:-7}:
      {fam:1,incl:initiator?-3:-1,exp:initiator?-4:-2};
    if((l.schemaVersion===6||l.schemaVersion===7)&&(outcome==='DECLINED'||outcome==='EXPIRED')){
      const tolerance=effectiveDomainProfile(s,ownerId)?.traits.uncertaintyTolerance??5;
      delta.incl-=Math.floor((10-tolerance)/2);
      delta.exp-=10-tolerance;
    }
    edges[partnerId]={...base,familiarity:bound(base.familiarity+delta.fam,0,100),
      inclination:bound(base.inclination+delta.incl,-100,100),
      expectation:bound(base.expectation+delta.exp,-100,100),
      encounters:base.encounters+(outcome==='COMPLETED'?1:0),lastContactAt:at,
      lastPositiveAt:outcome==='COMPLETED'?at:base.lastPositiveAt,updatedAt:at,sourceEventId:e.eventId};
  }
}
function contact(s:DomainStateV2,contactId:string):DomainContactRecordV1{
  const l=enabled(s);
  const r=ownValue(l.records,contactId);
  if(!r)throw new WorldError('UNKNOWN_CONTACT','Unknown contact invitation');
  return r;
}

/** Spatial V4: the same semantic venue is not sufficient for an encounter.
 * Both actors must actually be stationary and within a small local radius.
 * Older contact contracts keep their exact historical co-presence semantics. */
function physicallyNear(s:DomainStateV2,a:string,b:string):boolean{
  if((s.localSpace?.config.schemaVersion??0)<4)return true;
  const x=s.localSpace!.positions[a],y=s.localSpace!.positions[b];
  return !!x?.tile&&!!y?.tile&&!x.goal&&!y.goal&&
    Math.abs(x.tile.x-y.tile.x)+Math.abs(x.tile.y-y.tile.y)<=3&&
    // V9 contacts cannot start/finish through an opaque wall. Other versions
    // retain their historical deterministic semantics and replay hashes.
    (s.localSpace!.config.schemaVersion<9||directSight(s,x.tile,y.tile));
}
function available(s:DomainStateV2,actorId:string):boolean{
  const p=ownValue(s.people,actorId),a=ownValue(s.scheduler.agents,actorId);
  return !!p&&!!a&&!a.transit&&a.activity==='WAIT'&&!contactBusy(s,actorId)&&
    !recoveryProtected(s,actorId,s.simMinute)&&
    ((s.localSpace?.config.schemaVersion??0)<4||!!s.localSpace!.positions[actorId]?.tile&&!s.localSpace!.positions[actorId].goal);
}
function coPresent(s:DomainStateV2,a:string,b:string):boolean{
  return available(s,a)&&available(s,b)&&s.people[a].contextId===s.people[b].contextId&&physicallyNear(s,a,b);
}
function lastPair(s:DomainStateV2,a:string,b:string):number|null {
  const matches=Object.values(s.socialContacts?.records??{}).filter(r=>
    (r.initiatorId===a&&r.recipientId===b||r.initiatorId===b&&r.recipientId===a));
  return matches.length?Math.max(...matches.map(r=>r.endedAt??r.repliedAt??r.invitedAt)):null;
}
function openFor(s:DomainStateV2,actorId:string):boolean {
  return Object.values(s.socialContacts?.records??{}).some(r=>['INVITED','ACCEPTED'].includes(r.status)&&
    (r.initiatorId===actorId||r.recipientId===actorId));
}
function activePair(s:DomainStateV2,a:string,b:string):boolean{
  return Object.values(s.socialContacts?.records??{}).some(r=>
    ['INVITED','ACCEPTED'].includes(r.status)&&
    (r.initiatorId===a&&r.recipientId===b||r.initiatorId===b&&r.recipientId===a));
}
/** Private first-hand evidence only, drawn from canonical bilateral events. */
export function evaluateContact(s:DomainStateV2,actorId:string,partnerId:string,mode:'INVITE'|'REPLY'='REPLY'):ContactEvaluationV1 {
  const cfg=enabled(s).config;
  check(Object.hasOwn(s.people,actorId)&&Object.hasOwn(s.people,partnerId)&&actorId!==partnerId,
    'Actor or contact partner unknown','POLICY_DENIED');
  const routine=routineFor(s,actorId);
  const protectedTime=routine&&dailyPhase(routine,s.simMinute)!=='FREE';
  const a=s.personalities.profiles.find(p=>p.personId===actorId)!;
  // A partner's private interests are NOT known merely because the seed contains them.
  // This is the actor's own generic social-interest motivation, not a claim
  // of shared hobbies. Actual partner preference requires permitted evidence.
  const personalInterests=a.interests.length;
  const energy=s.scheduler.agents[actorId]?.needs.energy??60;
  const social=s.scheduler.agents[actorId]?.needs.social??60;
  const evidence:ContactEvaluationV1['evidence']=[];
  const ownMemory=s.memory?.byNpc[actorId]?.records??[];
  const recent=Object.values(enabled(s).records).filter(r=>
    (r.initiatorId===actorId&&r.recipientId===partnerId||r.initiatorId===partnerId&&r.recipientId===actorId)&&
    r.endedAt!==null&&r.endedAt<=s.simMinute&&s.simMinute-r.endedAt<=43200)
    .sort((x,y)=>(y.endedAt??0)-(x.endedAt??0)||x.id.localeCompare(y.id)).slice(0,12);
  for(const r of recent){
    if(r.status==='COMPLETED'||r.status==='DECLINED'||r.status==='INTERRUPTED'){
      const proof=ownMemory.find(m=>m.sourceEventId===r.terminalEventId&&m.subjectId===partnerId&&
        m.kind==='EPISODE'&&m.knowledgeType==='EXPERIENCED'&&m.status==='CONFIRMED');
      if(!proof)continue; // Pruned/absent memory cannot be reconstructed as personal knowledge.
      const contribution=r.status==='COMPLETED'?12:r.status==='DECLINED'?-20:-8;
      evidence.push({contactId:r.id,eventId:r.terminalEventId!,memoryEventId:proof.memoryEventId,status:r.status,contribution});
    }
  }
  const l=enabled(s);
  const knownPartner=(l.schemaVersion===6||l.schemaVersion===7)?(ownValue(ownValue(l.knownPartnerInterests,actorId),partnerId)??[]):[];
  const shared=knownPartner.filter(tag=>a.interests.includes(tag)).length;
  const disclosedInterest=(l.schemaVersion===6||l.schemaVersion===7)?(knownPartner.length===0?
    Math.min(2,Math.floor(personalInterests/2)):
    shared>0?Math.min(30,shared*12):knownPartner.length>=2?-4:0):Math.min(3,personalInterests)*2;
  const effective=(l.schemaVersion===6||l.schemaVersion===7)?effectiveDomainProfile(s,actorId):null;
  const components={base:30,interest:disclosedInterest,
    personality:2*(effective?.traits.disclosure??a.traits.disclosure)+2*(effective?.traits.initiative??a.traits.initiative)-3*(effective?.traits.quietPreference??a.traits.quietPreference),
    need:Math.floor((70-social)/3)+(energy<20?-30:0),
    history:evidence.reduce((sum,e)=>sum+e.contribution,0)};
  if(cfg.ruleVersion===2||cfg.ruleVersion===3||cfg.ruleVersion===4||(cfg.ruleVersion===5||(cfg.ruleVersion===6||cfg.ruleVersion===7))){
    // This durable, directed summary survives bounded episodic-memory eviction.
    // Do not count those same episodes a second time in the score.
    const relationship=ownRelationship(s,actorId,partnerId);
    components.history=0;
    const contribution=relationship?bound(relationship.inclination+
      Math.trunc(relationship.expectation/2)+Math.trunc(relationship.familiarity/4),-75,75):0;
    const reliability=(cfg.ruleVersion===4||(cfg.ruleVersion===5||(cfg.ruleVersion===6||cfg.ruleVersion===7)))?ownCommitmentReliability(s,actorId,partnerId):null;
    const extended:ContactEvaluationV1['components']={...components,relationship:contribution,
      ...((cfg.ruleVersion===4||(cfg.ruleVersion===5||(cfg.ruleVersion===6||cfg.ruleVersion===7)))?{reliability:Math.trunc((reliability?.confidence??0)/2)}:{})};
    if(cfg.ruleVersion===7&&cfg.meetingPolicy.schemaVersion>=3){
      const own=s.socialContacts?.schemaVersion===7?s.socialContacts.relationshipEvidence[actorId]?.[partnerId]:undefined;
      extended.meetingExperience=Math.trunc((own?.trust??0)/2)+Math.trunc((own?.disposition??0)/2);
    }
    const score=Object.values(extended).reduce((x,y)=>x+y,0);
    const threshold=mode==='INVITE'?cfg.minInviteScore:cfg.minAcceptScore;
    return {actorId,partnerId,at:s.simMinute,score,threshold,components:extended,
      evidence:[],relationship,choice:!protectedTime&&score>=threshold?'ACCEPTED':'DECLINED'};
  }
  const score=Object.values(components).reduce((x,y)=>x+y,0);
  const threshold=mode==='INVITE'?cfg.minInviteScore:cfg.minAcceptScore;
  return {actorId,partnerId,at:s.simMinute,score,threshold,components,evidence,choice:!protectedTime&&score>=threshold?'ACCEPTED':'DECLINED'};
}
export function ownContactHistory(s:DomainStateV2,actorId:string):DomainContactRecordV1[] {
  enabled(s);check(Object.hasOwn(s.people,actorId),'Unknown contact owner','POLICY_DENIED');
  return Object.values(s.socialContacts!.records).filter(r=>r.initiatorId===actorId||r.recipientId===actorId)
    .sort((a,b)=>a.invitedAt-b.invitedAt||a.id.localeCompare(b.id)).map(clone);
}
export function ownContactRelations(s:DomainStateV2,actorId:string){
  enabled(s);check(Object.hasOwn(s.people,actorId),'Unknown contact owner','POLICY_DENIED');
  return Object.keys(s.people).filter(id=>id!==actorId).sort()
    .map(partnerId=>evaluateContact(s,actorId,partnerId,'INVITE'));
}
/** V5 audit of competing contact opportunities. Attention is a soft opportunity
 * cost from the actor's own completed bilateral meetings, not a quota, reputation,
 * or a new invisible state mutation. The scheduler uses this exact ranking. */
export function evaluateContactAttention(s:DomainStateV2,actorId:string):ContactAttentionTraceV1 {
  const ledger=enabled(s);
  check((ledger.schemaVersion===5||(ledger.schemaVersion===6||ledger.schemaVersion===7)),'Contact attention requires rule V5','FEATURE_NOT_ENABLED');
  check(Object.hasOwn(s.people,actorId),'Unknown attention owner','POLICY_DENIED');
  const cfg=ledger.config;
  const after=s.simMinute-cfg.attention.windowMinutes;
  const profile=(ledger.schemaVersion===6||ledger.schemaVersion===7)?effectiveDomainProfile(s,actorId):null;
  const effectiveBalance=(ledger.schemaVersion===6||ledger.schemaVersion===7)?bound(cfg.attention.balanceWeight+
    ((profile?.traits.curiosity??5)-(profile?.traits.persistence??5))*5,0,100):cfg.attention.balanceWeight;
  const allocation=new Map<string,{minutes:number;eventIds:string[]}>();
  for(const r of Object.values(ledger.records)){
    if(r.status!=='COMPLETED'||r.endedAt===null||r.repliedAt===null||r.endedAt<=after||r.endedAt>s.simMinute)continue;
    if(r.initiatorId!==actorId&&r.recipientId!==actorId)continue;
    const partnerId=r.initiatorId===actorId?r.recipientId:r.initiatorId;
    const portion=Math.max(0,Math.min(r.endedAt-r.repliedAt,r.endedAt-Math.max(after,r.repliedAt)));
    if(!portion)continue;
    const current=allocation.get(partnerId)??{minutes:0,eventIds:[]};
    current.minutes+=portion;current.eventIds.push(r.terminalEventId!);
    allocation.set(partnerId,current);
  }
  const totalRecentMinutes=[...allocation.values()].reduce((sum,item)=>sum+item.minutes,0);
  const routine=routineFor(s,actorId);
  const protectedTime=!!routine&&(dailyPhase(routine,s.simMinute)!=='FREE'||
    untilProtected(routine,s.simMinute)<=cfg.durationMinutes+(s.socialVisits?.config.intervalMinutes??0));
  const blocked=protectedTime||!available(s,actorId)||openFor(s,actorId)||
    contactBudgetUsed(s)>=cfg.maxRecords||
    s.scheduler.agents[actorId].needs.social>cfg.needThreshold;
  const options:ContactAttentionOptionV1[]=[];
  if(!blocked)for(const partnerId of Object.keys(s.people).filter(p=>p!==actorId&&
    s.people[p].contextId===s.people[actorId].contextId).sort()){
    const row=allocation.get(partnerId);
    const minutes=row?.minutes??0;
    const attentionCost=totalRecentMinutes?Math.floor(effectiveBalance*minutes/totalRecentMinutes):0;
    let exclusion:ContactAttentionOptionV1['exclusion']=null;
    if(!coPresent(s,actorId,partnerId)||openFor(s,partnerId)||activePair(s,actorId,partnerId))exclusion='BUSY';
    else {const last=lastPair(s,actorId,partnerId);
      if(last!==null&&s.simMinute-last<cfg.cooldownMinutes)exclusion='COOLDOWN';}
    let purpose:'ORDINARY'|'RECONNECT'='ORDINARY';
    let baseScore:number|null=null;
    const boundary=ownContactBoundary(s,actorId,partnerId);
    if(!exclusion&&boundary?.stance==='WITHDRAWN'){
      const decision=evaluateContactBoundary(s,actorId,partnerId);
      if(decision.choice==='REACH_OUT'){
        purpose='RECONNECT';baseScore=decision.options.reachOut;
      }else exclusion='WITHDRAWN';
    }else if(!exclusion){
      const evaluation=evaluateContact(s,actorId,partnerId,'INVITE');
      baseScore=evaluation.score;
      if(evaluation.choice==='DECLINED')exclusion='BELOW_THRESHOLD';
    }
    options.push({partnerId,purpose,eligible:exclusion===null,exclusion,
      baseScore,recentMinutes:minutes,attentionCost,
      finalScore:baseScore===null?null:baseScore-attentionCost,
      supportingEventIds:[...(row?.eventIds??[])]});
  }
  const ordered=options.filter(x=>x.eligible).sort((a,b)=>b.finalScore!-a.finalScore!||
    a.partnerId.localeCompare(b.partnerId));
  return {actorId,at:s.simMinute,chosenPartnerId:ordered[0]?.partnerId??null,
    chosenPurpose:ordered[0]?.purpose??null,windowMinutes:cfg.attention.windowMinutes,balanceWeight:effectiveBalance,
    totalRecentMinutes,options};
}
export function nextContactInvitation(s:DomainStateV2,actorId:string,contactId:string):Change|null{
  const cfg=enabled(s).config;
  const routine=routineFor(s,actorId);
  if(routine&&(dailyPhase(routine,s.simMinute)!=='FREE'||
    untilProtected(routine,s.simMinute)<=cfg.durationMinutes+(s.socialVisits?.config.intervalMinutes??0)))return null;
  if(!cfg.enabled||!available(s,actorId)||openFor(s,actorId)||contactBudgetUsed(s)>=cfg.maxRecords||
      s.scheduler.agents[actorId].needs.social>cfg.needThreshold)return null;
  if((cfg.ruleVersion===5||(cfg.ruleVersion===6||cfg.ruleVersion===7))){
    const trace=evaluateContactAttention(s,actorId);
    const selected=trace.chosenPartnerId;
    return selected?prepareContactAction(s,{type:trace.chosenPurpose==='RECONNECT'?'RECONNECT_CONTACT':'INVITE_CONTACT',
      actorId,recipientId:selected,contactId}):null;
  }
  const candidates=Object.keys(s.people).filter(p=>p!==actorId&&coPresent(s,actorId,p)&&
    !openFor(s,p)&&!activePair(s,actorId,p)&&
    (lV3(s)?ownContactBoundary(s,actorId,p)?.stance!=='WITHDRAWN':true)&&
    (lastPair(s,actorId,p)===null||s.simMinute-lastPair(s,actorId,p)!>=cfg.cooldownMinutes))
    .map(partnerId=>evaluateContact(s,actorId,partnerId,'INVITE'))
    .filter(x=>x.choice==='ACCEPTED').sort((a,b)=>b.score-a.score||a.partnerId.localeCompare(b.partnerId));
  if(!candidates.length)return null;
  return prepareContactAction(s,{type:'INVITE_CONTACT',actorId,recipientId:candidates[0].partnerId,contactId});
}
const lV3=(s:DomainStateV2):boolean=>s.socialContacts?.schemaVersion===3||s.socialContacts?.schemaVersion===4||(s.socialContacts?.schemaVersion===5||(s.socialContacts?.schemaVersion===6||s.socialContacts?.schemaVersion===7));
export function prepareContactAction(s:DomainStateV2,a:DomainContactAction):Change {
  const cfg=enabled(s).config;
  if(a.type==='ARCHIVE_CONTACTS'){
    check(Object.keys(a).length===2&&a.actorId==='world'&&s.socialContacts?.schemaVersion===3,
      'Only the trusted host may archive V3 terminal contacts','CONTACT_ARCHIVE_DENIED');
    const ledger=s.socialContacts;
    check(Object.keys(ledger.records).length>=Math.min(192,Math.max(8,cfg.maxRecords-16)),
      'Contact archive not yet needed','CONTACT_ARCHIVE_NOT_READY');
    const pair=(r:DomainContactRecordV1)=>[r.initiatorId,r.recipientId].sort().join(':');
    const terminal=Object.values(ledger.records).filter(r=>!['INVITED','ACCEPTED'].includes(r.status))
      .sort((a,b)=>b.invitedAt-a.invitedAt||a.id.localeCompare(b.id));
    // Preserve the newest eight per unordered pair. This keeps cooldown and
    // recent personal evidence available to the current V3 decision policy.
    const seen=new Map<string,number>();const removable:DomainContactRecordV1[]=[];
    for(const row of terminal){const key=pair(row),n=seen.get(key)??0;seen.set(key,n+1);
      if(n>=8)removable.push(row);}
    const ids=removable.sort((a,b)=>a.invitedAt-b.invitedAt||a.id.localeCompare(b.id))
      .slice(0,64).map(r=>r.id);
    check(ids.length>0,'No terminal contacts are eligible','CONTACT_ARCHIVE_NOT_READY');
    return {type:'ContactHistoryArchivedV1',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{ids}};
  }
  check(rec(a)&&id(a.actorId)&&Object.hasOwn(s.people,a.actorId),'Invalid contact actor','POLICY_DENIED');
  if(a.type==='ASSESS_CONTACT_BOUNDARY'){
    check(lV3(s)&&fields(a,['type','actorId','partnerId'])&&id(a.partnerId),
      'Boundary choice requires contact rule V3','INVALID_CONTACT');
    const choice=evaluateContactBoundary(s,a.actorId,a.partnerId);
    check(choice.choice==='WITHDRAW'&&choice.sourceEventId!==null,
      'No verified reason to withdraw','CONTACT_NO_CHANGE');
    return {type:'ContactBoundaryChangedV2',actorId:a.actorId,affectedIds:[a.actorId],visibility:'PRIVATE',
      payload:{contractVersion:1,ownerId:a.actorId,partnerId:a.partnerId,stance:'WITHDRAWN',
        sourceEventId:choice.sourceEventId,decision:choice,
        ...((s.socialContacts?.schemaVersion===4||(s.socialContacts?.schemaVersion===5||(s.socialContacts?.schemaVersion===6||s.socialContacts?.schemaVersion===7)))?{reason:choice.lastOutcome==='MISSED'||choice.lastOutcome==='CANCELLED'?'BROKEN_PROMISE':'REJECTION'}:{})}};
  }
  if(a.type==='RECONNECT_CONTACT'){
    check(lV3(s)&&fields(a,['type','actorId','recipientId','contactId'])&&id(a.recipientId)&&
      id(a.contactId)&&Object.hasOwn(s.people,a.recipientId)&&a.actorId!==a.recipientId,
      'Reconnection requires contact rule V3','INVALID_CONTACT');
    check(ownContactBoundary(s,a.actorId,a.recipientId)?.stance==='WITHDRAWN',
      'Only a withdrawn person can request reconnection','CONTACT_NO_CHANGE');
    check(s.scheduler.enabled&&contactBudgetUsed(s)<cfg.maxRecords&&
      !Object.hasOwn(s.socialContacts!.records,a.contactId)&&
      !(s.socialContacts?.schemaVersion===3&&s.socialContacts.archived?.ids.includes(a.contactId)),'Contact record budget/ID used','CONTACT_LIMIT');
    check(coPresent(s,a.actorId,a.recipientId)&&!openFor(s,a.actorId)&&!openFor(s,a.recipientId),
      'Both participants must be available','CONTACT_BUSY');
    const last=lastPair(s,a.actorId,a.recipientId);
    check(last===null||s.simMinute-last>=cfg.cooldownMinutes,'Pair cooling down','CONTACT_COOLDOWN');
    return {type:'ContactInvitedV2',actorId:a.actorId,affectedIds:[a.actorId,a.recipientId],visibility:'PRIVATE',
      payload:{contractVersion:2,id:a.contactId,initiatorId:a.actorId,recipientId:a.recipientId,
        contextId:s.people[a.actorId].contextId,purpose:'RECONNECT'}};
  }
  if(a.type==='INVITE_CONTACT'){
    check(fields(a,['type','actorId','contactId','recipientId'])&&id(a.contactId)&&id(a.recipientId)&&
      a.actorId!==a.recipientId&&Object.hasOwn(s.people,a.recipientId),'Invalid contact invitation');
    check(s.scheduler.enabled&&contactBudgetUsed(s)<cfg.maxRecords&&
      !Object.hasOwn(s.socialContacts!.records,a.contactId)&&
      !(s.socialContacts?.schemaVersion===3&&s.socialContacts.archived?.ids.includes(a.contactId)),'Contact record budget/ID used','CONTACT_LIMIT');
    check(coPresent(s,a.actorId,a.recipientId)&&!openFor(s,a.actorId)&&!openFor(s,a.recipientId),
      'Both participants must be available','CONTACT_BUSY');
    if(lV3(s))check(ownContactBoundary(s,a.actorId,a.recipientId)?.stance!=='WITHDRAWN',
      'Withdrawal requires a reconnection invitation','CONTACT_BOUNDARY');
    const last=lastPair(s,a.actorId,a.recipientId);
    check(last===null||s.simMinute-last>=cfg.cooldownMinutes,'Contact pair cooling down','CONTACT_COOLDOWN');
    return {type:'ContactInvitedV2',actorId:a.actorId,affectedIds:[a.actorId,a.recipientId],visibility:'PRIVATE',
      payload:{contractVersion:1,id:a.contactId,initiatorId:a.actorId,recipientId:a.recipientId,
        contextId:s.people[a.actorId].contextId}};
  }
  check(a.type==='RESPOND_CONTACT'||a.type==='DECIDE_CONTACT','Unsupported contact action');
  const r=contact(s,a.contactId);
  check(a.actorId===r.recipientId&&r.status==='INVITED'&&s.simMinute<=r.invitedAt+cfg.responseWindowMinutes,
    'Only recipient may answer an open contact','POLICY_DENIED');
  check(a.type==='DECIDE_CONTACT'?fields(a,['type','actorId','contactId']):
    fields(a,['type','actorId','contactId','response'])&&['ACCEPTED','DECLINED'].includes(a.response),
    'Invalid contact response');
  const response=a.type==='DECIDE_CONTACT'?
    lV3(s)&&ownContactBoundary(s,a.actorId,r.initiatorId)?.stance==='WITHDRAWN'&&r.purpose!=='RECONNECT'?
      'DECLINED':evaluateContact(s,a.actorId,r.initiatorId).choice:a.response;
  if(lV3(s)&&ownContactBoundary(s,r.recipientId,r.initiatorId)?.stance==='WITHDRAWN')
    check(response==='DECLINED'||r.purpose==='RECONNECT',
      'Active withdrawal cannot be bypassed by ordinary invitation','CONTACT_BOUNDARY');
  check(response==='DECLINED'||coPresent(s,r.initiatorId,r.recipientId),
    'Cannot accept when participants are separated or occupied','CONTACT_BUSY');
  return {type:'ContactRespondedV2',actorId:a.actorId,affectedIds:[r.initiatorId,r.recipientId],visibility:'PRIVATE',
    payload:{contractVersion:1,id:r.id,response}};
}
export function nextContactClosing(s:DomainStateV2,contactId:string,kind:'CONTACT_FINISH'|'CONTACT_EXPIRE'):
  Change|null {
  const r=contact(s,contactId),cfg=enabled(s).config;
  if(kind==='CONTACT_FINISH'){
    if(r.status!=='ACCEPTED')return null;
    const success=s.people[r.initiatorId].contextId===r.contextId&&s.people[r.recipientId].contextId===r.contextId&&
      coPresentIgnoringContact(s,r.initiatorId,r.recipientId);
    return {type:success?'ContactCompletedV2':'ContactInterruptedV2',actorId:null,
      affectedIds:[r.initiatorId,r.recipientId],visibility:'PRIVATE',payload:{contractVersion:1,id:r.id}};
  }
  if(r.status!=='INVITED')return null;
  check(s.simMinute===r.invitedAt+cfg.responseWindowMinutes+1,'Invalid expiry clock');
  return {type:'ContactExpiredV2',actorId:null,affectedIds:[r.initiatorId,r.recipientId],visibility:'PRIVATE',
    payload:{contractVersion:1,id:r.id}};
}
function coPresentIgnoringContact(s:DomainStateV2,a:string,b:string){
  return s.people[a].contextId===s.people[b].contextId&&physicallyNear(s,a,b)&&
    [a,b].every(id=>{const x=s.scheduler.agents[id];return x&&!x.transit&&x.activity==='WAIT';});
}
function scheduleNextSeek(s:DomainStateV2,personId:string):void {
  const l=enabled(s),nextAt=s.simMinute+l.config.intervalMinutes;
  if(keepContactSeek(s)&&safe(nextAt,0,Number.MAX_SAFE_INTEGER-1440))
    s.queue.push({id:s.scheduler.nextTaskId++,at:nextAt,priority:4,personId,kind:'CONTACT_SEEK'});
}
export function applyContactChange(s:DomainStateV2,e:DomainEventV2):void {
  const l=enabled(s),p=e.payload as Record<string,any>;
  if(e.type==='ContactHistoryArchivedV1'){
    check(l.schemaVersion===3&&Array.isArray(p.ids),'Invalid contact archive');
    for(const id of p.ids)delete l.records[id];
    const previous=l.archived??{count:0,ids:[]};
    l.archived={count:previous.count+p.ids.length,ids:[...previous.ids,...p.ids]};
    // A legacy household can arrive at its old lifetime cap with no seek task
    // left in the queue. Restoring room in the ledger must also restore a
    // future opportunity; otherwise compaction would not restart social life.
    for(const personId of Object.keys(s.people).sort()){
      if(s.queue.some(t=>t.kind==='CONTACT_SEEK'&&t.personId===personId))continue;
      const at=s.simMinute+l.config.intervalMinutes;
      if(safe(at,0,Number.MAX_SAFE_INTEGER-1440))
        s.queue.push({id:s.scheduler.nextTaskId++,at,priority:4,personId,kind:'CONTACT_SEEK'});
    }
    s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
    return;
  }
  if(e.type==='ContactBoundaryChangedV2'){
    check(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)),'Boundaries require contact V3+');
    const before=ownValue(ownValue(l.boundaries,p.ownerId),p.partnerId);
    check(before?.stance!=='WITHDRAWN','Boundary already active');
    if(p.taskId!==undefined){
      check(s.queue[0]?.id===p.taskId,'Boundary has no matching task');
      s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
      scheduleNextSeek(s,p.ownerId);
    }
    const owner=(Object.hasOwn(l.boundaries,p.ownerId)?l.boundaries[p.ownerId]:(l.boundaries[p.ownerId]={}));
    owner[p.partnerId]={ownerId:p.ownerId,partnerId:p.partnerId,stance:'WITHDRAWN',at:s.simMinute,
      sourceEventId:p.sourceEventId,decisionEventId:e.eventId,
      reason:(l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))?p.reason:'REJECTION'};
    s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
    return;
  }
  if(p.taskId!==undefined){
    check(s.queue[0]?.id===p.taskId,'Contact event not matched to queue task','INVALID_CONTACT');
    s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
    if(e.type==='ContactInvitedV2'&&s.socialContacts&&(lifetimeMode(s)||contactBudgetUsed(s)+1<s.socialContacts.config.maxRecords)){
      const nextAt=p.at+s.socialContacts.config.intervalMinutes;
      if(safe(nextAt,0,Number.MAX_SAFE_INTEGER-1440))s.queue.push({id:s.scheduler.nextTaskId++,at:nextAt,
        priority:4,personId:p.initiatorId,kind:'CONTACT_SEEK'});
    }
  }
  if(e.type==='ContactInvitedV2'){
    l.records[p.id]={id:p.id,initiatorId:p.initiatorId,recipientId:p.recipientId,contextId:p.contextId,
      status:'INVITED',invitedAt:s.simMinute,repliedAt:null,endedAt:null,
      invitationEventId:e.eventId,responseEventId:null,terminalEventId:null,
      ...(p.purpose==='RECONNECT'?{purpose:'RECONNECT' as const}:{})};
    s.queue.push({id:s.scheduler.nextTaskId++,at:s.simMinute+l.config.responseWindowMinutes+1,priority:2,
      personId:p.recipientId,kind:'CONTACT_EXPIRE',contactId:p.id});
    if(l.config.autoRespond)s.queue.push({id:s.scheduler.nextTaskId++,at:s.simMinute+1,priority:3,
      personId:p.recipientId,kind:'CONTACT_REPLY',contactId:p.id});
  }else{
    const r=ownValue(l.records,p.id);check(r,'Unknown contact event subject','INVALID_CONTACT');
    if(e.type==='ContactRespondedV2'){
      r.status=p.response;r.repliedAt=s.simMinute;r.responseEventId=e.eventId;
      if(p.response==='ACCEPTED')s.queue.push({id:s.scheduler.nextTaskId++,at:s.simMinute+l.config.durationMinutes,
        priority:1,personId:r.initiatorId,kind:'CONTACT_FINISH',contactId:r.id});
      else {r.endedAt=s.simMinute;r.terminalEventId=e.eventId;}
    }else{
      r.status=e.type==='ContactCompletedV2'?'COMPLETED':e.type==='ContactInterruptedV2'?'INTERRUPTED':'EXPIRED';
      r.endedAt=s.simMinute;r.terminalEventId=e.eventId;
      if(r.status==='COMPLETED')for(const actor of [r.initiatorId,r.recipientId]){
        const needs=s.scheduler.agents[actor]?.needs;
        if(!needs)continue;
        if((l.schemaVersion===6||l.schemaVersion===7)){
          const t=effectiveDomainProfile(s,actor)!.traits;
          const socialGain=bound(15+t.disclosure*2-t.quietPreference,8,35);
          const exhausted=t.quietPreference>=7&&needs.energy<35;
          needs.social=bound(needs.social+socialGain,0,100);
          needs.stress=bound(needs.stress+(exhausted?2:-Math.max(1,6-Math.floor(t.quietPreference/2))),0,100);
          if(exhausted)needs.energy=bound(needs.energy-4,0,100);
        }else {needs.social=Math.min(100,needs.social+25);needs.stress=Math.max(0,needs.stress-4);}
      }
    }
  }
  if((l.schemaVersion===2||l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))&&['ContactRespondedV2','ContactCompletedV2','ContactInterruptedV2','ContactExpiredV2'].includes(e.type)){
    const record=l.records[p.id];
    updateRelationships(s,l,record,e,s.simMinute);
    if(l.schemaVersion===7&&l.config.meetingPolicy.schemaVersion>=3&&
       e.type==='ContactCompletedV2'&&record.purpose==='RECONNECT')
      applyMeetingReconnection(s,e,record);
    if((l.schemaVersion===6||l.schemaVersion===7)&&e.type==='ContactCompletedV2'){
      // Disclosure is a deterministic consequence of a completed, bilateral meeting.
      // Never expose the partner's full interests before this verified event.
      for(const [ownerId,partnerId] of [[record.initiatorId,record.recipientId],[record.recipientId,record.initiatorId]]){
        const partner=effectiveDomainProfile(s,partnerId);
        if(!partner?.interests.length)continue;
        const encounters=ownValue(ownValue(l.relationships,ownerId),partnerId)?.encounters??0;
        const quota=partner.traits.disclosure<=2?(encounters>=2?1:0):1+Math.floor(partner.traits.disclosure/4);
        if(quota<=0)continue;
        const owners=Object.hasOwn(l.knownPartnerInterests,ownerId)?l.knownPartnerInterests[ownerId]:
          (l.knownPartnerInterests[ownerId]={});
        const known=ownValue(owners,partnerId)??[];
        const remaining=partner.interests.filter(tag=>!known.includes(tag));
        let h=(2166136261^s.rng.generation)>>>0;
        for(const ch of `${e.eventId}:${ownerId}`)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;
        const out=[...known],pool=[...remaining];
        for(let i=0;i<quota&&pool.length;i++){
          const index=h%pool.length;out.push(pool.splice(index,1)[0]);
          h=(Math.imul(h,1664525)+1013904223)>>>0;
        }
        owners[partnerId]=out.sort().slice(0,24);
      }
    }
    if((l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))&&e.type==='ContactCompletedV2'&&record.purpose==='RECONNECT'){
      // Reconciliation is meaningful only AFTER mutually accepted time together.
      // Prior directed history is preserved; no affinity reset and no global claim.
      for(const ownerId of [record.initiatorId,record.recipientId]){
        const partnerId=ownerId===record.initiatorId?record.recipientId:record.initiatorId;
        if(ownValue(ownValue(l.boundaries,ownerId),partnerId)?.stance==='WITHDRAWN')
          l.boundaries[ownerId][partnerId]={ownerId,partnerId,stance:'OPEN',at:s.simMinute,
            sourceEventId:e.eventId,decisionEventId:e.eventId,reason:'RECONNECTION'};
      }
    }
  }
  s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
}
export function validateContactState(s:DomainStateV2, configurationAlreadyChecked=false):void {
  if(!s.socialContacts)return;
  const l=s.socialContacts;if(!configurationAlreadyChecked)validateContactConfig(l.config,Object.values(s.people));
  check((l.schemaVersion===1&&l.config.ruleVersion===1&&fields(l,['schemaVersion','config','records'])||
    l.schemaVersion===2&&l.config.ruleVersion===2&&fields(l,['schemaVersion','config','records','relationships'])||
    l.schemaVersion===3&&l.config.ruleVersion===3&&fields(l,['schemaVersion','config','records','relationships','boundaries','archived'])||
    l.schemaVersion===4&&l.config.ruleVersion===4&&fields(l,['schemaVersion','config','records','relationships','boundaries','reliability'])||
    l.schemaVersion===5&&l.config.ruleVersion===5&&fields(l,['schemaVersion','config','records','relationships','boundaries','reliability'])||
    l.schemaVersion===6&&l.config.ruleVersion===6&&fields(l,['schemaVersion','config','records','relationships','boundaries','reliability','knownPartnerInterests'])||
    l.schemaVersion===7&&l.config.ruleVersion===7&&fields(l,['schemaVersion','config','records','relationships','boundaries','reliability','knownPartnerInterests','meetings','relationshipEvidence']))&&
    rec(l.records)&&contactBudgetUsed(s)<=l.config.maxRecords,'Invalid contact ledger');
  if(l.schemaVersion===3&&l.archived!==undefined){
    const a=l.archived;
    check(rec(a)&&fields(a,['count','ids'])&&safe(a.count,0)&&Array.isArray(a.ids)&&
      a.ids.length===a.count&&new Set(a.ids).size===a.ids.length&&
      a.ids.every(v=>id(v)&&!Object.hasOwn(l.records,v)),'Invalid contact archive ledger');
  }
  if(l.schemaVersion===2||l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))){
    check(rec(l.relationships)&&Object.keys(l.relationships).length<=Object.keys(s.people).length,'Invalid relationship ledger');
    for(const [ownerId,edges] of Object.entries(l.relationships)){
      check(Object.hasOwn(s.people,ownerId)&&rec(edges)&&Object.keys(edges).length<Object.keys(s.people).length,
        'Invalid relationship owner');
      for(const [partnerId,e] of Object.entries(edges))check(Object.hasOwn(s.people,partnerId)&&partnerId!==ownerId&&
        rec(e)&&fields(e,['ownerId','partnerId','familiarity','inclination','expectation','encounters','lastContactAt',
          'lastPositiveAt','updatedAt','sourceEventId'])&&e.ownerId===ownerId&&e.partnerId===partnerId&&
        safe(e.familiarity,0,100)&&safe(e.inclination,-100,100)&&safe(e.expectation,-100,100)&&
        safe(e.encounters,0,lifetimeMode(s)||l.schemaVersion===3&&!!l.archived?Number.MAX_SAFE_INTEGER:l.config.maxRecords)&&safe(e.lastContactAt,0,s.simMinute)&&
        safe(e.updatedAt,0,s.simMinute)&&e.updatedAt===e.lastContactAt&&
        (e.lastPositiveAt===null||safe(e.lastPositiveAt,0,e.lastContactAt))&&
        typeof e.sourceEventId==='string'&&e.sourceEventId.length>0,'Invalid directed relationship');
    }
  }
  if(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))){
    check(rec(l.boundaries)&&Object.keys(l.boundaries).length<=Object.keys(s.people).length,'Invalid boundary map');
    for(const [ownerId,edges] of Object.entries(l.boundaries)){
      check(Object.hasOwn(s.people,ownerId)&&rec(edges)&&Object.keys(edges).length<Object.keys(s.people).length,'Invalid boundary owner');
      for(const [partnerId,b] of Object.entries(edges))check(Object.hasOwn(s.people,partnerId)&&partnerId!==ownerId&&
        rec(b)&&fields(b,['ownerId','partnerId','stance','at','sourceEventId','decisionEventId','reason'])&&
        b.ownerId===ownerId&&b.partnerId===partnerId&&['WITHDRAWN','OPEN'].includes(b.stance)&&
        safe(b.at,0,s.simMinute)&&typeof b.sourceEventId==='string'&&typeof b.decisionEventId==='string'&&
        (b.stance==='WITHDRAWN'?b.reason==='REJECTION'||(l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))&&(b.reason==='BROKEN_PROMISE'||l.schemaVersion===7&&l.config.meetingPolicy.schemaVersion>=3&&b.reason==='UNFULFILLED_MEETINGS'):b.reason==='RECONNECTION')&&
        (!!ownValue(ownValue(l.relationships,ownerId),partnerId)||(l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))&&!!ownValue(ownValue(l.reliability,ownerId),partnerId)),'Invalid directed boundary');
    }
  }
  if(l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))){
    check(rec(l.reliability)&&Object.keys(l.reliability).length<=Object.keys(s.people).length,'Invalid reliability ledger');
    for(const [ownerId,edges] of Object.entries(l.reliability)){
      check(Object.hasOwn(s.people,ownerId)&&rec(edges)&&Object.keys(edges).length<Object.keys(s.people).length,'Invalid reliability owner');
      for(const [partnerId,v] of Object.entries(edges)){
        const proof=Object.values(s.socialCommitments?.records??{}).find(r=>r.terminalEventId===v.sourceEventId&&
          r.requesterId===ownerId&&r.promisorId===partnerId&&r.status===v.lastOutcome&&
          (r.status!=='CANCELLED'||r.cancelledBy===r.promisorId));
        const breach=v.lastBrokenEventId===null?null:Object.values(s.socialCommitments?.records??{}).find(r=>
          r.terminalEventId===v.lastBrokenEventId&&r.requesterId===ownerId&&r.promisorId===partnerId&&
          (r.status==='MISSED'||r.status==='CANCELLED'&&r.cancelledBy===r.promisorId)&&r.status===v.lastBrokenOutcome);
        check(partnerId!==ownerId&&Object.hasOwn(s.people,partnerId)&&rec(v)&&
          fields(v,['ownerId','partnerId','confidence','fulfilled','broken','lastOutcome','at','sourceEventId','lastBrokenEventId','lastBrokenOutcome'])&&
          v.ownerId===ownerId&&v.partnerId===partnerId&&safe(v.confidence,-100,100)&&
          safe(v.fulfilled,0,s.socialCommitments!.config.maxRecords)&&safe(v.broken,0,s.socialCommitments!.config.maxRecords)&&
          v.fulfilled+v.broken<=s.socialCommitments!.config.maxRecords&&safe(v.at,0,s.simMinute)&&
          !!proof&&proof.terminalAt===v.at&&
          (v.lastBrokenEventId===null?v.lastBrokenOutcome===null&&v.broken===0:!!breach),'Invalid directed reliability');
      }
    }
  }
  if((l.schemaVersion===6||l.schemaVersion===7)){
    check(rec(l.knownPartnerInterests)&&Object.keys(l.knownPartnerInterests).length<=Object.keys(s.people).length,
      'Invalid disclosed-interest owners');
    for(const [ownerId,partners] of Object.entries(l.knownPartnerInterests)){
      check(Object.hasOwn(s.people,ownerId)&&rec(partners)&&Object.keys(partners).length<Object.keys(s.people).length,
        'Invalid private interest owner');
      for(const [partnerId,interests] of Object.entries(partners)){
        const profile=s.personalities.profiles.find(p=>p.personId===partnerId);
        check(!!profile&&partnerId!==ownerId&&Array.isArray(interests)&&interests.length<=24&&
          interests.every((tag,i)=>typeof tag==='string'&&profile.interests.includes(tag)&&
            (i===0||interests[i-1]<tag))&&
          (ownValue(ownValue(l.relationships,ownerId),partnerId)?.encounters??0)>0,
          'Disclosed interests require witnessed bilateral meetings');
      }
    }
  }
  for(const [key,r] of Object.entries(l.records)){
    check(rec(r)&&fields(r,['id','initiatorId','recipientId','contextId','status','invitedAt','repliedAt','endedAt',
      'invitationEventId','responseEventId','terminalEventId',...(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7))?['purpose']:[])])&&r.id===key&&id(key)&&
      Object.hasOwn(s.people,r.initiatorId)&&Object.hasOwn(s.people,r.recipientId)&&r.initiatorId!==r.recipientId&&
      Object.hasOwn(s.contexts,r.contextId)&&['INVITED','ACCEPTED','DECLINED','EXPIRED','COMPLETED','INTERRUPTED'].includes(r.status)&&
      safe(r.invitedAt,0,s.simMinute)&&typeof r.invitationEventId==='string'&&(r.purpose===undefined||(l.schemaVersion===3||l.schemaVersion===4||(l.schemaVersion===5||(l.schemaVersion===6||l.schemaVersion===7)))&&r.purpose==='RECONNECT')&&
      (r.repliedAt===null||safe(r.repliedAt,r.invitedAt,s.simMinute))&&
      (r.endedAt===null||safe(r.endedAt,r.invitedAt,s.simMinute))&&
      (r.responseEventId===null||typeof r.responseEventId==='string')&&
      (r.terminalEventId===null||typeof r.terminalEventId==='string')&&
      (r.status==='INVITED'?r.repliedAt===null&&r.endedAt===null:
       r.status==='ACCEPTED'?r.repliedAt!==null&&r.endedAt===null:
       r.status==='EXPIRED'?r.repliedAt===null&&r.endedAt!==null:
       r.repliedAt!==null&&r.endedAt!==null),'Invalid contact record');
  }
  if(l.schemaVersion===7)validateMeetingState(s,l);
  for(const actor of Object.keys(s.people))check(Object.values(l.records).filter(r=>r.status==='ACCEPTED'&&
    (r.initiatorId===actor||r.recipientId===actor)).length<=1,'Multiple simultaneous contacts','INVALID_CONTACT');
}
