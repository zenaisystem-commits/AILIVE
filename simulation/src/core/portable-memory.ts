/** M1b.2 / M2: versioned, first-hand memory and slow portable development.
 * This is a deterministic behavioral model, not an inferred biography. Only
 * validated events enter it; prose, rumors and seed descriptions never teach.
 */
import {canonical,clone} from './canonical.js';
import {fadedScore} from './learning.js';
import {PORTABLE_TRAITS} from './portable-personality.js';
import type {PortablePersonalityProfile,PortableTrait} from './portable-personality.js';
import type {DomainEvent,WorldState} from './types.js';
import {WorldError} from './types.js';

export const PORTABLE_MEMORY_LIMIT=64;
export const PORTABLE_EXPECTATION_LIMIT=32;
const EVIDENCE_LIMIT=8,DAY=1440;
const DEVELOPING_TRAITS=['initiative','quietPreference','uncertaintyTolerance'] as const;
type Traits=Record<PortableTrait,number>;
type Domain='HELP'|'CONTACT';
type Role='REQUESTER'|'RESPONDER'|'INITIATOR'|'PARTNER'|'OWNER';
type Signal='REQUESTED'|'ACCEPTED'|'DECLINED'|'COUNTER'|'SMALL_TALK'|'COMMITTED'|'RELATIONSHIP_CHANGED';
type EpisodeKind='HelpRequested'|'HelpResponded'|'CommitmentMade'|'RelationshipAdjusted'|'SocialEncountered';
const KINDS=new Set<string>(['HelpRequested','HelpResponded','CommitmentMade','RelationshipAdjusted','SocialEncountered']);
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const zeros=():Traits=>Object.fromEntries(PORTABLE_TRAITS.map(t=>[t,0])) as Traits;
function valid(ok:unknown,message:string):asserts ok {
  if(!ok)throw new WorldError('INVALID_MEMORY',message);
}
export interface PortableMemoryConfig {schemaVersion:1;ruleVersion:1;}
export interface PortableAppraisal {
  ruleVersion:1;valence:number;
  terms:{signal:number;initiative:number;quiet:number;uncertainty:number;stress:number;fatigue:number;expectation:number};
  traits:Traits;needs:{energy:number;social:number;stress:number}|null;
  needsUpdatedAt:number|null;priorExpectation:number;
}
export interface PortableEpisode {
  eventId:string;kind:EpisodeKind;simMinute:number;actorId:string|null;
  ownerId:string;subjectId:string|null;requestId:string|null;locationId:string|null;
  source:'experienced';observation:{signal:Signal;role:Role};
  appraisal:PortableAppraisal|null;
}
export interface PortableExpectation {
  subjectId:string;domain:Domain;score:number;observations:number;lastAt:number;evidenceIds:string[];
}
interface DevelopmentDay {day:number;sourceEventId:string;signals:Traits;}
export interface PortableTraitChange {at:number;before:Traits;after:Traits;evidenceIds:string[];}
export interface PortableDevelopment {
  traitDeltas:Traits;lastDay:number|null;pendingDays:DevelopmentDay[];recentChanges:PortableTraitChange[];
}
export interface PortableNpcMemory {
  episodes:PortableEpisode[];expectations:Record<string,PortableExpectation>;development:PortableDevelopment;
}
export interface PortableMemoryState extends PortableMemoryConfig {byNpc:Record<string,PortableNpcMemory>;}

