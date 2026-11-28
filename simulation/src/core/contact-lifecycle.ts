/** P1.3-A: explicit, event-sourced focus *roster*, not a scheduler migration.
 * Social identities and their graph/memories stay in their original stores.
 * No host action makes a guest a simulated full NPC in this phase.
 */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change,DomainEvent,WorldState} from './types.js';

export const MAX_DYNAMIC_FOCUS=4;
export type ContactTier='LIGHT'|'FOCUS';
export type TierReason='REPEATED_CONTACT'|'FOCUS_RELEASED';
export interface TierTransition {
  guestId:string;tier:ContactTier;reason:TierReason;at:number;eventId:string;
  evidenceEventId:string;note:string;
}
export interface ContactLifecycle {
  schemaVersion:1;ruleVersion:1;enabledByEventId:string;
  roster:Record<string,TierTransition>;transitionCount:number;
}
export interface TierChangeRequest {
  guestId:string;targetTier:ContactTier;reason:TierReason;
  evidenceEventId:string;note:string;
}
const invalid=(message:string):never=>{throw new WorldError('INVALID_CONTACT_LIFECYCLE',message);};
function exact(o:unknown,keys:string[]):void {
  if(!o||typeof o!=='object'||Array.isArray(o)||
    JSON.stringify(Object.keys(o).sort())!==JSON.stringify([...keys].sort()))invalid('Unexpected lifecycle fields');
}
function lifecycleFor(s:WorldState):ContactLifecycle {
  return s.intelligence?.socialNetwork?.lifecycle??invalid('Contact lifecycle not enabled');
}
function focusCount(l:ContactLifecycle):number {
  return Object.values(l.roster).filter(r=>r.tier==='FOCUS').length;
}
export function focusGuestIds(s:WorldState):string[] {
  const l=s.intelligence?.socialNetwork?.lifecycle;
  return l?Object.keys(l.roster).filter(id=>l.roster[id].tier==='FOCUS').sort():[];
}
export function prepareLifecycleEnable(s:WorldState):Change {
  if(!s.intelligence?.socialNetwork?.graph||s.intelligence.socialNetwork.lifecycle)
    invalid('Explicit P1.2 social graph required; lifecycle already enabled');
  return {type:'ContactLifecycleEnabled',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{schemaVersion:1,ruleVersion:1}};
}
export function prepareTierChange(s:WorldState,r:TierChangeRequest):Change {
  exact(r,['guestId','targetTier','reason','evidenceEventId','note']);
  const l=lifecycleFor(s),net=s.intelligence!.socialNetwork!,pop=net.population!,graph=net.graph!;
  if(typeof r.guestId!=='string'||!r.guestId||typeof r.note!=='string'||
    r.note.trim().length<5||r.note.length>240||typeof r.evidenceEventId!=='string')
    invalid('Guest, evidence event and short reason note are required');
  // A focus contact must remain available; an archived or relocated identity is not an active contact.
  const guest=Object.hasOwn(pop.guests,r.guestId)?pop.guests[r.guestId]:undefined;
  if(!guest||guest.status!=='LOCAL'||!Object.hasOwn(graph.profiles,r.guestId))invalid('No active known contact with existing profile');
  const current=l.roster[r.guestId]?.tier??'LIGHT';
  if(r.targetTier===current)invalid('Contact already belongs to requested tier');
  if(r.targetTier==='FOCUS'){
    if(r.reason!=='REPEATED_CONTACT'||focusCount(l)>=MAX_DYNAMIC_FOCUS)
      invalid('Only sourced repeat contact can enter the bounded focus roster');
    // Co-presence at initial recognition alone is insufficient. A directed graph edge must
    // prove at least two committed encounters with the same known contact.
    const evidence=Object.values(graph.edges).find(e=>e.toId===r.guestId &&
      e.meetings>=2&&e.lastEventId===r.evidenceEventId &&
      (s.people[e.fromId]?.kind==='NPC'||!!pop.guests[e.fromId]));
    if(!evidence)invalid('A repeated, committed social edge is required');
  }else {
    if(r.reason!=='FOCUS_RELEASED'||r.evidenceEventId!==l.roster[r.guestId]?.eventId)
      invalid('Release must reference its actual previous promotion event');
  }
  return {type:'ContactTierChanged',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{request:clone(r)}};
}
export function applyLifecycleEvent(s:WorldState,e:DomainEvent):void {
  const net=s.intelligence!.socialNetwork!;
  if(e.type==='ContactLifecycleEnabled'){
    net.lifecycle={schemaVersion:1,ruleVersion:1,enabledByEventId:e.eventId,roster:{},transitionCount:0};
  }else {
    const r=e.payload.request as TierChangeRequest;
    const l=net.lifecycle!;
    l.roster[r.guestId]={guestId:r.guestId,tier:r.targetTier,reason:r.reason,at:s.simMinute,
      eventId:e.eventId,evidenceEventId:r.evidenceEventId,note:r.note};
    l.transitionCount++;
  }
}
export function contactLifecycleView(s:WorldState){
  const l=lifecycleFor(s),pop=s.intelligence!.socialNetwork!.population!;
  return {schemaVersion:1,simMinute:s.simMinute,focusCap:MAX_DYNAMIC_FOCUS,
    activeFocusIds:focusGuestIds(s),transitionCount:l.transitionCount,
    roster:Object.values(l.roster).sort((a,b)=>a.guestId.localeCompare(b.guestId)).map(r=>({
      ...clone(r),name:(pop.guests[r.guestId]??pop.archived?.[r.guestId])?.name??null,
      fullAgent:false // P1.3-B: independent light-presence / optional scheduler.
    }))};
}
export function validateContactLifecycle(s:WorldState):void {
  const net=s.intelligence?.socialNetwork,l=net?.lifecycle;if(!l)return;
  const pop=net!.population!,graph=net!.graph;
  if(l.schemaVersion!==1||l.ruleVersion!==1||!graph||
    !l.enabledByEventId.startsWith(`${s.worldId}:`)||
    !Number.isSafeInteger(l.transitionCount)||l.transitionCount<0||
    Object.keys(l.roster).length>l.transitionCount||focusCount(l)>MAX_DYNAMIC_FOCUS)
    invalid('Corrupt lifecycle version or resource budget');
  for(const [id,r] of Object.entries(l.roster)){
    if(id!==r.guestId||!(pop.guests[id]??pop.archived?.[id])||!graph?.profiles[id]||
      (r.tier==='FOCUS'&&(!pop.guests[id]||pop.guests[id].status!=='LOCAL'))||
      !['FOCUS','LIGHT'].includes(r.tier)||
      r.reason!==(r.tier==='FOCUS'?'REPEATED_CONTACT':'FOCUS_RELEASED')||
      !Number.isSafeInteger(r.at)||r.at<0||r.at>s.simMinute||
      typeof r.note!=='string'||r.note.trim().length<5||r.note.length>240||
      ![r.eventId,r.evidenceEventId].every(x=>typeof x==='string'&&
        x.startsWith(`${s.worldId}:`)&&Number.isSafeInteger(Number(x.slice(s.worldId.length+1)))&&
        Number(x.slice(s.worldId.length+1))>0&&Number(x.slice(s.worldId.length+1))<=s.version))
      invalid('Corrupt focus roster entry');
  }
}
