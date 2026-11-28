import {venueSupportsSocial} from './venue-capabilities.js';
/** P1.0 experimental: bounded, event-derived *lightweight* social population.
 * Guests are NOT scheduled NPCs. They consume no LLM tokens and have no private cognition.
 * A guest becomes a full autonomous NPC only through a future explicit migration.
 */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change,DomainEvent,WorldState} from './types.js';
import {generateContactBlueprint,initialContactReaction,validateContactBlueprint} from './character-generator.js';
import type {ContactBlueprint} from './character-generator.js';
import {opportunityKinds} from './social-opportunity-kinds.js';
import type {Opportunity,RecognizeRequest} from './social-opportunity.js';

const DAY=1440;
export const MAX_GUESTS=96;
export const MAX_ARCHIVED_GUESTS=4096;
export type GuestOrigin='RULED_ENCOUNTER'|'AUTHOR_SKETCH';
export type GuestReaction='AUTO'|'POSITIVE'|'NEUTRAL'|'NEGATIVE';
export interface Guest {
  id:string;name:string;sentences:string[];origin:GuestOrigin;sourceEventId:string;
  metById:string;firstMetAt:number;lastMetAt:number;locationId:string;
  meetings:number;affinity:number;status:'LOCAL'|'MOVED_AWAY';blueprint?:ContactBlueprint;
  introduction?:{opportunityEventId:string;opportunityKind:string;introducedById:string|null;evidence:'HOST_ATTESTED';targetKey:string;historyEventId?:string};
}
export interface Population {schemaVersion:1;lastDiscoveryAt:number;guests:Record<string,Guest>;archived?:Record<string,Guest>}
const names=['Alex','Charlie','Deniz','Robin','Sam','Kim','Jules','Lou','Toni','Mika','Nika','Elif','Jo','Luca','Pia','Noah'];
const traits=[
  'Mag spontane Abende, zieht aber klare Grenzen.',
  'Ist eher zurückhaltend und öffnet sich nur langsam.',
  'Hat viel Humor, braucht zwischendurch Zeit allein.',
  'Ist gern unter Menschen, sagt aber auch ehrlich Nein.',
  'Interessiert sich für Musik und neue Bekanntschaften.',
  'Schätzt Verlässlichkeit mehr als große Versprechen.',
  'Probiert gern Neues aus und bleibt nicht lange an einem Ort.',
  'Beobachtet erst einmal, bevor Vertrauen entsteht.'
];
function requireGuest(ok:unknown,reason:string):asserts ok {if(!ok)throw new WorldError('INVALID_POPULATION',reason);}
function strict(o:unknown,keys:string[]):void{
  requireGuest(o&&typeof o==='object'&&!Array.isArray(o),'Invalid guest request');
  requireGuest(JSON.stringify(Object.keys(o).sort())===JSON.stringify([...keys].sort()),'Unknown guest request keys');
}
export function initialPopulation(at:number):Population{return {schemaVersion:1,lastDiscoveryAt:at-7*DAY,guests:{},archived:{}};}
function slot(state:WorldState,actorId:string,locationId:string):void{
  const agent=state.scheduler.agents[actorId];
  requireGuest(state.intelligence?.socialNetwork&&state.people[actorId]?.kind==='NPC'&&agent&&
    agent.locationId===locationId&&agent.transit===null&&
    (state.venueRegistry?venueSupportsSocial(state,locationId,state.simMinute):['cafe','park','hall'].includes(locationId))&&state.locations[locationId],
    'A real, co-located active NPC is required');
}

/** Keep only up to MAX_GUESTS warm identities. Cold identities remain in a
 * cheaper no-scheduler archive, with their ID, provenance and last relationship.
 * A later verified reunion can restore the very same person. No LLM calls.
 */