export function validatePortableMemoryConfig(config:PortableMemoryConfig):void {
  valid(config&&config.schemaVersion===1&&config.ruleVersion===1&&
    canonical(Object.keys(config).sort())===canonical(['ruleVersion','schemaVersion']),
    'Unsupported portable memory configuration');
}
export function initialPortableMemory(profiles:PortablePersonalityProfile[]):PortableMemoryState {
  return {schemaVersion:1,ruleVersion:1,byNpc:Object.fromEntries(profiles.map(p=>[p.personId,
    {episodes:[],expectations:{},development:{traitDeltas:zeros(),lastDay:null,pendingDays:[],recentChanges:[]}}]))};
}
/** Original profiles remain immutable. Only the behavioral projection changes. */
export function effectivePortablePersonality(state:WorldState,id:string):PortablePersonalityProfile|undefined {
  const profile=state.portablePersonalities?.profiles.find(p=>p.personId===id);
  if(!profile)return undefined;
  const members=state.portableMemory?.byNpc;
  const result=clone(profile),d=members&&Object.hasOwn(members,id)?members[id].development.traitDeltas:undefined;
  if(d)for(const trait of PORTABLE_TRAITS)result.traits[trait]=clamp(result.traits[trait]+d[trait],0,10);
  return result;
}
const expectationKey=(id:string,domain:Domain)=>`${id}/${domain}`;
export function portableExpectationAt(state:WorldState,ownerId:string,subjectId:string,domain:Domain,at=state.simMinute) {
  const members=state.portableMemory?.byNpc;
  const npc=members&&Object.hasOwn(members,ownerId)?members[ownerId]:undefined;
  const key=expectationKey(subjectId,domain);
  const e=npc&&Object.hasOwn(npc.expectations,key)?npc.expectations[key]:undefined;
  return {score:e?fadedScore(e.score,e.lastAt,at):0,evidenceIds:e?[...e.evidenceIds]:[]};
}
/** Appraisal is personal: the same observation can feel different to two NPCs.
 * ACCEPTED means a promise, never proof of completed help. COUNTER/DECLINED
 * contain no claim about the counterpart's motives.
 */
function evaluateAppraisal(signal:Signal,domain:Domain,traits:Traits,
    needs:PortableAppraisal['needs'],priorExpectation:number) {
  const contact=domain==='CONTACT';
  const terms={signal:contact?30:signal==='ACCEPTED'?35:signal==='DECLINED'?-30:-5,
    initiative:contact?traits.initiative*2:0,quiet:contact?-traits.quietPreference*4:0,
    uncertainty:contact?0:signal==='ACCEPTED'?Math.floor(traits.uncertaintyTolerance/2):
      (traits.uncertaintyTolerance-5)*(signal==='COUNTER'?3:2),
    stress:needs?-Math.floor(needs.stress/4):0,fatigue:needs?-Math.floor((100-needs.energy)/5):0,
    expectation:Math.trunc(priorExpectation/10)};
  return {ruleVersion:1 as const,valence:clamp(Object.values(terms).reduce((a,b)=>a+b,0),-100,100),terms};
}
function develop(npc:PortableNpcMemory,episode:PortableEpisode,baseline:Traits):void {
  const appraisal=episode.appraisal!;
  if(Math.abs(appraisal.valence)<20)return;
  const d=npc.development,day=Math.floor(episode.simMinute/DAY);
  if(d.lastDay===day)return; // chatter/retries within a day cannot rewrite a character
  d.pendingDays=d.pendingDays.filter(x=>x.day>=day-29);
  const direction=Math.sign(appraisal.valence),signals=zeros();
  signals.initiative=direction;
  if(episode.kind==='SocialEncountered')signals.quietPreference=-direction;
  else signals.uncertaintyTolerance=direction;
  d.pendingDays.push({day,sourceEventId:episode.eventId,signals});d.lastDay=day;
  if(d.pendingDays.length<5)return;
  const before=clone(d.traitDeltas);
  for(const trait of DEVELOPING_TRAITS){
    const pressure=d.pendingDays.reduce((sum,x)=>sum+x.signals[trait],0);
    if(Math.abs(pressure)>=3){
      const delta=clamp(d.traitDeltas[trait]+Math.sign(pressure),-2,2);
      d.traitDeltas[trait]=clamp(baseline[trait]+delta,0,10)-baseline[trait];
    }
  }
  if(canonical(before)!==canonical(d.traitDeltas)){
    d.recentChanges.push({at:episode.simMinute,before,after:clone(d.traitDeltas),
      evidenceIds:d.pendingDays.map(x=>x.sourceEventId)});
    if(d.recentChanges.length>EVIDENCE_LIMIT)d.recentChanges.shift();
  }
  d.pendingDays=[];
}
function learn(npc:PortableNpcMemory,episode:PortableEpisode,baseline:Traits):void {
  const domain:Domain=episode.kind==='SocialEncountered'?'CONTACT':'HELP';
  const key=expectationKey(episode.subjectId!,domain),at=episode.simMinute;
  let expectation=npc.expectations[key];
  // One sample per counterpart/domain/day; repeated requests cannot amplify it.
  if(!expectation||Math.floor(expectation.lastAt/DAY)!==Math.floor(at/DAY)){
    if(!expectation){
      if(Object.keys(npc.expectations).length>=PORTABLE_EXPECTATION_LIMIT){
        const oldest=Object.keys(npc.expectations).sort((a,b)=>
          npc.expectations[a].lastAt-npc.expectations[b].lastAt||cmp(a,b))[0];
        delete npc.expectations[oldest];
      }
      expectation={subjectId:episode.subjectId!,domain,score:0,observations:0,lastAt:at,evidenceIds:[]};
      npc.expectations[key]=expectation;
    }
    const prior=fadedScore(expectation.score,expectation.lastAt,at),diff=episode.appraisal!.valence-prior;
    expectation.score=clamp(prior+(Math.trunc(diff/4)||Math.sign(diff)),-100,100);
    expectation.observations++;expectation.lastAt=at;expectation.evidenceIds.push(episode.eventId);
    if(expectation.evidenceIds.length>EVIDENCE_LIMIT)expectation.evidenceIds.shift();
  }
  develop(npc,episode,baseline);
}
/** Called only by the reducer, after envelope and domain validation, using
 * the pre-event state so the experience never reads its own consequences. */
