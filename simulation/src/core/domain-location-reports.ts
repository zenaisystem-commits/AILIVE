import {isKnownResident} from './domain-emigration.js';
/** M3d-02: evidence-grounded, private reports about *past* locations.
 * A reported location is an utterance, not a world fact. The first speaker may
 * supply an existing personal sighting receipt; ungrounded allegations remain
 * explicitly unsupported. A recipient can independently corroborate/refute
 * only with their OWN observation of the SAME person at the SAME minute.
 * Current world coordinates are NEVER read to validate somebody's belief. */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change} from './types.js';
import type {DomainStateV2,DomainEventV2} from './domain-v2.js';
import {directSight} from './local-space-geometry.js';
import type {TilePoint} from './local-navigation.js';

export type LocationReportAction=
 |{type:'TELL_LOCATION_REPORT';actorId:string;recipientId:string;subjectId:string;contextId:string;x:number;y:number;seenAt:number}
 |{type:'RELAY_LOCATION_REPORT';actorId:string;recipientId:string;reportId:string}
 |{type:'CHECK_LOCATION_REPORT';actorId:string;reportId:string};
export type LocationReportBasis='DIRECT_SIGHT'|'UNSUPPORTED_ASSERTION';
export type LocationCheckResult='CORROBORATED'|'CONTRADICTED'|'UNRESOLVED';
export interface ReceivedLocationReport {
 eventId:string;originEventId:string;sourceEventId:string|null;at:number;
 speakerId:string;subjectId:string;contextId:string;tile:TilePoint;seenAt:number;
 /** Provenance is first-person to original speaker only, NOT proof for listener. */
 originBasis:LocationReportBasis;originSightEventId:string|null;chain:string[];
 status:'UNVERIFIED';
}
export interface SentLocationReport {eventId:string;at:number;recipientId:string;originEventId:string;subjectId:string;}
export interface LocationReportCheck {
 eventId:string;reportId:string;at:number;result:LocationCheckResult;
 /** Only an OWN first-hand perception event is admissible evidence. */
 ownSightEventId:string|null;
}
export interface OwnLocationReports {received:ReceivedLocationReport[];sent:SentLocationReport[];checks:LocationReportCheck[];}
const isRecord=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,any>,fields:string[])=>Object.keys(v).length===fields.length&&Object.keys(v).every(k=>fields.includes(k));
const safeInt=(n:unknown,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&Number(n)>=lo&&Number(n)<=hi;
const str=(x:unknown)=>typeof x==='string'&&x.length>0&&x.length<=128;
const pos=(x:unknown):x is TilePoint=>isRecord(x)&&exact(x,['x','y'])&&safeInt(x.x,0,1023)&&safeInt(x.y,0,1023);
function fail(code:string,detail:string):never{throw new WorldError(code,detail)}
function atContext(s:DomainStateV2,contextId:string,tile:TilePoint):boolean {
 return !!s.localSpace?.config.zones.some(z=>z.contextId===contextId&&tile.x>=z.x&&tile.x<z.x+z.w&&tile.y>=z.y&&tile.y<z.y+z.h);
}
function hearing(s:DomainStateV2,actorId:string,recipientId:string):void {
 const l=s.localSpace!,a=l.positions[actorId],b=l.positions[recipientId];
 if(!s.people[actorId]||!s.people[recipientId]||actorId===recipientId)
  fail('INVALID_LOCATION_REPORT','Unknown or identical participants');
 if(!s.scheduler.enabled||s.scheduler.agents[actorId]?.activity!=='WAIT'||s.scheduler.agents[recipientId]?.activity!=='WAIT'||
   !a?.tile||!b?.tile||a.goal||b.goal||a.contextId!==b.contextId||
   Math.max(Math.abs(a.tile.x-b.tile.x),Math.abs(a.tile.y-b.tile.y))>2||!directSight(s,a.tile,b.tile))
  fail('NOT_COPRESENT','Location report requires close, stationary and unobstructed participants');
}
export function prepareLocationReportAction(s:DomainStateV2,a:LocationReportAction):Change {
 const l=s.localSpace;
 if((l?.config.schemaVersion??0)<8||!l?.locationReports)fail('FEATURE_NOT_ENABLED','Location reports require M3d-02 opt-in V8');
 if(!isRecord(a)||!['TELL_LOCATION_REPORT','RELAY_LOCATION_REPORT','CHECK_LOCATION_REPORT'].includes(a.type))
  fail('INVALID_LOCATION_REPORT','Unknown location report command');
 const ledger=l.locationReports[a.actorId];
 if(!ledger)fail('INVALID_LOCATION_REPORT','Unknown owner');
 const at=s.simMinute;
 if(a.type==='CHECK_LOCATION_REPORT'){
  if(!exact(a,['type','actorId','reportId'])||!str(a.reportId))fail('INVALID_LOCATION_REPORT','Invalid check');
  const received=ledger.received.find(r=>r.eventId===a.reportId);
  if(!received)fail('NO_PERSONAL_EVIDENCE','Only an own received report may be checked');
  const seen=l.perceptions?.[a.actorId]?.lastSeen[received.subjectId];
  const own=seen?.at===received.seenAt&&seen.evidenceEventId?seen:null;
  const result:LocationCheckResult=!own?'UNRESOLVED':own.contextId===received.contextId&&
   own.tile.x===received.tile.x&&own.tile.y===received.tile.y?'CORROBORATED':'CONTRADICTED';
  const ownSightEventId=own?.evidenceEventId??null;
  if(ledger.checks.some(c=>c.reportId===a.reportId&&c.ownSightEventId===ownSightEventId))
   fail('ALREADY_CHECKED','Nothing new to check independently');
  return {type:'LocationReportCheckedV1',actorId:a.actorId,affectedIds:[a.actorId],visibility:'PRIVATE',
   payload:{contractVersion:1,action:clone(a),at,reportId:a.reportId,result,ownSightEventId}};
 }
 if(!str(a.recipientId)||!s.people[a.recipientId])fail('INVALID_LOCATION_REPORT','Unknown recipient');
 hearing(s,a.actorId,a.recipientId);
 if(ledger.sent.filter(x=>at-x.at<60).length>=6)fail('REPORT_RATE_LIMIT','Bounded hourly report budget');
 let subjectId:string,contextId:string,tile:TilePoint,seenAt:number,chain:string[],originBasis:LocationReportBasis;
 let originSightEventId:string|null=null,originEventId:string|null=null,sourceEventId:string|null=null;
 if(a.type==='TELL_LOCATION_REPORT'){
  if(!exact(a,['type','actorId','recipientId','subjectId','contextId','x','y','seenAt'])||
     !str(a.subjectId)||!s.people[a.subjectId]||a.subjectId===a.actorId||a.subjectId===a.recipientId||
     !str(a.contextId)||!s.contexts[a.contextId]||!safeInt(a.x,0,l.config.width-1)||!safeInt(a.y,0,l.config.height-1)||
     !atContext(s,a.contextId,{x:a.x,y:a.y})||!safeInt(a.seenAt,Math.max(0,at-1440),at))
   fail('INVALID_LOCATION_REPORT','Invalid time-scoped spatial allegation');
  subjectId=a.subjectId;contextId=a.contextId;tile={x:a.x,y:a.y};seenAt=a.seenAt;chain=[a.actorId];
  const direct=l.perceptions?.[a.actorId]?.lastSeen[subjectId];
  const witnessed=direct?.evidenceEventId&&direct.at===seenAt&&direct.contextId===contextId&&
    direct.tile.x===tile.x&&direct.tile.y===tile.y;
  originBasis=witnessed?'DIRECT_SIGHT':'UNSUPPORTED_ASSERTION';
  originSightEventId=witnessed?direct!.evidenceEventId!:null;
  if(l.locationReports[a.recipientId].received.some(x=>x.speakerId===a.actorId&&x.subjectId===subjectId&&
      x.contextId===contextId&&x.tile.x===tile.x&&x.tile.y===tile.y&&x.seenAt===seenAt))
   fail('DUPLICATE_REPORT','Identical report already delivered by this speaker');
 }else{
  if(!exact(a,['type','actorId','recipientId','reportId'])||!str(a.reportId))
   fail('INVALID_LOCATION_REPORT','Invalid relay reference');
  const own=ledger.received.find(r=>r.eventId===a.reportId);
  if(!own)fail('NO_PERSONAL_EVIDENCE','Cannot relay another person’s private report');
  if(at-own.seenAt>1440)fail('STALE_REPORT','A past sighting is too old for this report contract');
  if(own.chain.length>=4||own.chain.includes(a.recipientId)||own.subjectId===a.recipientId)
   fail('REPORT_CYCLE','No recursive or self-fulfilling rumor chain');
  if(l.locationReports[a.recipientId].received.some(x=>x.originEventId===own.originEventId))
   fail('DUPLICATE_REPORT','Recipient already heard the same original report');
  ({subjectId,contextId,tile,seenAt,originBasis,originSightEventId}=own);
  originEventId=own.originEventId;sourceEventId=own.eventId;chain=[...own.chain,a.actorId];
 }
 return {type:'LocationReportSharedV1',actorId:a.actorId,affectedIds:[a.actorId,a.recipientId],visibility:'PRIVATE',
  payload:{contractVersion:1,action:clone(a),at,subjectId,contextId,tile:clone(tile),seenAt,
   originBasis,originSightEventId,originEventId,sourceEventId,chain}};
}
export function applyLocationReportChange(s:DomainStateV2,e:DomainEventV2):void {
 const l=s.localSpace!,p=e.payload as Record<string,any>,owner=e.actorId!;
 if(e.type==='LocationReportCheckedV1'){
  const c:LocationReportCheck={eventId:e.eventId,reportId:p.reportId,at:p.at,result:p.result,ownSightEventId:p.ownSightEventId};
  const list=l.locationReports![owner].checks;list.push(c);if(list.length>64)list.shift();return;
 }
 const receipt:ReceivedLocationReport={eventId:e.eventId,originEventId:p.originEventId??e.eventId,
  sourceEventId:p.sourceEventId,at:p.at,speakerId:owner,subjectId:p.subjectId,contextId:p.contextId,
  tile:clone(p.tile),seenAt:p.seenAt,originBasis:p.originBasis,originSightEventId:p.originSightEventId,
  chain:clone(p.chain),status:'UNVERIFIED'};
 const inbox=l.locationReports![p.action.recipientId].received;inbox.push(receipt);if(inbox.length>64)inbox.shift();
 const out=l.locationReports![owner].sent;out.push({eventId:e.eventId,at:p.at,recipientId:p.action.recipientId,
  originEventId:receipt.originEventId,subjectId:p.subjectId});if(out.length>64)out.shift();
}
export function ownLocationReports(s:DomainStateV2,ownerId:string):OwnLocationReports|null {
 if(!s.people[ownerId])fail('UNKNOWN_PERSON','Unknown NPC');
 return (s.localSpace?.config.schemaVersion??0)>=8?clone(s.localSpace!.locationReports![ownerId]):null;
}
export function validateLocationReports(s:DomainStateV2):void {
 const l=s.localSpace!,all=l.locationReports;
 if(!all||Object.keys(all).sort().join('|')!==Object.keys(s.people).sort().join('|'))
  fail('INVALID_LOCATION_REPORT','Missing private report registry');
 for(const [owner,ledger] of Object.entries(all)){
  if(!isRecord(ledger)||!exact(ledger,['received','sent','checks'])||
     !Array.isArray(ledger.received)||!Array.isArray(ledger.sent)||!Array.isArray(ledger.checks)||
     ledger.received.length>64||ledger.sent.length>64||ledger.checks.length>64)
   fail('INVALID_LOCATION_REPORT','Malformed private location reports');
  for(const r of ledger.received){
   if(!isRecord(r)||!exact(r,['eventId','originEventId','sourceEventId','at','speakerId','subjectId','contextId','tile','seenAt','originBasis','originSightEventId','chain','status'])||
     !str(r.eventId)||!str(r.originEventId)||!(r.sourceEventId===null||str(r.sourceEventId))||
     !safeInt(r.at,0,s.simMinute)||!str(r.speakerId)||!isKnownResident(s,r.speakerId)||r.speakerId===owner||
     !str(r.subjectId)||!isKnownResident(s,r.subjectId)||!str(r.contextId)||!s.contexts[r.contextId]||!pos(r.tile)||
     !atContext(s,r.contextId,r.tile)||!safeInt(r.seenAt,Math.max(0,r.at-1440),r.at)||
     !['DIRECT_SIGHT','UNSUPPORTED_ASSERTION'].includes(r.originBasis)||
     !(r.originSightEventId===null||str(r.originSightEventId))||
     (r.originBasis==='DIRECT_SIGHT')!==(r.originSightEventId!==null)||r.status!=='UNVERIFIED'||
     !Array.isArray(r.chain)||r.chain.length<1||r.chain.length>4||r.chain.at(-1)!==r.speakerId||
     new Set(r.chain).size!==r.chain.length||r.chain.includes(owner)||r.chain.some((id:string)=>!isKnownResident(s,id))||
     (r.chain.length===1)!==(r.sourceEventId===null)||
     (r.sourceEventId===null)!==(r.originEventId===r.eventId))
    fail('INVALID_LOCATION_REPORT','Malformed received location report');
  }
  for(const sent of ledger.sent){
   if(!isRecord(sent)||!exact(sent,['eventId','at','recipientId','originEventId','subjectId'])||
      !str(sent.eventId)||!safeInt(sent.at,0,s.simMinute)||!str(sent.recipientId)||
      !isKnownResident(s,sent.recipientId)||sent.recipientId===owner||!str(sent.originEventId)||
      !str(sent.subjectId)||!isKnownResident(s,sent.subjectId))fail('INVALID_LOCATION_REPORT','Malformed sent location report');
  }
  for(const check of ledger.checks){
   if(!isRecord(check)||!exact(check,['eventId','reportId','at','result','ownSightEventId'])||
      !str(check.eventId)||!str(check.reportId)||!safeInt(check.at,0,s.simMinute)||
      !['CORROBORATED','CONTRADICTED','UNRESOLVED'].includes(check.result)||
      !(check.ownSightEventId===null||str(check.ownSightEventId))||
      (check.result==='UNRESOLVED')!==(check.ownSightEventId===null))
    fail('INVALID_LOCATION_REPORT','Malformed private evidence check');
  }
 }
}
