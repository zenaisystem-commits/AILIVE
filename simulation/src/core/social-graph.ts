import {recordLightExperience,prepareExperienceBridge} from './social-experience.js';
import type {SocialExperienceBridge} from './social-experience.js';
/** Sparse, directed social graph for lightweight people. No agent ticks, LLMs,
 * global friendship levels or omniscient NPC reads. All changes have a cause.
 */
import {canonical,clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change,DomainEvent,WorldState} from './types.js';
import {migratePersonality,personalityAt,validatePersonalityV2} from './personality-v2.js';
import type {PersonalityProfileV2} from './personality-v2.js';
import type {Opportunity} from './social-opportunity.js';

export const GRAPH_LIMITS=Object.freeze({edges:8192,histories:512,pairsPerResolution:12,pairGap:360});
export const GRAPH_EVENTS=new Set(['SocialExperienceBridgeEnabled','SocialGraphEnabled','SharedHistoryConfirmed','SocialGraphEncountered','SocialGraphOpportunityResolved']);
export interface SocialEdge {
  fromId:string;toId:string;affinity:number;trust:number;familiarity:number;closeness:number;
  meetings:number;firstAt:number;lastAt:number;sourceEventId:string;lastEventId:string;sourceOpportunityId:string|null;firstLocationId:string;sourceKind:string;
}
export interface SharedHistory {id:string;kind:'SCHOOL'|'FAMILY'|'ACQUAINTANCE';personIds:[string,string];label:string;eventId:string;at:number;}
export interface SocialGraph {
  schemaVersion:1;ruleVersion:1;enabledByEventId:string;experienceBridge?:SocialExperienceBridge;
  presence:Record<string,{at:number;locationId:string}>;profiles:Record<string,PersonalityProfileV2>;edges:Record<string,SocialEdge>;histories:Record<string,SharedHistory>;
}
export interface HistoryRequest {id:string;kind:'SCHOOL'|'FAMILY'|'ACQUAINTANCE';personIds:[string,string];label:string;}
export type GraphInteraction='AUTO'|'CONVERSATION'|'SHARED_ACTIVITY'|'SUPPORT'|'CONFLICT';
export interface GraphEncounterRequest {opportunityId:string;personIds:[string,string];interaction:GraphInteraction;}
interface Outcome {personIds:[string,string];interaction:GraphInteraction;engaged:boolean;reactions:[number,number];}
export const edgeKey=(a:string,b:string)=>JSON.stringify([a,b]);
function fail(ok:unknown,msg:string):asserts ok {if(!ok)throw new WorldError('INVALID_SOCIAL_GRAPH',msg);}
function exact(o:unknown,keys:string[]):void {fail(!!o&&typeof o==='object'&&!Array.isArray(o)&&canonical(Object.keys(o).sort())===canonical(keys.sort()),'Incorrect graph fields');}
const num=(v:unknown,lo:number,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&Number(v)>=lo&&Number(v)<=hi;
const clamp=(v:number,lo=-100,hi=100)=>Math.max(lo,Math.min(hi,v));
export function socialHash(s:string):number {let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619)>>>0;return x;}
export function guestFor(state:WorldState,id:string){const p=state.intelligence?.socialNetwork?.population;return p?.guests[id]??p?.archived?.[id];}
export function isSocialPerson(state:WorldState,id:string,sketches=false):boolean {
  return state.people[id]?.kind==='NPC'||!!guestFor(state,id)||(sketches&&state.intelligence?.socialNetwork?.sketches[id]?.status==='DRAFT');
}
function graphFor(state:WorldState):SocialGraph {const g=state.intelligence?.socialNetwork?.graph;fail(g,'P1.2 explicit opt-in required');return g;}
export function prepareGraphEnable(state:WorldState):Change {
  fail(state.intelligence?.socialNetwork?.origins&&!state.intelligence.socialNetwork.graph&&state.characters,'P1.1 required; P1.2 already enabled');
  // An old identity without a blueprint cannot be silently invented by migration.
  for(const id of [...state.characters.profiles.map(p=>p.personId),
    ...Object.keys(state.intelligence.socialNetwork.population!.guests),
    ...Object.keys(state.intelligence.socialNetwork.population!.archived??{})])migratePersonality(state,id);
  return {type:'SocialGraphEnabled',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{schemaVersion:1,ruleVersion:1}};
}
export function prepareSharedHistory(state:WorldState,r:HistoryRequest):Change {
  exact(r,['id','kind','personIds','label']);const graph=graphFor(state);
  fail(typeof r.id==='string'&&/^history:[a-z0-9_-]{1,64}$/.test(r.id)&&!graph.histories[r.id]&&
    Object.keys(graph.histories).length<GRAPH_LIMITS.histories&&['SCHOOL','FAMILY','ACQUAINTANCE'].includes(r.kind)&&
    Array.isArray(r.personIds)&&r.personIds.length===2&&r.personIds[0]!==r.personIds[1]&&
    r.personIds.every(id=>typeof id==='string'&&isSocialPerson(state,id,true))&&
    typeof r.label==='string'&&r.label.trim().length>=5&&r.label.length<=200,'Invalid author-confirmed shared history');
  return {type:'SharedHistoryConfirmed',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(r)}};
}
/** Materialized attendees keep their source identity within this opportunity. */
export function opportunityAttendees(state:WorldState,o:Opportunity):string[] {
  const pop=state.intelligence!.socialNetwork!.population!;
  return [...new Set([...o.participantIds,...o.guestIds??[],
    ...[...Object.values(pop.guests),...Object.values(pop.archived??{})]
      .filter(g=>g.introduction?.opportunityEventId===o.eventId).map(g=>g.id)])].sort();
}
function isPresent(state:WorldState,o:Opportunity,id:string):boolean {
  if(!opportunityAttendees(state,o).includes(id))return false;
  if(state.people[id]){const a=state.scheduler.agents[id];return state.people[id].kind==='NPC'&&a?.locationId===o.locationId&&a.transit===null&&!state.intelligence!.socialNetwork!.departures[id];}
  const presence=graphFor(state).presence[id];
  return guestFor(state,id)?.status==='LOCAL'&&presence?.locationId===o.locationId&&presence.at>=o.at; // explicitly host-attested, no fake full scheduler
}
function activeOpportunity(state:WorldState,id:string):Opportunity {
  graphFor(state);const o=state.intelligence!.socialNetwork!.origins!.opportunities[id];
  fail(o&&state.simMinute>=o.at&&state.simMinute<=o.expiresAt,'Unknown/expired encounter source');return o;
}
function cooldown(state:WorldState,a:string,b:string):boolean {
  const graph=graphFor(state),edge=graph.edges[edgeKey(a,b)]??graph.edges[edgeKey(b,a)];
  return !edge||state.simMinute-edge.lastAt>=GRAPH_LIMITS.pairGap;
}
function validatePair(state:WorldState,o:Opportunity,ids:[string,string]):void {
  fail(Array.isArray(ids)&&ids.length===2&&ids[0]!==ids[1]&&ids.every(id=>typeof id==='string'&&isPresent(state,o,id))&&
    ids.some(id=>!!guestFor(state,id)),'A sourced, co-present pair including a lightweight person is required');
  fail(cooldown(state,...ids),'Repeated pair exceeds encounter rate limit');
}
function pairOutcomes(state:WorldState,o:Opportunity,ids:[string,string],kind:GraphInteraction,initialReaction?:number):Outcome {
  const graph=graphFor(state),ordinal=(graph.edges[edgeKey(...ids)]?.meetings??0)+1;
  const reactions=ids.map((from,i)=>{
    if(i===0&&initialReaction!==undefined)return initialReaction;
    const p=personalityAt(state,from).effective,other=personalityAt(state,ids[1-i]).effective;
    const old=graph.edges[edgeKey(from,ids[1-i])];
    const similarity=10-Math.abs(p.spontaneity-other.spontaneity)-Math.abs(p.reliability-other.reliability);
    const jitter=socialHash(`${state.rng.generation}:${from}:${ids[1-i]}:${ordinal}:${kind}`)%21-10;
    const score=Math.floor((p.trust+p.sociability-p.conflictResponse+similarity+jitter+(old?.affinity??0)/10)/5);
    return kind==='CONFLICT'?-Math.max(2,Math.floor(p.sensitivity/2)+p.conflictResponse):
      kind==='SUPPORT'?Math.max(2,Math.floor(p.trust/2)+2):clamp(score,-6,6);
  }) as [number,number];
  // Existing relationship and BOTH people's dispositions influence optional contact.
  const engaged=kind!=='AUTO'||ids.every((from,i)=>{
    const p=personalityAt(state,from).effective,e=graph.edges[edgeKey(from,ids[1-i])];
    const prefs=state.intelligence!.socialNetwork!.config.contacts.find(x=>x.personId===from);
    if(prefs?.avoidIds.includes(ids[1-i])||prefs?.style==='RARE')return false;
    const chance=clamp(18+p.initiative*4+p.sociability*3+(e?.affinity??0)/4-(prefs?.style==='SELECTIVE'?10:0),5,95);
    return socialHash(`${o.eventId}:${from}:${ids[1-i]}:${ordinal}`)%100<chance;
  });
  const resolvedKind=kind==='AUTO'?(o.kind==='SHARED_HOBBY'?'SHARED_ACTIVITY':'CONVERSATION'):kind;
  return {personIds:ids,interaction:resolvedKind,engaged,reactions};
}
function capacity(state:WorldState,outcomes:Outcome[]):void {
  const keys=new Set(Object.keys(graphFor(state).edges));
  for(const o of outcomes)if(o.engaged)for(const [a,b] of [o.personIds,[...o.personIds].reverse()])keys.add(edgeKey(a,b));
  fail(keys.size<=GRAPH_LIMITS.edges,'Sparse graph edge budget reached');
}
export function prepareGraphEncounter(state:WorldState,r:GraphEncounterRequest):Change {
  exact(r,['opportunityId','personIds','interaction']);const o=activeOpportunity(state,r.opportunityId);
  fail(['AUTO','CONVERSATION','SHARED_ACTIVITY','SUPPORT','CONFLICT'].includes(r.interaction),'Unsupported interaction');
  validatePair(state,o,r.personIds);const outcomes=[pairOutcomes(state,o,r.personIds,r.interaction)];capacity(state,outcomes);
  return {type:'SocialGraphEncountered',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(r),outcomes}};
}
export function prepareGraphResolution(state:WorldState,r:{opportunityId:string}):Change {
  exact(r,['opportunityId']);const o=activeOpportunity(state,r.opportunityId);
  fail(!o.graphResolved,'Opportunity already socially resolved');
  const ids=opportunityAttendees(state,o).filter(id=>isPresent(state,o,id)),pairs:[string,string][]=[];
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)if((guestFor(state,ids[i])||guestFor(state,ids[j]))&&cooldown(state,ids[i],ids[j]))pairs.push([ids[i],ids[j]]);
  const priority=(pair:[string,string])=>{
    const graph=graphFor(state),a=graph.edges[edgeKey(...pair)],b=graph.edges[edgeKey(pair[1],pair[0])];
    return socialHash(`${o.eventId}:${edgeKey(...pair)}`)%100+Math.floor(((a?.affinity??0)+(b?.affinity??0))/2)+Math.floor(((a?.familiarity??0)+(b?.familiarity??0))/4);
  };
  pairs.sort((a,b)=>priority(b)-priority(a)||(edgeKey(...a)<edgeKey(...b)?-1:1));
  const outcomes=pairs.slice(0,GRAPH_LIMITS.pairsPerResolution).map(ids=>pairOutcomes(state,o,ids,'AUTO'));capacity(state,outcomes);
  return {type:'SocialGraphOpportunityResolved',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(r),outcomes}};
}
function applyOutcomes(state:WorldState,event:DomainEvent,outcomes:Outcome[]):void {
  const graph=graphFor(state);
  for(const outcome of outcomes){
    if(!outcome.engaged)continue;
    for(let i=0;i<2;i++){
      const fromId=outcome.personIds[i],toId=outcome.personIds[1-i],key=edgeKey(fromId,toId),reaction=outcome.reactions[i];
      const edge=graph.edges[key]??{fromId,toId,affinity:0,trust:0,familiarity:0,closeness:0,meetings:0,
        firstAt:state.simMinute,lastAt:state.simMinute,sourceEventId:event.eventId,lastEventId:event.eventId,
        sourceOpportunityId:String((event.payload.request as {opportunityId:string}).opportunityId),
        firstLocationId:state.intelligence!.socialNetwork!.origins!.opportunities[String((event.payload.request as {opportunityId:string}).opportunityId)].locationId,
        sourceKind:state.intelligence!.socialNetwork!.origins!.opportunities[String((event.payload.request as {opportunityId:string}).opportunityId)].kind};
      edge.affinity=clamp(edge.affinity+reaction);
      edge.familiarity=clamp(edge.familiarity+2,0,100);
      edge.trust=clamp(edge.trust+(reaction<0?-2:outcome.interaction==='SUPPORT'?4:reaction>=2?1:0));
      if(reaction<0)edge.closeness=clamp(edge.closeness-2,0,100);
      else if(edge.trust>=15&&edge.familiarity>=16&&['SUPPORT','SHARED_ACTIVITY'].includes(outcome.interaction))edge.closeness=clamp(edge.closeness+2,0,100);
      edge.meetings++;edge.lastAt=state.simMinute;edge.lastEventId=event.eventId;graph.edges[key]=edge;
      const opportunityId=String((event.payload.request as {opportunityId:string}).opportunityId);
      const locationId=state.intelligence!.socialNetwork!.origins!.opportunities[opportunityId].locationId;
      recordLightExperience(state,event,fromId,toId,reaction,outcome.interaction==='AUTO'?'CONVERSATION':outcome.interaction,locationId,opportunityId);
      const guest=guestFor(state,fromId);
      if(guest){guest.lastMetAt=state.simMinute;guest.meetings++;guest.locationId=state.intelligence!.socialNetwork!.origins!.opportunities[String((event.payload.request as {opportunityId:string}).opportunityId)]?.locationId??guest.locationId;}
    }
  }
}
export function applyGraphEvent(state:WorldState,event:DomainEvent):void {
  if(event.type==='SocialGraphEnabled'){
    const net=state.intelligence!.socialNetwork!,pop=net.population!;
    net.graph={schemaVersion:1,ruleVersion:1,enabledByEventId:event.eventId,presence:{},profiles:{},edges:{},histories:{}};
    for(const id of [...state.characters!.profiles.map(p=>p.personId),...Object.keys(pop.guests),...Object.keys(pop.archived??{})])net.graph.profiles[id]=migratePersonality(state,id);
    // Preserve only the old observer's known direction. Do not fabricate a reciprocal past.
    for(const g of [...Object.values(pop.guests),...Object.values(pop.archived??{})])net.graph.edges[edgeKey(g.metById,g.id)]={
      fromId:g.metById,toId:g.id,affinity:g.affinity,trust:0,closeness:0,familiarity:Math.min(100,g.meetings*2),meetings:g.meetings,
      firstAt:g.firstMetAt,lastAt:g.lastMetAt,sourceEventId:g.sourceEventId,lastEventId:g.sourceEventId,sourceOpportunityId:g.introduction?.opportunityEventId??null,firstLocationId:g.locationId,sourceKind:g.introduction?.opportunityKind??'LEGACY'};
  }else if(event.type==='SocialExperienceBridgeEnabled'){
    graphFor(state).experienceBridge={schemaVersion:1,enabledByEventId:event.eventId,enabledAt:state.simMinute};
  }else if(event.type==='SharedHistoryConfirmed'){
    const r=event.payload.request as HistoryRequest;graphFor(state).histories[r.id]={...clone(r),eventId:event.eventId,at:state.simMinute};
  }else{
    applyOutcomes(state,event,event.payload.outcomes as Outcome[]);
    if(event.type==='SocialGraphOpportunityResolved')state.intelligence!.socialNetwork!.origins!.opportunities[(event.payload.request as {opportunityId:string}).opportunityId].graphResolved=true;
  }
}
/** Called only after the validated P1.1 identity-admission reducer. */
export function recognizeGraphContact(state:WorldState,event:DomainEvent):void {
  const graph=state.intelligence?.socialNetwork?.graph;if(!graph)return;
  const r=event.payload.request as {actorId:string;target:{kind:string;id?:string};opportunityId:string;reaction:string};
  const id=r.target.kind==='SKETCH'?r.target.id!:`guest:${event.seq}`;
  graph.profiles[id]=migratePersonality(state,id);
  graph.presence[id]={at:state.simMinute,locationId:guestFor(state,id)!.locationId};
  const o=state.intelligence!.socialNetwork!.origins!.opportunities[r.opportunityId];
  const reaction=r.reaction==='POSITIVE'?4:r.reaction==='NEGATIVE'?-6:r.reaction==='NEUTRAL'?0:undefined;
  // An already committed introduction is an encounter, not an optional second approach.
  const outcome=pairOutcomes(state,o,[r.actorId,id],'CONVERSATION',reaction);
  capacity(state,[outcome]);applyOutcomes(state,event,[outcome]);
  guestFor(state,id)!.meetings--; // admission already counted this physical meeting
}
export function graphView(state:WorldState,ownerId?:string){
  const graph=graphFor(state);if(ownerId!==undefined)fail(isSocialPerson(state,ownerId),'Unknown viewer');
  const edges=Object.values(graph.edges).filter(e=>ownerId===undefined||e.fromId===ownerId).sort((a,b)=>edgeKey(a.fromId,a.toId)<edgeKey(b.fromId,b.toId)?-1:1).map(e=>{
    const days=Math.floor((state.simMinute-e.lastAt)/1440),loss=Math.max(0,Math.floor((days-30)/7));
    return {...clone(e),recentFamiliarity:Math.max(0,e.familiarity-loss),recentCloseness:Math.max(0,e.closeness-loss),
      phase:days>180?'ARCHIVED':days>60?'DISTANT':'CONNECTED'};
  });
  return {schemaVersion:1,simMinute:state.simMinute,ownerId:ownerId??null,edges};
}
export function validateGraph(state:WorldState):void {
  const graph=state.intelligence?.socialNetwork?.graph;if(!graph)return;
  fail(graph.schemaVersion===1&&graph.ruleVersion===1&&typeof graph.enabledByEventId==='string'&&
    graph.enabledByEventId.startsWith(state.worldId+':')&&Object.keys(graph.edges).length<=GRAPH_LIMITS.edges&&
    Object.keys(graph.histories).length<=GRAPH_LIMITS.histories,'Invalid graph version/budget');
  for(const [id,p] of Object.entries(graph.presence))fail(!!guestFor(state,id)&&num(p.at,0,state.simMinute)&&!!state.locations[p.locationId],'Invalid guest presence');
  const eventId=(v:string)=>typeof v==='string'&&v.startsWith(state.worldId+':')&&num(Number(v.slice(state.worldId.length+1)),1,state.version+1);
  for(const [key,e] of Object.entries(graph.edges))fail(key===edgeKey(e.fromId,e.toId)&&e.fromId!==e.toId&&
    isSocialPerson(state,e.fromId)&&isSocialPerson(state,e.toId)&&!!(guestFor(state,e.fromId)||guestFor(state,e.toId))&&
    num(e.affinity,-100,100)&&num(e.trust,-100,100)&&num(e.familiarity,0,100)&&num(e.closeness,0,100)&&
    num(e.meetings,1)&&num(e.firstAt,0,e.lastAt)&&num(e.lastAt,0,state.simMinute)&&eventId(e.sourceEventId)&&eventId(e.lastEventId)&&(e.sourceOpportunityId===null||eventId(e.sourceOpportunityId))&&!!state.locations[e.firstLocationId]&&typeof e.sourceKind==='string','Invalid directed edge');
  for(const [id,h] of Object.entries(graph.histories))fail(id===h.id&&['SCHOOL','FAMILY','ACQUAINTANCE'].includes(h.kind)&&
    h.personIds.length===2&&h.personIds[0]!==h.personIds[1]&&h.personIds.every(pid=>isSocialPerson(state,pid,true))&&
    typeof h.label==='string'&&h.label.length>=5&&h.label.length<=200&&eventId(h.eventId)&&num(h.at,0,state.simMinute),'Invalid shared history');
  validatePersonalityV2(state);
}
export function prepareGraphEvent(state:WorldState,type:string,p:Record<string,unknown>):Change {
  if(type==='SocialExperienceBridgeEnabled')return prepareExperienceBridge(state);
  if(type==='SocialGraphEnabled')return prepareGraphEnable(state);
  if(type==='SharedHistoryConfirmed')return prepareSharedHistory(state,p.request as HistoryRequest);
  if(type==='SocialGraphEncountered')return prepareGraphEncounter(state,p.request as GraphEncounterRequest);
  return prepareGraphResolution(state,p.request as {opportunityId:string});
}
