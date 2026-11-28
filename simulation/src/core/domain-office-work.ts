import {isKnownResident} from './domain-emigration.js';
/** M3c – opt-in, event-sourced office workstation leases.
 * Canonical WorldStore controls who owns a station and whether work minutes
 * happened. External artifact generation remains a separate, non-publisher tool.
 * Historical worlds with no officeWork field are unchanged.
 */
import type {DomainStateV2} from './domain-v2.js';
import type {Change} from './types.js';
import {WorldError} from './types.js';
import {clone} from './canonical.js';
import {founderHasMandate} from './domain-founder-authority.js';
import type {FounderScope} from './domain-founder-authority.js';

export type AdminCaseKind='PERMIT'|'FINANCE'|'URBAN_PLANNING'|'GENERAL';
export type AdminCaseStatus='RECEIVED'|'REVIEW'|'APPROVED'|'REJECTED'|'DEFERRED'|'EXECUTED'|'CLOSED';
export interface AdminCaseV1 {
 id:string;kind:AdminCaseKind;summary:string;openedById:string;openedAt:number;
 status:AdminCaseStatus;updatedAt:number;updatedById:string;decidedById:string|null;note:string|null;
}
export interface OfficeWorkLeaseV1 {
 orderId:string; personId:string;stage:'QUEUED'|'DRAFTED';stationId:string;
 requiredMinutes:number;confirmedMinutes:number;lastConfirmedMinute:number|null;
 status:'RESERVED'|'WORKING';
}
export interface OfficeWorkStateV1 {schemaVersion:1;leases:Record<string,OfficeWorkLeaseV1>;cases?:Record<string,AdminCaseV1>}
export type OfficeWorkAction =
 |{type:'OFFICE_WORK_RESERVE';actorId:'world';orderId:string;personId:string;stage:'QUEUED'|'DRAFTED';stationId:string;requiredMinutes:number}
 |{type:'OFFICE_WORK_OBSERVE';actorId:'world';orderId:string;personId:string}
 |{type:'OFFICE_WORK_RELEASE';actorId:'world';orderId:string;personId:string;outcome:'COMPLETE'|'ABORT'}
 |{type:'OFFICE_CASE_OPEN';actorId:string;caseId:string;kind:AdminCaseKind;summary:string}
 |{type:'OFFICE_CASE_TRANSITION';actorId:string;caseId:string;toStatus:AdminCaseStatus;note?:string};
const fail=(code:string):never=>{throw new WorldError(code,code)};
const valid=(ok:unknown,code:string):void=>{if(!ok)fail(code)};
const id=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{1,79}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const orderId=(x:unknown):x is string=>typeof x==='string'&&/^job-[a-f0-9-]{36}$/.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max;
const stationFor=(s:DomainStateV2,id:string)=>s.localSpace?.config.autonomy?.landmarks.find(l=>l.id===id);
const noExtra=(obj:object,fields:string[])=>Object.keys(obj).every(k=>fields.includes(k))&&Object.keys(obj).length===fields.length;
const CASE_ID=(x:unknown):x is string=>typeof x==='string'&&/^[a-z][a-z0-9_-]{3,63}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const SAFE_TEXT=(x:unknown,max=160):x is string=>typeof x==='string'&&x.length>=4&&x.length<=max&&x.trim()===x&&!/[\x00-\x1f\x7f<>]/.test(x);
const CASE_KINDS:readonly AdminCaseKind[]=['PERMIT','FINANCE','URBAN_PLANNING','GENERAL'];
const CASE_STATUSES:readonly AdminCaseStatus[]=['RECEIVED','REVIEW','APPROVED','REJECTED','DEFERRED','EXECUTED','CLOSED'];
const CASE_TRANSITIONS:Readonly<Record<AdminCaseStatus,readonly AdminCaseStatus[]>>=Object.freeze({
 RECEIVED:['REVIEW','DEFERRED'],
 DEFERRED:['REVIEW','CLOSED'],
 REVIEW:['APPROVED','REJECTED','DEFERRED'],
 APPROVED:['EXECUTED','CLOSED'],
 REJECTED:['CLOSED'],
 EXECUTED:['CLOSED'],
 CLOSED:[]
});
const CASE_DECISION_SCOPE:Readonly<Record<AdminCaseKind,FounderScope>>=Object.freeze({
 PERMIT:'PROCUREMENT',FINANCE:'FINANCE',URBAN_PLANNING:'URBAN_PLANNING',GENERAL:'PROCUREMENT'
});