function candidateForArchive(pop:Population,state:WorldState):Guest|undefined {
  return Object.values(pop.guests).filter(g=>state.simMinute-g.lastMetAt>=30*DAY&&
    state.intelligence?.socialNetwork?.lifecycle?.roster[g.id]?.tier!=='FOCUS')
    .sort((a,b)=>a.lastMetAt-b.lastMetAt||(a.id<b.id?-1:a.id>b.id?1:0))[0];
}
function hasRoom(pop:Population,state:WorldState):boolean {
  return Object.keys(pop.guests).length<MAX_GUESTS||
    (Object.keys(pop.archived??{}).length<MAX_ARCHIVED_GUESTS&&!!candidateForArchive(pop,state));
}
function makeRoom(pop:Population,state:WorldState):void {
  if(Object.keys(pop.guests).length<MAX_GUESTS)return;
  const victim=candidateForArchive(pop,state);
  requireGuest(victim&&Object.keys(pop.archived??{}).length<MAX_ARCHIVED_GUESTS,'Active population budget reached');
  (pop.archived??={})[victim.id]=victim;
  delete pop.guests[victim.id];
}

function newGuest(state:WorldState,id:string,name:string,sentences:string[],origin:GuestOrigin,
    sourceEventId:string,metById:string,locationId:string,affinity:number):Guest {
  const blueprint=generateContactBlueprint(state.rng.generation,id,origin==='AUTHOR_SKETCH'?sentences:[],state.intelligence?.socialNetwork?.graph?2:1);
  return {id,name,sentences:clone(origin==='RULED_ENCOUNTER'?blueprint.summary:sentences),origin,sourceEventId,metById,blueprint,
    firstMetAt:state.simMinute,lastMetAt:state.simMinute,locationId,meetings:1,affinity,
    status:'LOCAL'};
}
/** A trusted author's few sentences introduce a cheap contact, never an NPC schedule. */
export function prepareGuestIntroduction(state:WorldState,req:{sketchId:string;actorId:string;locationId:string}):Change{
  strict(req,['sketchId','actorId','locationId']);
  const net=state.intelligence?.socialNetwork,pop=net?.population;
  requireGuest(net&&pop&&!net.origins&&hasRoom(pop,state),'Legacy guest introduction disabled in P1.1; use a sourced opportunity');
  const sketch=net.sketches[req.sketchId];
  requireGuest(sketch?.status==='DRAFT'&&!pop.guests[req.sketchId],'Unknown or already introduced sketch');
  slot(state,req.actorId,req.locationId);
  return {type:'GuestIntroduced',actorId:null,affectedIds:[req.actorId],visibility:'INTERNAL',payload:{request:clone(req)}};
}
/** Follow-up meetings can recover a faded contact; they never invent a transcript. */
export function prepareGuestMeeting(state:WorldState,req:{guestId:string;actorId:string;locationId:string;reaction:GuestReaction}):Change{
  strict(req,['guestId','actorId','locationId','reaction']);
  requireGuest(!state.intelligence?.socialNetwork?.graph,'P1.2 reunions require a sourced social opportunity');
  const pop=state.intelligence?.socialNetwork?.population;
  const guest=pop?.guests[req.guestId]??pop?.archived?.[req.guestId];
  requireGuest(!pop?.archived?.[req.guestId]||hasRoom(pop,state),'Cannot restore archived guest at active cap');
  requireGuest(guest&&guest.status==='LOCAL'&&['AUTO','POSITIVE','NEUTRAL','NEGATIVE'].includes(req.reaction)&&
    state.simMinute>guest.lastMetAt&&state.simMinute-guest.lastMetAt>=30,
    'Unknown, unavailable or immediate repeat guest');
  slot(state,req.actorId,req.locationId);
  return {type:'GuestMetAgain',actorId:null,affectedIds:[req.actorId],visibility:'INTERNAL',payload:{request:clone(req)}};
}
export function prepareGuestRelocation(state:WorldState,req:{guestId:string;reason:'RELOCATION'}):Change{
  strict(req,['guestId','reason']);
  requireGuest(req.reason==='RELOCATION'&&state.intelligence?.socialNetwork?.population?.guests[req.guestId]?.status==='LOCAL'&&
    state.intelligence?.socialNetwork?.lifecycle?.roster[req.guestId]?.tier!=='FOCUS',
    'Only a known local guest can move away');
  return {type:'GuestRelocated',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(req)}};
}
const clamp=(n:number)=>Math.max(-100,Math.min(100,n));
export function applyGuestEvent(state:WorldState,e:DomainEvent):void{
  const net=state.intelligence!.socialNetwork!,pop=net.population!;
  if(e.type==='GuestIntroduced'){
    const r=e.payload.request as {sketchId:string;actorId:string;locationId:string},sketch=net.sketches[r.sketchId];
    makeRoom(pop,state);
    pop.guests[sketch.id]=newGuest(state,sketch.id,sketch.name,sketch.sentences,'AUTHOR_SKETCH',e.eventId,r.actorId,r.locationId,0);
    sketch.status='INTRODUCED';
  }else if(e.type==='GuestMetAgain'){
    const r=e.payload.request as {guestId:string;actorId:string;locationId:string;reaction:GuestReaction};
    let guest=pop.guests[r.guestId];
    if(!guest){
      guest=pop.archived![r.guestId];
      makeRoom(pop,state);
      delete pop.archived![r.guestId];
      pop.guests[r.guestId]=guest;
    }
    guest.lastMetAt=state.simMinute;guest.locationId=r.locationId;guest.meetings++;
    const reaction=r.reaction==='AUTO'?initialContactReaction(guest.blueprint??generateContactBlueprint(state.rng.generation,guest.id),
      r.actorId,state.rng.generation,guest.meetings):r.reaction;
    guest.affinity=clamp(guest.affinity+(reaction==='POSITIVE'?8:reaction==='NEGATIVE'?-12:0));
  }else if(e.type==='GuestRelocated'){
    const r=e.payload.request as {guestId:string;reason:'RELOCATION'};
    pop.guests[r.guestId].status='MOVED_AWAY';
  }
}
/** Emergent introductions from confirmed, co-located NPC encounters.
 * Only one extra person is abstractly encountered, at most once per 7 days.
 * No fake player decisions, LLM, full agents or scheduled tasks.
 */
