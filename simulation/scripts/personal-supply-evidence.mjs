/** Offline verification only; no writes, no actor-facing disclosure. */
import {ownStudyEpisode,studyCapability} from '../dist/core/study-capabilities.js';
import {hasStructuredLandmarkEvidence} from '../dist/core/landmark-evidence.js';
const terminal=new Set(['CONFIRMED','FAILED','CANCELLED','EXPIRED','INVALIDATED']);
const reasons=new Set(['SUPPLY_DISPATCH_WINDOW','MISSING_ACTOR','EXCLUDED_ACTOR','PERSONAL_RESERVATION','NEEDS_INTERRUPTION','RECOVERY','ELECTIVE_UNAVAILABLE','NO_ACTION','RETURN_ACCEPTED','APPROACH_ACCEPTED','ACTION_REJECTED']);
export function readStudyOutcomes(world){
 const f=world.frame();
 return (world.cognitionState()?.intentLedger?.recent??[]).filter(e=>e.kind==='STUDY'&&e.traceId?.startsWith('goalpilot_')&&terminal.has(e.stage)).map(e=>{
  const c=studyCapability(e.studyObjectId??'house-workbench');
  const candidates=e.stage==='CONFIRMED'&&e.reason==='STUDY_COMPLETED_V1'&&c?world.npc(e.personId).recall({query:c.topic,knowledgeType:'EXPERIENCED',includeUnconfirmed:false,limit:32}).map(x=>x.memory).filter(m=>ownStudyEpisode(m,e.personId,f.simMinute)&&m.topic===c.topic&&m.contextId===c.contextId&&m.at===e.updatedAt&&hasStructuredLandmarkEvidence(m,c.id)):[];
  const unique=[...new Map(candidates.map(m=>[m.sourceEventId,m])).values()];
  return {traceId:e.traceId,personId:e.personId,objectId:c?.id??null,stage:e.stage,reason:e.reason,minute:e.updatedAt,memory:unique.length===1?{sourceEventId:unique[0].sourceEventId,perceptionEventId:unique[0].perceptionEventId}:null};
 });
}
export function createPersonalSupplyEvidence(initialMinute){
 let minute=initialMinute,version=-1;const outcomes=new Map(),returns={},byActor={},lastReturn=new Map();
 return {observe(world){const f=world.frame();if(f.simMinute!==minute+1||f.worldVersion<version)throw Error('PERSONAL_SUPPLY_INTERVAL');
  for(const e of readStudyOutcomes(world)){if(e.minute<=initialMinute)continue;const old=outcomes.get(e.traceId);if(old&&(old.stage!==e.stage||old.minute!==e.minute||old.objectId!==e.objectId||old.personId!==e.personId))throw Error('STUDY_OUTCOME_CHANGED');if(!old||!old.memory&&e.memory)outcomes.set(e.traceId,e);}
  minute=f.simMinute;version=f.worldVersion;
 },returnDecision(row){const {minute:m,version:v,itemId,actorId,reason}=row;if(!Number.isSafeInteger(m)||m<minute||m>minute+1||!Number.isSafeInteger(v)||typeof itemId!=='string'||typeof actorId!=='string'||!reasons.has(reason)||lastReturn.get(itemId)===m)throw Error('BASKET_RETURN_TRACE_INVALID');lastReturn.set(itemId,m);returns[reason]=(returns[reason]??0)+1;const a=byActor[actorId]??={};a[reason]=(a[reason]??0)+1;},
 report(){return structuredClone({initialMinute,throughMinute:minute,studyOutcomes:[...outcomes.values()],basketReturnChecks:returns,basketReturnByActor:byActor,limitations:'Terminal study ledger entries with exact-minute own structured memory correlation; not skill acquisition. Basket checks are actual dispatcher first reasons for custody candidates visited, not all end-of-minute custody states.'});}};
}
