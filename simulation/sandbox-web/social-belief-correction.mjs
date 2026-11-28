/** DEV68f5d3b: narrowly anchored, owner-only correction. A claim is a speech
 * receipt, not truth. Only the owner's confirmed episode about that exact
 * accepted agreement can resolve its factual deadline outcome. Never judge motive. */
import {projectSocialClaimCredibility} from './social-claim-credibility.mjs';
import {projectSocialExperience} from './social-experience-evidence.mjs';
export function projectSocialBeliefCorrection(input){
 const view=projectSocialClaimCredibility(input);
 const base={schemaVersion:1,authority:'READ_ONLY_OWN_INCIDENT_CORRECTION',personId:view.personId,at:view.at,worldVersion:view.worldVersion,enabled:view.enabled,possiblyTruncated:view.possiblyTruncated};
 const claims=view.topics.flatMap(t=>t.receipts.map(r=>({...r,subjectId:t.subjectId,topic:t.topic})));
 if(!claims.length)return {...base,claims:[]};
 const anchored=claims.some(r=>r.commitmentRef!==undefined);
 const own=anchored?projectSocialExperience(input):null;
 const records=own?.modules.commitments?input.npc.commitments():[];
 const seq=id=>typeof id==='string'&&id.startsWith(input.worldId+':')?Number(id.slice(input.worldId.length+1)):NaN;
 return {...base,claims:claims.sort((a,b)=>seq(a.eventId)-seq(b.eventId)).map(r=>{
  const result={eventId:r.eventId,originEventId:r.originEventId,subjectId:r.subjectId,topic:r.topic,commitmentRef:r.commitmentRef??null,appraisalAtReceipt:r.appraisalAtReceipt,stance:'UNVERIFIED',reason:'NO_EXPLICIT_INCIDENT',proof:null};
  if(!r.commitmentRef)return result;
  result.reason='NO_OWN_CONFIRMED_INCIDENT_EVIDENCE';
  // The proposal event is immutable and unique, unlike a topic or a target.
  const matching=records.filter(c=>c.proposedEventId===r.commitmentRef&&c.requesterId===view.personId&&c.promisorId===r.subjectId);
  if(matching.length!==1)return result;
  const c=matching[0];
  if(c.acceptedAt===null||!['MISSED','FULFILLED'].includes(c.status)||!Number.isSafeInteger(seq(c.terminalEventId))||seq(c.terminalEventId)>=seq(r.originEventId))return result;
  const episodes=own.episodes.filter(e=>e.domain==='COMMITMENT'&&e.role==='REQUESTER'&&e.partnerId===r.subjectId&&e.recordId===c.id&&e.sourceEventId===c.terminalEventId&&e.outcome===c.status&&e.acceptedAt===c.acceptedAt);
  if(episodes.length!==1)return result;
  const e=episodes[0];
  return {...result,stance:c.status==='MISSED'?'SUPPORTED_BY_OWN_EXPERIENCE':'REFUTED_BY_OWN_EXPERIENCE',reason:c.status==='MISSED'?'ACCEPTED_DEADLINE_MISSED':'ACCEPTED_ACTION_FULFILLED',proof:{sourceEventId:e.sourceEventId,perceptionEventId:e.perceptionEventId,memoryEventId:e.memoryEventId,actionProofEventId:e.proofEventId}};
 })};
}
