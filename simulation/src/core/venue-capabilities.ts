import {rankSocialVenue,venueOpen} from './activity-policy.js';
import {canonical,clone} from './canonical.js';
import type {Change,DomainEvent,WorldState} from './types.js';
import {WorldError} from './types.js';
import {activityProfileFor} from './personality.js';

/** P1.7: optional, versioned venue rules. Absent means the exact historical cafe/park behavior. */
export type VenueCapability = 'SOCIAL'|'CONVERSATION'|'MUSIC'|'DANCE'|'QUIET'|'ERRANDS';
export interface VenueDefinitionV1 {
  locationId:string;
  capabilities:VenueCapability[];
  /** Local simulation clock minute (0..1439); overnight windows are supported. */
  opensAt:number;
  closesAt:number;
}
export interface VenueRegistryV1 {
  contractVersion:1;
  enabledByEventId:string;
  venues:Record<string,VenueDefinitionV1>;
}
const allowed=new Set<VenueCapability>(['SOCIAL','CONVERSATION','MUSIC','DANCE','QUIET','ERRANDS']);
function fail(message:string):never{throw new WorldError('INVALID_VENUE',message);}
function validDefinitions(state:WorldState, definitions:VenueDefinitionV1[]):void {
  if(!Array.isArray(definitions)||!definitions.length||definitions.length>Object.keys(state.locations).length)fail('Expected a nonempty, bounded venue list');
  const ids=new Set<string>();
  for(const venue of definitions){
    if(!venue||canonical(Object.keys(venue).sort())!==canonical(['locationId','capabilities','opensAt','closesAt'].sort()))fail('Unexpected venue fields');
    if(typeof venue.locationId!=='string'||!Object.hasOwn(state.locations,venue.locationId)||ids.has(venue.locationId))fail('Duplicate or unknown venue');
    ids.add(venue.locationId);
    if(!Array.isArray(venue.capabilities)||!venue.capabilities.length||
       venue.capabilities.some(x=>!allowed.has(x))||new Set(venue.capabilities).size!==venue.capabilities.length||
       canonical(venue.capabilities)!==canonical([...venue.capabilities].sort()))fail('Capabilities must be known, unique and sorted');
    if(venue.capabilities.includes('CONVERSATION')&&!venue.capabilities.includes('SOCIAL'))fail('Conversation requires social venue');
    if(venue.capabilities.includes('DANCE')&&!venue.capabilities.includes('MUSIC'))fail('Dance requires music');
    if(![venue.opensAt,venue.closesAt].every(x=>Number.isSafeInteger(x)&&x>=0&&x<1440)||venue.opensAt===venue.closesAt)
      fail('Opening window must be bounded and nonempty');
  }
  if(!definitions.some(x=>x.capabilities.includes('SOCIAL')&&x.capabilities.includes('CONVERSATION')))
    fail('A venue registry needs at least one conversation venue');
}
export function prepareVenueCapabilitiesEnable(state:WorldState,definitions:VenueDefinitionV1[]):Change {
  if(state.venueRegistry)fail('Venue contract already active');
  validDefinitions(state,definitions);
  return {type:'VenueCapabilitiesEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,definitions}};
}
export function validateVenueCapabilitiesEvent(state:WorldState,event:DomainEvent):void {
  if(event.type!=='VenueCapabilitiesEnabledV1'||event.actorId!==null||event.visibility!=='INTERNAL'||
     event.authorizationRef!==null||event.affectedIds.length!==0)fail('Venue contract must be a host-only internal event');
  const p=event.payload;
  if(p.contractVersion!==1||!Array.isArray(p.definitions))fail('Invalid contract payload');
  const prepared=prepareVenueCapabilitiesEnable(state,p.definitions as VenueDefinitionV1[]);
  if(canonical(prepared.payload)!==canonical(p))fail('Malformed venue contract');
}
export function enabledVenueRegistry(state:WorldState,event:DomainEvent):VenueRegistryV1 {
  validateVenueCapabilitiesEvent(state,event);
  return {contractVersion:1,enabledByEventId:event.eventId,
    venues:Object.fromEntries((event.payload.definitions as VenueDefinitionV1[]).map(v=>[v.locationId,clone(v)]))};
}
export function validateVenueRegistry(state:WorldState):void {
  const registry=state.venueRegistry;
  if(!registry)return;
  if(registry.contractVersion!==1||typeof registry.enabledByEventId!=='string'||
     registry.enabledByEventId!==`${state.worldId}:${Number(registry.enabledByEventId.slice(state.worldId.length+1))}`)
    fail('Bad venue provenance');
  const number=Number(registry.enabledByEventId.slice(state.worldId.length+1));
  if(!Number.isSafeInteger(number)||number<2||number>state.version)fail('Venue enablement event outside history');
  const definitions=Object.values(registry.venues??{});
  validDefinitions(state,definitions);
  if(definitions.some(v=>registry.venues[v.locationId]!==v))fail('Invalid venue map');
}
export {venueOpen} from './activity-policy.js';
export function venueSupportsSocial(state:WorldState,locationId:string,at:number):boolean {
  if(!state.venueRegistry)return state.portablePersonalities?false:(locationId==='cafe'||locationId==='park');
  const v=state.venueRegistry.venues[locationId];
  return !!v&&v.capabilities.includes('SOCIAL')&&v.capabilities.includes('CONVERSATION')&&venueOpen(v,at);
}
/** True for a registered social venue regardless of whether it is open right now. */
export function socialVenueDefined(state:WorldState,locationId:string):boolean {
  if(!state.venueRegistry)return state.portablePersonalities?false:['cafe','park','hall','library','bookstore'].includes(locationId);
  return !!state.venueRegistry.venues[locationId]?.capabilities.includes('SOCIAL');
}
/** A reachable, currently open venue. No attendance is predicted or invented. */
export function selectSocialVenue(state:WorldState,personId:string,fromId:string,at:number,rng:number,
   steps:(from:string,to:string)=>number,memoryPreferredId?:string):string|null {
  if(!state.venueRegistry)return state.portablePersonalities?null:memoryPreferredId??((rng&1)?'cafe':'park');
  const agent=state.scheduler.agents[personId];
  const profile=activityProfileFor(state,personId);
  // Host-authored place tags influence the score, not fixed IDs or scene scripts.
  const interests=new Set(profile?.interests??[]);
  const affinity=(id:string)=>(state.portablePlaceTags?.[id]??[]).reduce((sum,tag)=>sum+(interests.has(tag)?12:0),0);
  return rankSocialVenue(Object.values(state.venueRegistry.venues),agent?.needs,profile,at,rng,
    to=>steps(fromId,to),memoryPreferredId,affinity);
}
