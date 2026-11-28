/** P1.0: explicit, opt-in social start state. No speculative past or forced relationships. */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import {initialPopulation,populationView} from './population.js';
import type {Population} from './population.js';
import {initialAdaptation,behavioralDisposition} from './adaptation.js';
import type {AdaptationState} from './adaptation.js';
import type {SocialGraph} from './social-graph.js';
import type {ContactLifecycle} from './contact-lifecycle.js';
import type {LightPresence} from './light-presence.js';
import type {WitnessLedger} from './observed-presence.js';
import type {SocialOrigins} from './social-opportunity.js';
function ensure(ok:unknown,message:string):asserts ok {if(!ok)throw new WorldError('INVALID_SOCIAL_NETWORK',message);}
import type {Change,DomainEvent,WorldState} from './types.js';

export type ContactStyle='OPEN'|'SELECTIVE'|'RARE';
export interface SocialNetworkConfig {
  schemaVersion:1;
  focusIds:[string,string];
  playerAgency:'CONSENT_REQUIRED';
  observerEnabled:true;
  contacts:{personId:string;style:ContactStyle;avoidIds:string[]}[];
  newTies:{fromId:string;toId:string;familiarity:number;sympathy:number;trust:number}[];
}
export interface CharacterSketch {
  id:string; name:string; sentences:string[]; source:'AUTHOR'; createdAt:number;
  status:'DRAFT'|'INTRODUCED';
}
export interface SocialNetworkState {
  schemaVersion:1;configuredByEventId:string;configuredAt?:number;config:SocialNetworkConfig;
  lastContactAt:Record<string,number>;pairLastContactAt?:Record<string,number>;
  departures:Record<string,{status:'MOVED_AWAY'|'ARCHIVED';reason:'RELOCATION'|'LOSS_OF_CONTACT';at:number;note:string}>;
  sketches:Record<string,CharacterSketch>;
  population?:Population;adaptation?:AdaptationState;origins?:SocialOrigins;graph?:SocialGraph;lifecycle?:ContactLifecycle;lightPresence?:LightPresence;witnesses?:WitnessLedger;
}
const int=(x:unknown,min:number,max:number)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max;
const own=(x:object,keys:string[])=>{
  ensure(x!==null&&typeof x==='object'&&!Array.isArray(x)&&
    JSON.stringify(Object.keys(x).sort())===JSON.stringify(keys.sort()),'Invalid social network fields');
};
export function validateSocialNetworkConfig(state:WorldState,config:SocialNetworkConfig):void {
  own(config,['schemaVersion','focusIds','playerAgency','observerEnabled','contacts','newTies']);
  ensure(config.schemaVersion===1&&config.playerAgency==='CONSENT_REQUIRED'&&config.observerEnabled===true&&
    Array.isArray(config.focusIds)&&config.focusIds.length===2&&config.focusIds[0]!==config.focusIds[1]&&
    config.focusIds.every(id=>state.people[id]?.kind==='NPC'),'Invalid social network focus / agency');
  ensure(Array.isArray(config.contacts)&&Array.isArray(config.newTies)&&config.contacts.length<=64&&config.newTies.length<=128,
    'Oversized social network');
  const seenContacts=new Set<string>();
  for(const c of config.contacts){
    own(c,['personId','style','avoidIds']);
    ensure(state.people[c.personId]?.kind==='NPC'&&!seenContacts.has(c.personId)&&
      ['OPEN','SELECTIVE','RARE'].includes(c.style)&&Array.isArray(c.avoidIds)&&c.avoidIds.length<=32&&
      new Set(c.avoidIds).size===c.avoidIds.length&&c.avoidIds.every(id=>state.people[id]?.kind==='NPC'&&id!==c.personId),
      'Invalid contact preferences');seenContacts.add(c.personId);
  }
  const seenTies=new Set<string>();
  for(const r of config.newTies){
    own(r,['fromId','toId','familiarity','sympathy','trust']);
    const key=`${r.fromId}:${r.toId}`;
    ensure(state.people[r.fromId]?.kind==='NPC'&&state.people[r.toId]?.kind==='NPC'&&r.fromId!==r.toId&&
      !seenTies.has(key)&&!state.relationships.some(x=>x.fromId===r.fromId&&x.toId===r.toId)&&
      int(r.familiarity,0,100)&&int(r.sympathy,-100,100)&&int(r.trust,-100,100),
      'Invalid or already existing directed tie');seenTies.add(key);
  }
}
export function prepareSocialNetwork(state:WorldState,config:SocialNetworkConfig):Change {
  ensure(state.intelligence&&!state.intelligence.socialNetwork,'Requires P0.9 and one explicit social-network opt-in');
  validateSocialNetworkConfig(state,config);
  return {type:'SocialNetworkConfigured',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{config:clone(config)}};
}
export function applySocialNetwork(state:WorldState,e:DomainEvent):void {
  const config=clone(e.payload.config) as SocialNetworkConfig;
  const lastContactAt=Object.fromEntries(config.contacts.map(c=>[c.personId,state.simMinute]));
  for(const id of config.focusIds)lastContactAt[id]??=state.simMinute;
  state.intelligence!.socialNetwork={schemaVersion:1,configuredByEventId:e.eventId,configuredAt:state.simMinute,config,lastContactAt,pairLastContactAt:{},departures:{},sketches:{},population:initialPopulation(state.simMinute),adaptation:initialAdaptation()};
  for(const r of config.newTies)state.relationships.push({...r});
}
/** Narrative sketch records the author's sentences, not unverified AI-derived history. */
export function prepareCharacterSketch(state:WorldState,profile:{id:string;name:string;sentences:string[]}):Change {
  const net=state.intelligence?.socialNetwork;
  ensure(net,'Social network opt-in is required');
  own(profile,['id','name','sentences']);
  ensure(typeof profile.id==='string'&&/^candidate:[a-z0-9_-]{1,64}$/.test(profile.id)&&
    !net.sketches[profile.id]&&!state.people[profile.id]&&typeof profile.name==='string'&&
    profile.name.trim().length>=1&&profile.name.length<=80&&Array.isArray(profile.sentences)&&
    profile.sentences.length>=1&&profile.sentences.length<=4&&profile.sentences.every(line=>
    typeof line==='string'&&line.trim().length>=5&&line.length<=350),'Invalid character sketch');
  return {type:'CharacterSketchRegistered',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{profile:clone(profile)}};
}
export function prepareContactDeparture(state:WorldState,request:{personId:string;status:'MOVED_AWAY'|'ARCHIVED';reason:'RELOCATION'|'LOSS_OF_CONTACT';note:string}):Change {
  const net=state.intelligence?.socialNetwork;
  ensure(net,'Social network opt-in is required');
  own(request,['personId','status','reason','note']);
  ensure(state.people[request.personId]?.kind==='NPC'&&
    ['MOVED_AWAY','ARCHIVED'].includes(request.status)&&
    ['RELOCATION','LOSS_OF_CONTACT'].includes(request.reason)&&
    typeof request.note==='string'&&request.note.trim().length>=5&&request.note.length<=200&&
    !net.departures[request.personId]&&
    !state.intelligence?.pending.some(p=>p.senderId===request.personId||p.recipientId===request.personId)&&
    !state.intelligence?.conversations.some(c=>c.status!=='CLOSED'&&c.participants.includes(request.personId)),
    'Invalid or unresolved departure');
  return {type:'ContactDeparted',actorId:null,affectedIds:[request.personId],visibility:'INTERNAL',payload:{request:clone(request)}};
}
export function applySocialNetworkLifecycle(state:WorldState,e:DomainEvent):void {
  const net=state.intelligence!.socialNetwork!;
  if(e.type==='CharacterSketchRegistered'){
    const p=e.payload.profile as {id:string;name:string;sentences:string[]};
    net.sketches[p.id]={...clone(p),source:'AUTHOR',status:'DRAFT',createdAt:state.simMinute};
  } else if(e.type==='ContactDeparted'){
    const r=e.payload.request as {personId:string;status:'MOVED_AWAY'|'ARCHIVED';reason:'RELOCATION'|'LOSS_OF_CONTACT';note:string};
    net.departures[r.personId]={status:r.status,reason:r.reason,at:state.simMinute,note:r.note};
  }
}
export function markActualContact(state:WorldState,a:string,b:string):void {
  const net=state.intelligence?.socialNetwork;
  if(!net)return;
  net.lastContactAt[a]=state.simMinute;net.lastContactAt[b]=state.simMinute;
  (net.pairLastContactAt??={})[`${a}:${b}`]=state.simMinute;
  net.pairLastContactAt[`${b}:${a}`]=state.simMinute;
}
/** A 30/90-day visibility projection. No source record, history or NPC is deleted. */
export function contactPhase(state:WorldState,id:string):'ACTIVE'|'DISTANT'|'OUT_OF_CIRCLE'|'MOVED_AWAY'|'ARCHIVED' {
  const net=state.intelligence?.socialNetwork;
  if(!net)return 'ACTIVE';
  if(net.departures[id])return net.departures[id].status;
  const last=net.lastContactAt[id]??state.simMinute;
  const elapsed=state.simMinute-last;
  return elapsed>90*1440?'OUT_OF_CIRCLE':elapsed>30*1440?'DISTANT':'ACTIVE';
}
/** Passive distance never erases relationship history. Reunions reactivate a pair.
 * Trust remains a separate evidence-bearing dimension, not a global memory wipe.
 */
