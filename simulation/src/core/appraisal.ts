import {venueSupportsSocial} from './venue-capabilities.js';
import {clone} from './canonical.js';
import type {CharacterProfile} from './personality.js';
import type {AgentRuntime,Change,DomainEvent,WorldState} from './types.js';
import {WorldError} from './types.js';

/** P0.8a: records only first-hand, validated SocialEncountered events. No decisions/traits/expectations use these scores. */
export const APPRAISAL_SCHEMA_VERSION = 1 as const;
export const APPRAISAL_RULE_VERSION = 1 as const;
export const APPRAISAL_HISTORY_LIMIT = 16 as const;
export type EncounterRole = 'INITIATOR' | 'PARTNER';
export interface EncounterAppraisal {
  schemaVersion:1; ruleVersion:1;
  sourceEventId:string; profileSourceEventId:string;
  personId:string; counterpartId:string; at:number; locationId:string;
  needsUpdatedAt:number; needsSnapshot:{energy:number;social:number;stress:number};
  role:EncounterRole; valence:number;
  terms:{contact:number; socialNeed:number; initiative:number; quiet:number; stress:number; fatigue:number; role:number};
}
export interface AppraisalLedger {count:number; lastValence:number|null; recent:EncounterAppraisal[];}
export interface AppraisalState {
  schemaVersion:1; ruleVersion:1; enabledByEventId:string;
  byNpc:Record<string,AppraisalLedger>;
}
const clamp=(n:number)=>Math.max(-100,Math.min(100,n));
function valid(ok:unknown,msg:string):asserts ok { if(!ok)throw new WorldError('INVALID_APPRAISAL',msg); }
const minute=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0;

/** Pure integer evaluation of an observed meeting, using the participant's own needs and static traits.
 *  The social need snapshot is the already-persisted agent state, not a fabricated emotion. */