export function recordPortableExperience(state:WorldState,event:DomainEvent,before:WorldState):void {
  const memory=state.portableMemory;
  if(!memory||!KINDS.has(event.type))return;
  valid(event.visibility==='PRIVATE','Personal experiences require a private source event');
  const p=event.payload;
  const request=event.type==='HelpRequested'?p.request as WorldState['social']['helpRequests'][string]:
    before.social.helpRequests[String(p.requestId)];
  const participants:{ownerId:string;subjectId:string|null;role:Role;signal:Signal;locationId:string|null;requestId:string|null}[]=[];
  if(event.type==='SocialEncountered'){
    participants.push({ownerId:String(p.initiatorId),subjectId:String(p.partnerId),role:'INITIATOR',signal:'SMALL_TALK',locationId:String(p.locationId),requestId:null},
      {ownerId:String(p.partnerId),subjectId:String(p.initiatorId),role:'PARTNER',signal:'SMALL_TALK',locationId:String(p.locationId),requestId:null});
  }else if(event.type==='HelpRequested'||event.type==='HelpResponded'){
    const signal=event.type==='HelpRequested'?'REQUESTED':p.response as Signal;
    participants.push({ownerId:request.senderId,subjectId:request.recipientId,role:'REQUESTER',signal,locationId:request.locationId,requestId:request.id},
      {ownerId:request.recipientId,subjectId:request.senderId,role:'RESPONDER',signal,locationId:request.locationId,requestId:request.id});
  }else if(event.type==='RelationshipAdjusted'){
    // A changed feeling belongs only to its owner, not to the counterpart.
    participants.push({ownerId:String(p.fromId),subjectId:String(p.toId),role:'OWNER',signal:'RELATIONSHIP_CHANGED',
      locationId:before.scheduler.agents[String(p.fromId)]?.locationId??null,requestId:null});
  }else{
    participants.push({ownerId:String(p.ownerId),subjectId:null,role:'OWNER',signal:'COMMITTED',locationId:String(p.locationId),requestId:null});
  }
  for(const item of participants){
    const npc=memory.byNpc[item.ownerId];
    if(!npc)continue; // never invent an observer's inner life
    valid(!npc.episodes.some(e=>e.eventId===event.eventId),'Duplicate personal experience');
    const episode:PortableEpisode={eventId:event.eventId,kind:event.type as EpisodeKind,simMinute:event.simMinute,
      actorId:event.actorId,ownerId:item.ownerId,subjectId:item.subjectId,requestId:item.requestId,locationId:item.locationId,
      source:'experienced',observation:{signal:item.signal,role:item.role},appraisal:null};
    if(event.type==='SocialEncountered'||event.type==='HelpResponded'&&item.role==='REQUESTER'){
      const profile=effectivePortablePersonality(before,item.ownerId)!;
      const agent=before.scheduler.agents[item.ownerId];
      const needs=agent?{energy:agent.needs.energy,social:agent.needs.social,stress:agent.needs.stress}:null;
      const domain=event.type==='SocialEncountered'?'CONTACT':'HELP';
      const priorExpectation=portableExpectationAt(before,item.ownerId,item.subjectId!,domain).score;
      episode.appraisal={...evaluateAppraisal(item.signal,domain,profile.traits,needs,priorExpectation),
        traits:clone(profile.traits),needs,needsUpdatedAt:agent?.updatedAt??null,priorExpectation};
      learn(npc,episode,before.portablePersonalities!.profiles.find(x=>x.personId===item.ownerId)!.traits);
    }
    npc.episodes.push(episode);
    if(npc.episodes.length>PORTABLE_MEMORY_LIMIT)npc.episodes.shift();
  }
}
/** The existing encounter relation effect becomes directed and personal in M2. */
export function portableEncounterSympathy(state:WorldState,ownerId:string,eventId:string):number {
  const members=state.portableMemory?.byNpc;
  const e=members&&Object.hasOwn(members,ownerId)?members[ownerId].episodes.at(-1):undefined;
  return e?.eventId===eventId&&e.appraisal?Math.sign(e.appraisal.valence):1;
}
/** Owner-only recall, ranked by current salience; no scan of global events. */
export function recallPortableEpisodes(state:WorldState,ownerId:string,subjectId?:string){
  return state.portableMemory!.byNpc[ownerId].episodes
    .filter(e=>!subjectId||e.subjectId===subjectId)
    .map(e=>({episode:{eventId:e.eventId,kind:e.kind,simMinute:e.simMinute,actorId:e.actorId,
      subjectId:e.subjectId,requestId:e.requestId},memory:clone(e),
      relevance:Math.abs(e.appraisal?.valence??0)+Math.floor(40/(1+(state.simMinute-e.simMinute)/DAY))}))
    .sort((a,b)=>b.relevance-a.relevance||b.episode.simMinute-a.episode.simMinute||
      Number(b.episode.eventId.slice(state.worldId.length+1))-Number(a.episode.eventId.slice(state.worldId.length+1)));
}
export function portableDevelopmentFor(state:WorldState,ownerId:string){
  const byNpc=state.portableMemory?.byNpc;
  const npc=byNpc&&Object.hasOwn(byNpc,ownerId)?byNpc[ownerId]:undefined;
  if(!npc)return null;
  const baseline=state.portablePersonalities!.profiles.find(x=>x.personId===ownerId)!;
  return clone({schemaVersion:1 as const,ruleVersion:1 as const,personId:ownerId,at:state.simMinute,
    baselineTraits:baseline.traits,effectiveTraits:effectivePortablePersonality(state,ownerId)!.traits,
    ...npc.development,expectations:Object.values(npc.expectations).map(e=>({...e,
      effectiveScore:fadedScore(e.score,e.lastAt,state.simMinute)}))});
}