export function maybeDiscoverGuest(state:WorldState,e:DomainEvent):void{
  const pop=state.intelligence?.socialNetwork?.population;
  if(!pop||state.intelligence?.socialNetwork?.origins||!hasRoom(pop,state)||state.simMinute-pop.lastDiscoveryAt<7*DAY)return;
  const actorId=String(e.payload.initiatorId),agent=state.scheduler.agents[actorId];
  if(!agent||!(state.venueRegistry?venueSupportsSocial(state,agent.locationId,state.simMinute):
    ['cafe','park','hall'].includes(agent.locationId)))return;
  const k=(Math.imul(e.seq,1103515245)+state.rng.generation)>>>0;
  if(k%4!==0)return;
  const id=`guest:${e.seq}`,name=names[k%names.length];
  if(pop.guests[id])return;
  makeRoom(pop,state);
  pop.guests[id]=newGuest(state,id,name,[traits[(k>>>5)%traits.length]],'RULED_ENCOUNTER',
    e.eventId,actorId,agent.locationId,(k>>>9)%41-20);
  pop.lastDiscoveryAt=state.simMinute;
}

/** P1.1: explicit host-attested co-presence; anonymous attendees are NOT
 * persistent identities until a contact event is actually committed. */
export function canAdmitGuest(state:WorldState):boolean {
  const pop=state.intelligence?.socialNetwork?.population;
  return !!pop&&hasRoom(pop,state);
}
export function admitOpportunityGuest(state:WorldState,e:DomainEvent,o:Opportunity,r:RecognizeRequest):void {
  const net=state.intelligence!.socialNetwork!,pop=net.population!;
  const isSketch=r.target.kind==='SKETCH';
  const id=r.target.kind==='SKETCH'?r.target.id:`guest:${e.seq}`;
  const name=isSketch?net.sketches[id].name:names[(Math.imul(e.seq,1103515245)+state.rng.generation>>>0)%names.length];
  const sentences=isSketch?net.sketches[id].sentences:[];
  makeRoom(pop,state);
  const g=newGuest(state,id,name,sentences,isSketch?'AUTHOR_SKETCH':'RULED_ENCOUNTER',
    e.eventId,r.actorId,o.locationId,0);
  const reaction=r.reaction==='AUTO'?initialContactReaction(g.blueprint!,r.actorId,state.rng.generation,1):r.reaction;
  g.affinity=reaction==='POSITIVE'?8:reaction==='NEGATIVE'?-12:0;
  g.introduction={opportunityEventId:o.eventId,opportunityKind:o.kind,introducedById:r.introducedById,
    evidence:'HOST_ATTESTED',...(o.historyId?{historyEventId:state.intelligence!.socialNetwork!.graph!.histories[o.historyId].eventId}:{}),targetKey:isSketch?`sketch:${id}`:`ambient:${r.target.kind==='AMBIENT'?r.target.seat:0}`};
  pop.guests[id]=g;
  if(isSketch)net.sketches[id].status='INTRODUCED';
}

