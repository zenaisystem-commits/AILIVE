/** P1.6-A2-01D — conservative, read-only first-hand social outcome evidence.
 * This module does NOT update LearningState, decide contacts, or attribute an action
 * to one participant. `actorId` identifies the host-submitted action initiator,
 * not who offered support, caused a conflict, or broke a promise.
 */
import type {DomainEvent,WorldState} from './types.js';
import type {Memory} from './intelligence-types.js';

export const QUALITY_SHADOW_RULE_VERSION=1 as const;
export type QualityOutcome='SUPPORT'|'CONFLICT'|'PROMISE_BROKEN';
export type QualityProvenance='HOST_CONFIRMED_SHARED_INTERACTION';
export interface QualityEvidence {
  ownerId:string;
  counterpartId:string;
  sourceEventId:string;
  memoryId:string;
  at:number;
  kind:QualityOutcome;
  hypothesisValue:number;
  provenance:QualityProvenance;
  attribution:'SHARED_OUTCOME_NO_ACTOR_BLAME';
}
export interface QualitySummary {
  ownerId:string;
  counterpartId:string;
  observations:number;
  netHypothesisScore:number;
  at:number;
  evidenceIds:string[];
  kinds:Record<QualityOutcome,number>;
  attribution:'SHARED_OUTCOME_NO_ACTOR_BLAME';
}
/** Hypothetical signed weights; not evidence of relative moral responsibility. */
export const QUALITY_HYPOTHESIS_VALUES:Readonly<Record<QualityOutcome,number>>=Object.freeze({
  SUPPORT:40, CONFLICT:-40, PROMISE_BROKEN:-60
});
const qualityKind=(x:string):x is QualityOutcome=>Object.hasOwn(QUALITY_HYPOTHESIS_VALUES,x);
const validMemory=(m:Memory|undefined,event:DomainEvent,ownerId:string,otherId:string,kind:QualityOutcome):m is Memory=>
  !!m&&m.id===`memory:${event.eventId}:${ownerId}:episodic`&&m.ownerId===ownerId&&
  m.kind==='episodic'&&m.source==='experienced'&&m.status==='active'&&
  m.sourceEventId===event.eventId&&m.topic===kind&&m.timestamp===event.simMinute&&
  Array.isArray(m.entities)&&m.entities.length===2&&m.entities[0]===ownerId&&m.entities[1]===otherId;
/** After a committed/replayed event only. If its exact private memories cannot be
 * checked, the audit must fail closed rather than silently invent a signal. */
export function qualityEvidenceFromInteraction(state:WorldState,event:DomainEvent):QualityEvidence[] {
  if(event.type!=='SocialInteractionRecorded')return [];
  const kind=event.payload.kind;
  if(typeof kind!=='string'||!qualityKind(kind))return []; // CONVERSATION and MEETING carry no verified partner-quality label.
  const a=event.payload.actorId,b=event.payload.partnerId;
  if(typeof a!=='string'||typeof b!=='string'||a===b||event.actorId!==a||
     event.visibility!=='PRIVATE'||event.worldId!==state.worldId||event.eventId!==`${state.worldId}:${event.seq}`||
     event.seq>state.version||event.simMinute>state.simMinute||state.people[a]?.kind!=='NPC'||state.people[b]?.kind!=='NPC'||
     !Array.isArray(event.affectedIds)||event.affectedIds.length!==2||event.affectedIds[0]!==a||event.affectedIds[1]!==b||
     !state.intelligence)throw Error('QUALITY_SHADOW_UNVERIFIED_EVENT');
  return [[a,b],[b,a]].map(([ownerId,counterpartId])=>{
    const memoryId=`memory:${event.eventId}:${ownerId}:episodic`;
    if(!validMemory(state.intelligence!.memories[memoryId],event,ownerId,counterpartId,kind))
      throw Error('QUALITY_SHADOW_UNVERIFIED_MEMORY');
    return {ownerId,counterpartId,sourceEventId:event.eventId,memoryId,at:event.simMinute,kind,
      hypothesisValue:QUALITY_HYPOTHESIS_VALUES[kind],provenance:'HOST_CONFIRMED_SHARED_INTERACTION' as const,
      attribution:'SHARED_OUTCOME_NO_ACTOR_BLAME' as const};
  });
}
/** A separate shadow ledger: no writes, no backfill, no implied event attribution. */
export function summarizeQualityEvidence(evidence:readonly QualityEvidence[],at:number):QualitySummary[] {
  if(!Number.isSafeInteger(at)||at<0)throw Error('QUALITY_SHADOW_INVALID_TIME');
  const map=new Map<string,QualityEvidence[]>(),seen=new Set<string>();
  for(const e of evidence){
    if(!Number.isSafeInteger(e.at)||e.at<0||e.at>at||!qualityKind(e.kind)||
      e.hypothesisValue!==QUALITY_HYPOTHESIS_VALUES[e.kind]||e.ownerId===e.counterpartId||
      e.provenance!=='HOST_CONFIRMED_SHARED_INTERACTION'||e.attribution!=='SHARED_OUTCOME_NO_ACTOR_BLAME')
      throw Error('QUALITY_SHADOW_INVALID_EVIDENCE');
    const identity=JSON.stringify([e.ownerId,e.counterpartId,e.sourceEventId]);
    if(seen.has(identity))throw Error('QUALITY_SHADOW_DUPLICATE_EVIDENCE');
    seen.add(identity);
    const key=JSON.stringify([e.ownerId,e.counterpartId]);
    map.set(key,[...(map.get(key)??[]),e]);
  }
  return [...map.entries()].map(([key,items])=>{
    const [ownerId,counterpartId]=JSON.parse(key) as [string,string];
    items.sort((a,b)=>a.at-b.at||a.sourceEventId.localeCompare(b.sourceEventId,'en'));
    const kinds:Record<QualityOutcome,number>={SUPPORT:0,CONFLICT:0,PROMISE_BROKEN:0};
    for(const e of items)kinds[e.kind]++;
    const netHypothesisScore=Math.trunc(items.reduce((s,e)=>s+e.hypothesisValue,0)/items.length);
    return {ownerId,counterpartId,observations:items.length,netHypothesisScore,
      at:items.at(-1)!.at,evidenceIds:items.map(e=>e.sourceEventId),kinds,
      attribution:'SHARED_OUTCOME_NO_ACTOR_BLAME' as const};
  }).sort((a,b)=>a.ownerId.localeCompare(b.ownerId,'en')||a.counterpartId.localeCompare(b.counterpartId,'en'));
}