export function prepareOfficeWorkAction(s:DomainStateV2,a:OfficeWorkAction):Change {
 if(a.type==='OFFICE_CASE_OPEN'||a.type==='OFFICE_CASE_TRANSITION'){
  valid(typeof a.actorId==='string'&&s.people[a.actorId]?.kind==='NPC','OFFICE_CASE_ACTOR_UNKNOWN');
  valid(CASE_ID(a.caseId),'OFFICE_CASE_ID_INVALID');
  const cases=s.officeWork?.cases??{};
  if(a.type==='OFFICE_CASE_OPEN'){
   valid(noExtra(a,['type','actorId','caseId','kind','summary'])&&CASE_KINDS.includes(a.kind)&&SAFE_TEXT(a.summary,160),'OFFICE_CASE_INVALID');
   valid(!Object.prototype.hasOwnProperty.call(cases,a.caseId)&&Object.keys(cases).length<64,'OFFICE_CASE_EXISTS_OR_LIMIT');
   const item:AdminCaseV1={id:a.caseId,kind:a.kind,summary:a.summary,openedById:a.actorId,openedAt:s.simMinute,
    status:'RECEIVED',updatedAt:s.simMinute,updatedById:a.actorId,decidedById:null,note:null};
   return {type:'OfficeCaseOpenedV1',actorId:a.actorId,affectedIds:[a.actorId],visibility:'PUBLIC',payload:{item}};
  }
  const hasNote=a.note!==undefined;
  valid(noExtra(a,['type','actorId','caseId','toStatus',...(hasNote?['note']:[])])&&CASE_STATUSES.includes(a.toStatus)&&
   (!hasNote||SAFE_TEXT(a.note,160)),'OFFICE_CASE_INVALID');
  const existing=cases[a.caseId];
  valid(!!existing,'OFFICE_CASE_NOT_FOUND');
  valid(CASE_TRANSITIONS[existing.status].includes(a.toStatus),'OFFICE_CASE_TRANSITION_INVALID');
  if((a.toStatus==='APPROVED'||a.toStatus==='REJECTED')&&s.founderAuthority){
   valid(s.founderAuthority.founderIds.includes(a.actorId),'FOUNDER_REQUIRED');
   valid(founderHasMandate(s,a.actorId,CASE_DECISION_SCOPE[existing.kind]),'FOUNDER_MANDATE_REQUIRED');
  }
  return {type:'OfficeCaseTransitionedV1',actorId:a.actorId,affectedIds:[a.actorId],visibility:'PUBLIC',
   payload:{caseId:existing.id,toStatus:a.toStatus,actorId:a.actorId,minute:s.simMinute,note:a.note??null}};
 }
 valid(s.localSpace?.config.schemaVersion===9&&s.scheduler.enabled,'OFFICE_WORK_DISABLED');
 valid(a.actorId==='world'&&orderId(a.orderId)&&id(a.personId)&&!!s.people[a.personId],'INVALID_OFFICE_WORK');
 const leases=s.officeWork?.leases??{};
 if(a.type==='OFFICE_WORK_RESERVE'){
  valid(noExtra(a,['type','actorId','orderId','personId','stage','stationId','requiredMinutes'])&&
    ['QUEUED','DRAFTED'].includes(a.stage)&&id(a.stationId)&&integer(a.requiredMinutes,1,60), 'INVALID_OFFICE_RESERVATION');
  const station=stationFor(s,a.stationId);
  valid(!!station&&!s.localSpace!.config.blocked.some(p=>p.x===station.x&&p.y===station.y), 'OFFICE_STATION_NOT_FOUND');
  valid(!leases[a.orderId]&&Object.keys(leases).length<24&&
   !Object.values(leases).some(l=>l.personId===a.personId||l.stationId===a.stationId),'OFFICE_STATION_BUSY');
  valid(!!s.localSpace!.positions[a.personId]&&!s.scheduler.agents[a.personId].transit,'OFFICE_ACTOR_UNAVAILABLE');
  return {type:'OfficeWorkReservedV1',actorId:null,affectedIds:[a.personId],visibility:'INTERNAL',payload:{
   lease:{orderId:a.orderId,personId:a.personId,stage:a.stage,stationId:a.stationId,
    requiredMinutes:a.requiredMinutes,confirmedMinutes:0,lastConfirmedMinute:null,status:'RESERVED'}}};
 }
 const lease=leases[a.orderId];
 valid(!!lease&&lease.personId===a.personId,'OFFICE_LEASE_NOT_FOUND');
 if(a.type==='OFFICE_WORK_RELEASE'){
  valid(noExtra(a,['type','actorId','orderId','personId','outcome'])&&['ABORT','COMPLETE'].includes(a.outcome),'INVALID_OFFICE_RELEASE');
  if(a.outcome==='COMPLETE')valid(lease.confirmedMinutes===lease.requiredMinutes,'OFFICE_WORK_NOT_FINISHED');
  return {type:'OfficeWorkReleasedV1',actorId:null,affectedIds:[a.personId],visibility:'INTERNAL',payload:{
   orderId:a.orderId,personId:a.personId,outcome:a.outcome,confirmedMinutes:lease.confirmedMinutes}};
 }
 valid(a.type==='OFFICE_WORK_OBSERVE'&&noExtra(a,['type','actorId','orderId','personId']),'INVALID_OFFICE_OBSERVATION');
 const person=s.localSpace!.positions[a.personId],station=stationFor(s,lease.stationId);
 const available=!!station&&person?.tile?.x===station.x&&person.tile.y===station.y&&person.goal===null&&
  !s.scheduler.agents[a.personId]?.transit&&s.scheduler.agents[a.personId]?.activity==='WAIT'&&
  !Object.values(s.socialContacts?.records??{}).some((r:any)=>(r.status==='INVITED'||r.status==='ACCEPTED')&&
    (r.initiatorId===a.personId||r.recipientId===a.personId));
 // A registered SDK action or a contact cannot run simultaneously with office work.
 valid(lease.lastConfirmedMinute===null||s.simMinute>lease.lastConfirmedMinute,'OFFICE_WORK_MINUTE_REUSED');
 valid(lease.confirmedMinutes<lease.requiredMinutes,'OFFICE_WORK_ALREADY_FINISHED');
 const consecutive=lease.lastConfirmedMinute===s.simMinute-1;
 const nextMinutes=available?(consecutive?lease.confirmedMinutes+1:1):0;
 const status=available?'WORKING':'RESERVED';
 // Avoid unbounded journal noise while travelling. A lost presence still produces
 // an interruption event when there was a preceding observed work period.
 valid(available||lease.status==='WORKING','OFFICE_NOT_AT_STATION');
 return {type:available?'OfficeWorkMinuteConfirmedV1':'OfficeWorkInterruptedV1',actorId:null,
  affectedIds:[a.personId],visibility:'INTERNAL',payload:{orderId:a.orderId,personId:a.personId,
   status,confirmedMinutes:nextMinutes,lastConfirmedMinute:available?s.simMinute:null,
   ...(available?{stationId:lease.stationId}:{}),minute:s.simMinute}};
}
export function applyOfficeWorkEvent(s:DomainStateV2,type:string,p:Record<string,any>):void {
 if(!s.officeWork)s.officeWork={schemaVersion:1,leases:{}};
 if(type==='OfficeCaseOpenedV1'){
  if(!s.officeWork.cases)s.officeWork.cases={};
  s.officeWork.cases[p.item.id]=clone(p.item);
  return;
 }
 if(type==='OfficeCaseTransitionedV1'){
  const item=s.officeWork.cases![p.caseId];
  item.status=p.toStatus;item.updatedAt=p.minute;item.updatedById=p.actorId;
  if(p.toStatus==='APPROVED'||p.toStatus==='REJECTED')item.decidedById=p.actorId;
  if(p.note!==null)item.note=p.note;
  return;
 }
 const leases=s.officeWork.leases;
 if(type==='OfficeWorkReservedV1')leases[p.lease.orderId]=clone(p.lease);
 else if(type==='OfficeWorkReleasedV1')delete leases[p.orderId];
 else {
  const lease=leases[p.orderId];
  lease.status=p.status;lease.confirmedMinutes=p.confirmedMinutes;lease.lastConfirmedMinute=p.lastConfirmedMinute;
 }
}
export function validateOfficeWork(s:DomainStateV2):void {
 if(s.officeWork===undefined)return;
 const o=s.officeWork;
 const fields=['schemaVersion','leases',...(o.cases?['cases']:[])];
 valid(!!o&&o.schemaVersion===1&&o.leases&&typeof o.leases==='object'&&!Array.isArray(o.leases)&&
  noExtra(o,fields)&&Object.keys(o.leases).length<=24,'INVALID_OFFICE_WORK_STATE');
 const actors=new Set<string>(),stations=new Set<string>();
 for(const [key,l] of Object.entries(o.leases)){
  valid(!!l&&key===l.orderId&&orderId(key)&&!!s.people[l.personId]&&
   noExtra(l,['orderId','personId','stage','stationId','requiredMinutes','confirmedMinutes','lastConfirmedMinute','status'])&&
   ['QUEUED','DRAFTED'].includes(l.stage)&&id(l.stationId)&&!!stationFor(s,l.stationId)&&
   integer(l.requiredMinutes,1,60)&&integer(l.confirmedMinutes,0,l.requiredMinutes)&&
   (l.lastConfirmedMinute===null||integer(l.lastConfirmedMinute,0,s.simMinute))&&
   ['RESERVED','WORKING'].includes(l.status)&&
   (l.status==='WORKING'?l.confirmedMinutes>0&&l.lastConfirmedMinute!==null:l.confirmedMinutes===0&&l.lastConfirmedMinute===null),
   'INVALID_OFFICE_LEASE');
  valid(!actors.has(l.personId)&&!stations.has(l.stationId),'OFFICE_STATION_BUSY');
  actors.add(l.personId);stations.add(l.stationId);
 }
 if(o.cases){
  valid(typeof o.cases==='object'&&!Array.isArray(o.cases)&&Object.keys(o.cases).length<=64,'INVALID_OFFICE_WORK_STATE');
  for(const [key,c] of Object.entries(o.cases)){
   valid(!!c&&typeof c==='object'&&key===c.id&&CASE_ID(key)&&CASE_KINDS.includes(c.kind)&&CASE_STATUSES.includes(c.status)&&
    SAFE_TEXT(c.summary,160)&&isKnownResident(s,c.openedById)&&isKnownResident(s,c.updatedById)&&
    integer(c.openedAt,0,s.simMinute)&&integer(c.updatedAt,c.openedAt,s.simMinute)&&
    (c.decidedById===null||isKnownResident(s,c.decidedById))&&(c.note===null||SAFE_TEXT(c.note,160)),'INVALID_OFFICE_CASE');
   if((c.status==='APPROVED'||c.status==='REJECTED')&&s.founderAuthority){
    valid(typeof c.decidedById==='string'&&s.founderAuthority.founderIds.includes(c.decidedById),'OFFICE_CASE_AUTHORITY_INVALID');
   }
  }
 }
}