export function validatePortableMemoryState(state:WorldState):void {
  const memory=state.portableMemory;
  if(memory===undefined)return; // historical V1 and V2 hashes stay byte-identical
  const integer=(n:unknown,min:number,max:number):n is number=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
  const record=(x:unknown)=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const traits=(t:Traits,min:number,max:number)=>record(t)&&canonical(Object.keys(t).sort())===canonical([...PORTABLE_TRAITS].sort())&&
    PORTABLE_TRAITS.every(k=>integer(t[k],min,max));
  const seq=(id:string)=>{valid(typeof id==='string'&&id.startsWith(`${state.worldId}:`),'Invalid memory source');
    const n=Number(id.slice(state.worldId.length+1));
    valid(integer(n,2,state.version)&&id===`${state.worldId}:${n}`,'Invalid memory source sequence');return n;};
  const refs=(ids:string[],min=1,max=EVIDENCE_LIMIT)=>{
    valid(Array.isArray(ids)&&ids.length>=min&&ids.length<=max,'Invalid bounded memory evidence');
    let prior=1;for(const id of ids){const n=seq(id);valid(n>prior,'Unordered memory evidence');prior=n;}
  };
  valid(memory&&memory.schemaVersion===1&&memory.ruleVersion===1&&state.portablePersonalities&&record(memory.byNpc)&&
    canonical(Object.keys(memory.byNpc).sort())===canonical(state.portablePersonalities.profiles.map(p=>p.personId).sort()),'Invalid portable memory population/version');
  for(const [ownerId,npc] of Object.entries(memory.byNpc)){
    valid(npc&&Array.isArray(npc.episodes)&&npc.episodes.length<=PORTABLE_MEMORY_LIMIT&&record(npc.expectations)&&
      Object.keys(npc.expectations).length<=PORTABLE_EXPECTATION_LIMIT,'Invalid bounded personal memory');
    let prior=1;
    for(const e of npc.episodes){
      valid(record(e),'Invalid personal episode');
      const n=seq(e.eventId);
      valid(n>prior&&e.ownerId===ownerId&&e.source==='experienced'&&KINDS.has(e.kind)&&
        integer(e.simMinute,0,state.simMinute)&&(e.locationId===null||Object.hasOwn(state.locations,e.locationId))&&
        (e.subjectId===null||e.subjectId!==ownerId&&Object.hasOwn(state.people,e.subjectId))&&
        (e.actorId===null||Object.hasOwn(state.people,e.actorId))&&
        (e.requestId===null||Object.hasOwn(state.social.helpRequests,e.requestId))&&e.observation&&
        ['REQUESTER','RESPONDER','INITIATOR','PARTNER','OWNER'].includes(e.observation.role)&&
        ['REQUESTED','ACCEPTED','DECLINED','COUNTER','SMALL_TALK','COMMITTED','RELATIONSHIP_CHANGED'].includes(e.observation.signal),'Invalid first-hand episode');
      prior=n;
      const a=e.appraisal;
      const appraised=e.kind==='SocialEncountered'||e.kind==='HelpResponded'&&e.observation.role==='REQUESTER';
      valid(appraised===(a!==null),'Invalid personal appraisal ownership');
      if(a){
        valid(a.ruleVersion===1&&traits(a.traits,0,10)&&integer(a.priorExpectation,-100,100)&&
          (a.needs===null?a.needsUpdatedAt===null:record(a.needs)&&['energy','social','stress'].every(k=>
            integer(a.needs![k as keyof typeof a.needs],0,100))&&integer(a.needsUpdatedAt,0,e.simMinute)), 'Invalid appraisal context');
        const expected=evaluateAppraisal(e.observation.signal,e.kind==='SocialEncountered'?'CONTACT':'HELP',a.traits,a.needs,a.priorExpectation);
        valid(a.valence===expected.valence&&canonical(a.terms)===canonical(expected.terms),'Unreproducible personal appraisal');
      }
    }
    for(const [key,e] of Object.entries(npc.expectations)){
      valid(e&&e.subjectId!==ownerId&&Object.hasOwn(state.people,e.subjectId)&&['HELP','CONTACT'].includes(e.domain)&&
        key===expectationKey(e.subjectId,e.domain)&&integer(e.score,-100,100)&&integer(e.lastAt,0,state.simMinute)&&
        integer(e.observations,1,Number.MAX_SAFE_INTEGER)&&Array.isArray(e.evidenceIds)&&e.evidenceIds.length<=e.observations,'Invalid learned expectation');
      refs(e.evidenceIds);
    }
    const d=npc.development,baseline=state.portablePersonalities!.profiles.find(p=>p.personId===ownerId)!.traits;
    valid(d&&traits(d.traitDeltas,-2,2)&&PORTABLE_TRAITS.every(t=>baseline[t]+d.traitDeltas[t]>=0&&baseline[t]+d.traitDeltas[t]<=10)&&
      d.traitDeltas.disclosure===0&&d.traitDeltas.curiosity===0&&d.traitDeltas.persistence===0&&
      (d.lastDay===null||integer(d.lastDay,0,Math.floor(state.simMinute/DAY)))&&
      Array.isArray(d.pendingDays)&&d.pendingDays.length<5&&Array.isArray(d.recentChanges)&&d.recentChanges.length<=EVIDENCE_LIMIT,'Invalid portable development');
    let day=-1;
    for(const sample of d.pendingDays){
      valid(sample&&integer(sample.day,0,d.lastDay!)&&sample.day>day&&traits(sample.signals,-1,1),'Invalid developmental sample');
      seq(sample.sourceEventId);day=sample.day;
    }
    let at=-1;
    for(const change of d.recentChanges){
      valid(change&&integer(change.at,0,state.simMinute)&&change.at>at&&traits(change.before,-2,2)&&traits(change.after,-2,2)&&
        PORTABLE_TRAITS.every(t=>Math.abs(change.after[t]-change.before[t])<=1),'Invalid slow trait change');
      refs(change.evidenceIds,5,5);at=change.at;
    }
    if(d.recentChanges.length)valid(canonical(d.recentChanges.at(-1)!.after)===canonical(d.traitDeltas),'Development head mismatch');
    else valid(PORTABLE_TRAITS.every(t=>d.traitDeltas[t]===0),'Unproven trait change');
  }
}
