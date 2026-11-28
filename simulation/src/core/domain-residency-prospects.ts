import {isKnownResident} from './domain-emigration.js';
/** Prospective settlers are outside people, NOT residents. A conversation,
 * independent interest response and frozen community vote can establish only
 * a CANDIDACY. No person, bed, inventory or work permission is allocated here.
 * Future dwellings/businesses can reuse the same applicant ledger while a
 * separate, capacity-checked admission capability performs any real move-in. */
import {WorldError} from './types.js';
import type {Change} from './types.js';
import type {DomainStateV2} from './domain-v2.js';
import {EXTERNAL_CONTACTS} from './domain-external-visits.js';

export type ProspectStatus='ASKED'|'INTERESTED'|'DECLINED'|'SUPPORTED'|'REJECTED';
export type ProspectVote='YES'|'NO';
export interface ResidentProspect {
 id:string;contactId:string;name:string;visitId:string;sponsorId:string;
 purpose:'RESIDENCE';status:ProspectStatus;openedAt:number;
 respondedAt:null|number;responseReason:null|'KNOWN_PERSON'|'NEEDS_MORE_CONTACT';
 electorate:string[];votes:Record<string,ProspectVote>;
}
export interface ResidencyProspectLedger {schemaVersion:1;items:ResidentProspect[];}
export type ResidencyProspectAction=
 |{type:'RESIDENCE_EXPLORE';actorId:string;visitId:string}
 |{type:'RESIDENCE_GUEST_CONSIDER';actorId:'world'}
 |{type:'RESIDENCE_VOTE';actorId:string;prospectId:string;vote:ProspectVote};
