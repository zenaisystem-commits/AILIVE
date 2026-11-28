/** P1.3-C: host-witnessed, source-linked co-presence; NEVER from inferred plans.
 * Presence evidence alone creates no interaction/memory. The trusted host
 * may trigger a bounded, deterministic AUTO social resolution afterwards.
 */
import {clone,canonical} from './canonical.js';
import {WorldError} from './types.js';
import type {Change,DomainEvent,WorldState} from './types.js';

export const OBSERVATION_RETENTION=14*1440;
export const WITNESS_GAP=360;
export const MAX_WITNESSES=128;
export interface GuestWitnessRequest {guestId:string;witnessId:string;locationId:string;}
export interface WitnessRecord {eventId:string;guestId:string;witnessId:string;locationId:string;at:number;source:'HOST_WITNESSED';}
export interface WitnessLedger {schemaVersion:1;records:Record<string,WitnessRecord>;total:number;}
const fail=(reason:string):never=>{throw new WorldError('INVALID_GUEST_WITNESS',reason);};
const exact=(v:unknown,keys:string[]):boolean=>!!v&&typeof v==='object'&&!Array.isArray(v)&&
  canonical(Object.keys(v).sort())===canonical(keys.slice().sort());
const id=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=100;
export function prepareGuestWitness(s:WorldState,request:GuestWitnessRequest):Change{
  if(!exact(request,['guestId','witnessId','locationId']))fail('Witness request must use exact fields');
  const net=s.intelligence?.socialNetwork;
  if(!net?.lightPresence||!net.graph||!net.origins||!net.population||!s.scheduler.enabled)
    throw new WorldError('INVALID_GUEST_WITNESS','P1.3-B, origins, social graph, scheduler required');
  if(!id(request.guestId)||!id(request.witnessId)||!id(request.locationId)||
    net.population.guests[request.guestId]?.status!=='LOCAL'||!s.locations[request.locationId])
    fail('Unknown, archived or nonlocal guest/venue');
  const npc=s.scheduler.agents[request.witnessId];
  if(s.people[request.witnessId]?.kind!=='NPC'||!npc||npc.transit!==null||
    npc.locationId!==request.locationId||net.departures[request.witnessId])
    fail('Witness must be an active NPC at the observed venue');
  const prior=Object.values(net.witnesses?.records??{}).filter(w=>w.guestId===request.guestId);
  for(const w of prior){
    if(w.at===s.simMinute&&w.locationId!==request.locationId)fail('Conflicting guest location');
    if(w.witnessId===request.witnessId&&s.simMinute-w.at<WITNESS_GAP)fail('Repeated witness too soon');
  }
  const recorded=net.graph.presence[request.guestId];
  if(recorded?.at===s.simMinute&&recorded.locationId!==request.locationId)
    fail('Conflicts with other attested guest presence');
  return {type:'GuestPresenceWitnessed',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(request),schemaVersion:1}};
}
export function applyGuestWitness(s:WorldState,e:DomainEvent):void{
  const net=s.intelligence!.socialNetwork!;
  const ledger=net.witnesses??={schemaVersion:1,records:{},total:0};
  for(const [key,entry] of Object.entries(ledger.records))
    if(s.simMinute-entry.at>OBSERVATION_RETENTION)delete ledger.records[key];
  const r=e.payload.request as GuestWitnessRequest;
  ledger.records[e.eventId]={...clone(r),eventId:e.eventId,at:s.simMinute,source:'HOST_WITNESSED'};
  ledger.total++;
  while(Object.keys(ledger.records).length>MAX_WITNESSES){
    const first=Object.values(ledger.records).sort((a,b)=>a.at-b.at||a.eventId.localeCompare(b.eventId))[0];
    delete ledger.records[first.eventId];
  }
  net.graph!.presence[r.guestId]={at:s.simMinute,locationId:r.locationId};
}
export function witnessedPresenceView(s:WorldState){
  const ledger=s.intelligence?.socialNetwork?.witnesses;
  if(!ledger) return {schemaVersion:1,simMinute:s.simMinute,total:0,records:[],caveat:'No witnessed guest attendance'};
  return {schemaVersion:1,simMinute:s.simMinute,total:ledger.total,
    records:Object.values(ledger.records).sort((a,b)=>b.at-a.at||a.eventId.localeCompare(b.eventId)).map(clone),
    caveat:'Records are trusted-host attestations, not inferred schedules; observed attendance does not guarantee interaction.'};
}
export function validateWitnesses(s:WorldState):void {
  const net=s.intelligence?.socialNetwork,ledger=net?.witnesses;if(!ledger)return;
  if(!net?.lightPresence||!net.graph||ledger.schemaVersion!==1||!Number.isSafeInteger(ledger.total)||ledger.total<0||
    Object.keys(ledger.records).length>MAX_WITNESSES||ledger.total<Object.keys(ledger.records).length)
    fail('Invalid witness ledger');
  for(const [key,w] of Object.entries(ledger.records)){
    if(!exact(w,['eventId','guestId','witnessId','locationId','at','source'])||key!==w.eventId||
      !w.eventId.startsWith(s.worldId+':')||!Number.isSafeInteger(w.at)||w.at>s.simMinute||w.at<0||
      w.source!=='HOST_WITNESSED'||!(net.population?.guests[w.guestId]||net.population?.archived?.[w.guestId])||
      s.people[w.witnessId]?.kind!=='NPC'||!s.locations[w.locationId])
      fail('Invalid witnessed record');
  }
}