export function evaluateEncounterAppraisal(profile:CharacterProfile,needs:AgentRuntime['needs'],role:EncounterRole){
  valid(role==='INITIATOR'||role==='PARTNER','Unknown role');
  valid(['energy','social','stress'].every(k=>Number.isSafeInteger(needs[k as 'energy'|'social'|'stress'])&&
    needs[k as 'energy'|'social'|'stress']>=0&&needs[k as 'energy'|'social'|'stress']<=100),'Invalid needs');
  const terms={contact:30, socialNeed:Math.floor((100-needs.social)/5),
    initiative:profile.traits.initiative*2, quiet:-profile.traits.quietPreference*4,
    stress:-needs.stress, fatigue:-Math.floor((100-needs.energy)/2),
    role:role==='INITIATOR'?8:0};
  return {ruleVersion:1 as const, valence:clamp(Object.values(terms).reduce((sum,n)=>sum+n,0)),terms};
}
/** Explicit host opt-in; never inferred from imports, old events or character descriptions. */
export function prepareAppraisalEnable(state:WorldState):Change {
  valid(state.characters!==undefined,'Appraisal requires a verified character foundation');
  valid(state.appraisals===undefined,'Appraisals already enabled');
  return {type:'AppraisalTrackingEnabled',actorId:null,affectedIds:[],
    payload:{schemaVersion:1,ruleVersion:1},visibility:'INTERNAL'};
}
export function initialAppraisalState(state:WorldState,eventId:string):AppraisalState {
  valid(state.characters!==undefined,'Missing verified character foundation');
  return {schemaVersion:1,ruleVersion:1,enabledByEventId:eventId,
    byNpc:Object.fromEntries(state.characters.profiles.map(p=>[p.personId,{count:0,lastValence:null,recent:[]}]))};
}
/** Called exclusively by the SocialEncountered reducer after the normal encounter provenance checks. */
export function recordEncounterAppraisals(state:WorldState,event:DomainEvent):void {
  const ledgers=state.appraisals;
  if(!ledgers)return;
  valid(event.type==='SocialEncountered'&&event.visibility==='PRIVATE','Only actual private meetings count');
  const source=event.payload;
  const initiator=String(source.initiatorId),partner=String(source.partnerId);
  valid(initiator!==partner&&state.people[initiator]?.kind==='NPC'&&state.people[partner]?.kind==='NPC',
    'No avatar or bystander appraisal');
  for(const [personId,counterpartId,role] of [[initiator,partner,'INITIATOR'],[partner,initiator,'PARTNER']] as const){
    const profile=state.characters?.profiles.find(p=>p.personId===personId);
    const agent=state.scheduler.agents[personId];
    const ledger=ledgers.byNpc[personId];
    valid(profile&&agent&&ledger,'Encounter has no valid participant state');
    valid(!ledger.recent.some(r=>r.sourceEventId===event.eventId),'Duplicate source event');
    valid(Number.isSafeInteger(ledger.count+1),'Appraisal count overflow');
    const score=evaluateEncounterAppraisal(profile,agent.needs,role);
    const entry:EncounterAppraisal={schemaVersion:1,ruleVersion:1,sourceEventId:event.eventId,
      profileSourceEventId:state.characters!.initializedEventId,personId,counterpartId,
      at:event.simMinute,locationId:String(source.locationId),role,
      needsUpdatedAt:agent.updatedAt,needsSnapshot:clone(agent.needs),
      valence:score.valence,terms:score.terms};
    ledger.count++;
    ledger.lastValence=entry.valence;
    ledger.recent.push(entry);
    if(ledger.recent.length>APPRAISAL_HISTORY_LIMIT)ledger.recent.shift();
  }
}
export function validateAppraisalState(state:WorldState):void {
  const a=state.appraisals;
  if(a===undefined)return; // P0.7 and historical saves keep their exact prior state hashes.
  valid(a&&a.schemaVersion===1&&a.ruleVersion===1&&state.characters!==undefined&&
    typeof a.enabledByEventId==='string'&&a.byNpc&&typeof a.byNpc==='object'&&!Array.isArray(a.byNpc),
    'Unsupported appraisal state');
  const seq=Number(a.enabledByEventId.slice(state.worldId.length+1));
  valid(a.enabledByEventId===`${state.worldId}:${seq}`&&minute(seq)&&seq>1&&seq<=state.version,
    'Invalid opt-in provenance');
  const npcIds=state.characters!.profiles.map(p=>p.personId).sort();
  valid(Object.keys(a.byNpc).sort().join('|')===npcIds.join('|'),'Appraisal ledgers do not match NPC population');
  for(const [personId,l] of Object.entries(a.byNpc)){
    valid(l&&minute(l.count)&&Number.isSafeInteger(l.count)&&Array.isArray(l.recent)&&
      l.recent.length<=APPRAISAL_HISTORY_LIMIT&&l.recent.length<=l.count,'Invalid bounded ledger');
    valid(l.lastValence===null||Number.isSafeInteger(l.lastValence)&&l.lastValence>=-100&&l.lastValence<=100,
      'Invalid last valence');
    valid((l.count===0)===(l.lastValence===null),'Invalid zero-experience state');
    if(l.recent.length)valid(l.recent.at(-1)!.valence===l.lastValence,'Ledger head mismatch');
    let prior=seq;
    for(const r of l.recent){
      valid(r&&typeof r.sourceEventId==='string','Invalid appraisal source reference');
      const eventSeq=Number(r.sourceEventId.slice(state.worldId.length+1));
      valid(r.schemaVersion===1&&r.ruleVersion===1&&r.personId===personId&&r.counterpartId!==personId&&
        state.people[r.counterpartId]?.kind==='NPC'&&r.profileSourceEventId===state.characters!.initializedEventId&&
        r.sourceEventId===`${state.worldId}:${eventSeq}`&&minute(eventSeq)&&eventSeq>prior&&eventSeq<=state.version&&
        minute(r.at)&&r.at<=state.simMinute&&minute(r.needsUpdatedAt)&&r.needsUpdatedAt<=r.at&&
        r.needsSnapshot&&['energy','social','stress'].every(k=>Number.isSafeInteger(r.needsSnapshot[k as keyof typeof r.needsSnapshot])&&r.needsSnapshot[k as keyof typeof r.needsSnapshot]>=0&&r.needsSnapshot[k as keyof typeof r.needsSnapshot]<=100)&&
        (venueSupportsSocial(state,r.locationId,r.at)||['cafe','park'].includes(r.locationId))&&
        ['INITIATOR','PARTNER'].includes(r.role)&&Number.isSafeInteger(r.valence)&&r.valence>=-100&&r.valence<=100&&
        r.terms&&['contact','socialNeed','initiative','quiet','stress','fatigue','role'].every(k=>Number.isSafeInteger(r.terms[k as keyof typeof r.terms]))&&
        clamp(Object.values(r.terms).reduce((sum,n)=>sum+n,0))===r.valence,
        'Malformed first-hand appraisal');
      const expected=evaluateEncounterAppraisal(state.characters!.profiles.find(p=>p.personId===personId)!,r.needsSnapshot,r.role);
      valid(expected.valence===r.valence&&Object.keys(r.terms).length===7&&
        Object.entries(expected.terms).every(([key,value])=>r.terms[key as keyof typeof r.terms]===value),
        'Appraisal differs from reproducible rule');
      prior=eventSeq;
    }
  }
}
/** Deliberately host/developer-only: not part of public cards, NPC views or actor ports. */
export function appraisalDebugView(state:WorldState,personId:string):AppraisalLedger {
  valid(state.people[personId]?.kind==='NPC'&&!!state.appraisals?.byNpc[personId],
    'No enabled NPC appraisal ledger');
  return clone(state.appraisals!.byNpc[personId]);
}