function err(code:string):never {throw new WorldError(code,code)}
const sort=(xs:string[])=>xs.slice().sort();
const policies:Readonly<Record<string,number>>=Object.freeze({tessa:1,emil:2,aylin:2});
export function meetingsNeededForInterest(contactId:string):number {
 return policies[contactId]??2;
}
export function residencyProspectDue(s:DomainStateV2):boolean {
 return !!s.residencyProspects?.items.some(p=>p.status==='ASKED'&&s.simMinute>=p.openedAt+15);
}
export function prepareResidencyProspect(s:DomainStateV2,a:ResidencyProspectAction):Change {
 if(!s.life||!s.localSpace||!String(s.localSpace.config.houseProfile?.layoutRevision??'').endsWith('_P07'))
   err('RESIDENCE_UNSUPPORTED_WORLD');
 const items=s.residencyProspects?.items??[];
 if(a.type==='RESIDENCE_EXPLORE'){
   if(Object.keys(a).sort().join('|')!=='actorId|type|visitId')err('RESIDENCE_INVALID_REQUEST');
   const visit=s.externalVisits?.visits.find(v=>v.id===a.visitId);
   if(!visit||visit.inviterId!==a.actorId||visit.answer!=='ACCEPTED'||visit.metAt===null||
      !s.people[a.actorId]||!s.scheduler.agents[a.actorId]||s.simMinute-visit.metAt>1440)
      err('RESIDENCE_NO_CONFIRMED_RELATION');
   if(items.length>=24)err('RESIDENCE_HISTORY_FULL');
   if(items.some(p=>p.visitId===visit.id||(p.contactId===visit.contactId&&
       (!['DECLINED','REJECTED'].includes(p.status)||s.simMinute-(p.respondedAt??p.openedAt)<1440))))
       err('RESIDENCE_CANDIDACY_EXISTS');
   const electorate=sort(Object.keys(s.people));
   if(!electorate.length)err('RESIDENCE_NO_COMMUNITY');
   const prospect:ResidentProspect={id:`prospect-${visit.id}`,contactId:visit.contactId,name:visit.name,
     visitId:visit.id,sponsorId:a.actorId,purpose:'RESIDENCE',status:'ASKED',openedAt:s.simMinute,
     respondedAt:null,responseReason:null,electorate,votes:{}};
   return {type:'ResidencyProspectOpenedV1',actorId:a.actorId,affectedIds:[a.actorId],
      visibility:'PUBLIC',payload:{prospect}};
 }
 if(a.type==='RESIDENCE_GUEST_CONSIDER'){
   if(Object.keys(a).sort().join('|')!=='actorId|type'||a.actorId!=='world')err('RESIDENCE_INVALID_REQUEST');
   const prospect=items.find(p=>p.status==='ASKED'&&s.simMinute>=p.openedAt+15);
   if(!prospect)err('RESIDENCE_RESPONSE_NOT_DUE');
   // Contacts have individual choices; a past meeting is evidence, not consent.
   // These are currently deterministic outside-person rules, not an LLM agent.
   const met=(s.externalVisits?.visits??[]).filter(v=>v.contactId===prospect.contactId&&v.metAt!==null).length;
   const interested=met>=meetingsNeededForInterest(prospect.contactId);
   return {type:'ResidencyProspectRespondedV1',actorId:null,affectedIds:[prospect.sponsorId],
     visibility:'PUBLIC',payload:{prospectId:prospect.id,at:s.simMinute,
       status:interested?'INTERESTED':'DECLINED',reason:interested?'KNOWN_PERSON':'NEEDS_MORE_CONTACT'}};
 }
 if(Object.keys(a).sort().join('|')!=='actorId|prospectId|type|vote')err('RESIDENCE_INVALID_REQUEST');
 const prospect=items.find(p=>p.id===a.prospectId);
 if(!prospect||prospect.status!=='INTERESTED'||!prospect.electorate.includes(a.actorId)||
    Object.hasOwn(prospect.votes,a.actorId)||!['YES','NO'].includes(a.vote))err('RESIDENCE_VOTE_DENIED');
 const votes={...prospect.votes,[a.actorId]:a.vote};
 const status=a.vote==='NO'?'REJECTED':prospect.electorate.every(id=>votes[id]==='YES')?'SUPPORTED':'INTERESTED';
 return {type:'ResidencyProspectVotedV1',actorId:a.actorId,affectedIds:a.actorId===prospect.sponsorId?[a.actorId]:[a.actorId,prospect.sponsorId],
   visibility:'PUBLIC',payload:{prospectId:prospect.id,voterId:a.actorId,vote:a.vote,status}};
}
export function applyResidencyProspect(s:DomainStateV2,type:string,p:Record<string,any>):void {
 s.residencyProspects??={schemaVersion:1,items:[]};
 if(type==='ResidencyProspectOpenedV1')s.residencyProspects.items.push(p.prospect as ResidentProspect);
 else {
  const v=s.residencyProspects.items.find(x=>x.id===p.prospectId);
  if(!v)err('RESIDENCE_PROSPECT_MISSING');
  if(type==='ResidencyProspectRespondedV1'){
   v.status=p.status;v.respondedAt=p.at;v.responseReason=p.reason;
  }else if(type==='ResidencyProspectVotedV1'){
   v.votes[safeActor(s,p,v)]=p.vote;
   v.status=p.status;
  }
 }
}
// Voter identity is derived from the authenticated event, never from a payload.
// Set by the canonical event reducer after the compared event was validated.
function safeActor(s:DomainStateV2,p:Record<string,any>,v:ResidentProspect):string {
 const id=p.voterId;
 if(typeof id!=='string'||!v.electorate.includes(id)||!s.people[id])err('RESIDENCE_VOTER_INVALID');
 return id;
}
export function validateResidencyProspects(s:DomainStateV2):void {
 const ledger=s.residencyProspects;if(!ledger)return;
 if(ledger.schemaVersion!==1||!Array.isArray(ledger.items)||ledger.items.length>24)err('RESIDENCE_INVALID_LEDGER');
 const ids=new Set<string>(),previous=new Map<string,ResidentProspect>();
 for(const p of ledger.items){
  const visit=s.externalVisits?.visits.find(v=>v.id===p.visitId);
  const keys=Object.keys(p.votes??{});
  if(!visit||visit.contactId!==p.contactId||visit.inviterId!==p.sponsorId||visit.name!==p.name||
    visit.metAt===null||visit.answer!=='ACCEPTED'||!isKnownResident(s,p.sponsorId)||
    !EXTERNAL_CONTACTS.some(c=>c.id===p.contactId)||p.id!==`prospect-${p.visitId}`||
    ids.has(p.id)||p.purpose!=='RESIDENCE'||
    (previous.has(p.contactId)&&(!['DECLINED','REJECTED'].includes(previous.get(p.contactId)!.status)||
       p.openedAt-(previous.get(p.contactId)!.respondedAt??previous.get(p.contactId)!.openedAt)<1440))||
    !Number.isSafeInteger(p.openedAt)||p.openedAt<visit.metAt||p.openedAt>s.simMinute||
    !['ASKED','INTERESTED','DECLINED','SUPPORTED','REJECTED'].includes(p.status)||
    !Array.isArray(p.electorate)||!p.electorate.length||
    JSON.stringify(p.electorate)!==JSON.stringify(sort(p.electorate))||
    new Set(p.electorate).size!==p.electorate.length||p.electorate.some(id=>!isKnownResident(s,id))||
    keys.some(id=>!p.electorate.includes(id)||!['YES','NO'].includes(p.votes[id]))||
    (p.status==='ASKED')!==(p.respondedAt===null)||
    (p.status==='ASKED')!==(p.responseReason===null)||
    (p.respondedAt!==null&&(!Number.isSafeInteger(p.respondedAt)||p.respondedAt<p.openedAt+15||p.respondedAt>s.simMinute))||
    (p.status==='DECLINED'&&p.responseReason!=='NEEDS_MORE_CONTACT')||
    (p.status!=='ASKED'&&!['KNOWN_PERSON','NEEDS_MORE_CONTACT'].includes(p.responseReason!))||
    (p.status==='DECLINED'&&keys.length>0)||
    (p.status==='ASKED'&&keys.length>0)||
    (p.status==='REJECTED'&&!Object.values(p.votes).includes('NO'))||
    (p.status==='SUPPORTED'&&!p.electorate.every(id=>p.votes[id]==='YES'))||
    (p.status==='INTERESTED'&&Object.values(p.votes).includes('NO')))
     err('RESIDENCE_INVALID_LEDGER');
   ids.add(p.id);previous.set(p.contactId,p);
 }
}