/** Pure projection: inactivity has no per-guest tick, API call, or event explosion. */
export function guestPhase(guest:Guest,at:number):'CITY'|'FRONTIER'|'ARCHIVED'|'MOVED_AWAY'{
  if(guest.status==='MOVED_AWAY')return 'MOVED_AWAY';
  const age=at-guest.lastMetAt;
  return age>180*DAY?'ARCHIVED':age>30*DAY?'FRONTIER':'CITY';
}
export function populationView(state:WorldState){
  const pop=state.intelligence?.socialNetwork?.population;
  requireGuest(pop,'Population not initialized');
  const guests=Object.values(pop.guests).map(g=>({id:g.id,name:g.name,metById:g.metById,
    affinity:g.affinity,meetings:g.meetings,origin:g.origin,phase:guestPhase(g,state.simMinute),
    tier:state.intelligence?.socialNetwork?.lifecycle?.roster[g.id]?.tier??'LIGHT',
    fullAgent:false,lastMetAt:g.lastMetAt})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return {schemaVersion:1,simMinute:state.simMinute,cap:MAX_GUESTS,fullAgentCount:Object.keys(state.scheduler.agents).length,
    guestCount:guests.length,dynamicFocusCount:guests.filter(g=>g.tier==='FOCUS').length,archivedCount:Object.keys(pop.archived??{}).length,generated:guests.filter(g=>g.origin==='RULED_ENCOUNTER').length,
    guests,estimatedGuestLLMCalls:0,estimatedGuestSchedulerTasks:0};
}
export function validatePopulation(state:WorldState):void{
  const pop=state.intelligence?.socialNetwork?.population;if(!pop)return;
  requireGuest(pop.schemaVersion===1&&Number.isSafeInteger(pop.lastDiscoveryAt)&&pop.lastDiscoveryAt<=state.simMinute&&
    Object.keys(pop.guests).length<=MAX_GUESTS&&Object.keys(pop.archived??{}).length<=MAX_ARCHIVED_GUESTS&&
    !Object.keys(pop.guests).some(id=>Object.hasOwn(pop.archived??{},id)), 'Invalid guest population budget');
  for(const [id,g] of [...Object.entries(pop.guests),...Object.entries(pop.archived??{})]){
    requireGuest(id===g.id&&/^(guest:[0-9]+|candidate:[a-z0-9_-]{1,64})$/.test(id)&&
      typeof g.name==='string'&&g.name.length>0&&g.name.length<=80&&g.sentences.length>0&&g.sentences.length<=4&&
      g.sentences.every(s=>typeof s==='string'&&s.length<=350)&&
      (state.people[g.metById]?.kind==='NPC'||!!state.intelligence?.socialNetwork?.graph&&!!(pop.guests[g.metById]??pop.archived?.[g.metById]))&&g.metById!==id&&state.locations[g.locationId]&&g.sourceEventId.startsWith(`${state.worldId}:`)&&
      (g.blueprint===undefined||validateContactBlueprint(g.blueprint))&&g.firstMetAt<=g.lastMetAt&&g.lastMetAt<=state.simMinute&&Number.isSafeInteger(g.meetings)&&g.meetings>=1&&
      Number.isSafeInteger(g.affinity)&&g.affinity>=-100&&g.affinity<=100&&
      ['RULED_ENCOUNTER','AUTHOR_SKETCH'].includes(g.origin)&&['LOCAL','MOVED_AWAY'].includes(g.status)&&
      (g.introduction===undefined||
        (g.introduction.opportunityEventId.startsWith(state.worldId+':')&&
        g.introduction.evidence==='HOST_ATTESTED'&&
        opportunityKinds(state).includes(g.introduction.opportunityKind)&&
        (g.introduction.introducedById===null||state.people[g.introduction.introducedById]?.kind==='NPC'||!!state.intelligence?.socialNetwork?.graph&&!!(pop.guests[g.introduction.introducedById]??pop.archived?.[g.introduction.introducedById]))&&
        typeof g.introduction.targetKey==='string')), 
      'Corrupt lightweight guest projection');
  }
}