export function tieProjection(state:WorldState,fromId:string,toId:string){
  const r=state.relationships.find(r=>r.fromId===fromId&&r.toId===toId);
  const last=state.intelligence?.socialNetwork?.pairLastContactAt?.[`${fromId}:${toId}`];
  const at=last===undefined?(state.intelligence?.socialNetwork?.configuredAt??state.simMinute):last;
  const ageDays=Math.floor(Math.max(0,state.simMinute-(typeof at==='number'?at:state.simMinute))/1440);
  const decay=Math.max(0,Math.floor((ageDays-30)/7));
  return {fromId,toId,phase:ageDays>180?'ARCHIVED':ageDays>60?'DISTANT':'CONNECTED',
    recentFamiliarity:Math.max(0,(r?.familiarity??0)-decay),
    recordedFamiliarity:r?.familiarity??0};
}
/** P1.0 policy applies only when explicitly installed. It cannot make an NPC a player. */
export function contactAllowed(state:WorldState,senderId:string,recipientId:string):boolean {
  const net=state.intelligence?.socialNetwork?.config;
  if(!net)return true;
  const a=net.contacts.find(c=>c.personId===senderId),b=net.contacts.find(c=>c.personId===recipientId);
  return !['OUT_OF_CIRCLE','MOVED_AWAY','ARCHIVED'].includes(contactPhase(state,senderId))&&
    !['OUT_OF_CIRCLE','MOVED_AWAY','ARCHIVED'].includes(contactPhase(state,recipientId))&&
    !a?.avoidIds.includes(recipientId)&&!b?.avoidIds.includes(senderId)&&
    a?.style!=='RARE'&&b?.style!=='RARE';
}
export function socialNetworkView(state:WorldState){
  const net=state.intelligence?.socialNetwork;
  ensure(net,'Social network not configured');
  return {schemaVersion:1,simMinute:state.simMinute,focusIds:[...net.config.focusIds],
    playerAgency:net.config.playerAgency,observerEnabled:net.config.observerEnabled,
    people:net.config.contacts.map(c=>({personId:c.personId,style:c.style,phase:contactPhase(state,c.personId)})),
    draftCount:Object.values(net.sketches).filter(x=>x.status==='DRAFT').length,
    population:net.population?populationView(state):null,
    development:Object.fromEntries(net.config.focusIds.map(id=>[id,behavioralDisposition(state,id)])),
    ties:state.relationships.map(r=>({...r,...tieProjection(state,r.fromId,r.toId)}))};
}
