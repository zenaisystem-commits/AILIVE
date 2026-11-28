/** P1.0 developmental plasticity: an evidence-linked behavioral overlay, never a
 * rewrite of a seed trait or an LLM-authored personality. All times are sim minutes.
 */
import type {WorldState} from './types.js';
import {WorldError} from './types.js';

const DAY=1440;
export interface Development {
  ownerId:string;
  withdrawal:number; // medium-term state 0..90, decays with time
  baselineInitiativeDelta:number; // slow durable adaptation -3..3
  updatedAt:number;
  negativeDays:number[];positiveDays:number[];
  negativeMilestone:number;positiveMilestone:number;negativeCount:number;positiveCount:number;
  evidenceIds:string[]; // source event IDs; rolling audit provenance
}
export interface AdaptationState {schemaVersion:1;byNpc:Record<string,Development>}
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
export function initialAdaptation():AdaptationState{return {schemaVersion:1,byNpc:{}};}
export function developmentAt(record:Development,at:number):Development {
  const days=Math.max(0,Math.floor((at-record.updatedAt)/DAY));
  return {...record,withdrawal:clamp(record.withdrawal-days*3,0,90)};
}
/** Exactly one significant valenced experience per person/day counts toward
 * a durable change. Repeated insults, chatter and inferred gossip are inert.
 * Persistent effects require five distinct negative or supportive days in 60d.
 */
export function recordDevelopment(state:WorldState,ownerId:string,sourceEventId:string,valence:'NEGATIVE'|'SUPPORT'):void {
  const adaptation=state.intelligence?.socialNetwork?.adaptation;
  if(!adaptation||state.people[ownerId]?.kind!=='NPC')return;
  const now=state.simMinute,day=Math.floor(now/DAY),prior=adaptation.byNpc[ownerId];
  const d:Development=prior?developmentAt(prior,now):{
    ownerId,withdrawal:0,baselineInitiativeDelta:0,updatedAt:now,
    negativeDays:[],positiveDays:[],negativeMilestone:0,positiveMilestone:0,negativeCount:0,positiveCount:0,evidenceIds:[]};
  if(d.evidenceIds.includes(sourceEventId))return;
  d.negativeDays=d.negativeDays.filter(x=>x>=day-59);
  d.positiveDays=d.positiveDays.filter(x=>x>=day-59);
  const negative=valence==='NEGATIVE',days=negative?d.negativeDays:d.positiveDays;
  if(!days.includes(day)){
    days.push(day);
    if(negative)d.withdrawal=clamp(d.withdrawal+24,0,90);
    else d.withdrawal=clamp(d.withdrawal-18,0,90);
    // Incremental milestones: 5 different days per durable adjustment,
    // not a single text prompt, nor five events within one day.
    const marker=negative?'negativeMilestone':'positiveMilestone';
    const total=negative?'negativeCount':'positiveCount';
    d[total]++;
    if(days.length>=5&&d[total]>=d[marker]+5){
      d[marker]=d[total];
      d.baselineInitiativeDelta=clamp(d.baselineInitiativeDelta+(negative?-1:1),-3,3);
    }
  }
  d.evidenceIds.push(sourceEventId);
  if(d.evidenceIds.length>64)d.evidenceIds.splice(0,d.evidenceIds.length-64);
  d.updatedAt=now;
  adaptation.byNpc[ownerId]=d;
}
export function behavioralDisposition(state:WorldState,id:string,at=state.simMinute):{
  withdrawal:number;initiativeOffset:number;baselineInitiativeDelta:number;phase:'BASELINE'|'RECOVERING'|'WITHDRAWN'} {
  const record=state.intelligence?.socialNetwork?.adaptation?.byNpc[id];
  if(!record)return {withdrawal:0,initiativeOffset:0,baselineInitiativeDelta:0,phase:'BASELINE'};
  const d=developmentAt(record,at);
  return {withdrawal:d.withdrawal,initiativeOffset:d.baselineInitiativeDelta-Math.floor(d.withdrawal/18),
    baselineInitiativeDelta:d.baselineInitiativeDelta,
    phase:d.withdrawal>=36?'WITHDRAWN':d.withdrawal>0?'RECOVERING':'BASELINE'};
}
export function validateAdaptation(state:WorldState):void {
  const a=state.intelligence?.socialNetwork?.adaptation;
  if(!a)return;
  const fail=()=>{throw new WorldError('INVALID_ADAPTATION','Corrupted personality development');};
  if(a.schemaVersion!==1||typeof a.byNpc!=='object'||a.byNpc===null||Array.isArray(a.byNpc))fail();
  for(const [id,d] of Object.entries(a.byNpc)){
    if(state.people[id]?.kind!=='NPC'||d.ownerId!==id||!Number.isSafeInteger(d.withdrawal)||d.withdrawal<0||d.withdrawal>90||
      !Number.isSafeInteger(d.baselineInitiativeDelta)||Math.abs(d.baselineInitiativeDelta)>3||
      !Number.isSafeInteger(d.updatedAt)||d.updatedAt<0||d.updatedAt>state.simMinute||
      ![d.negativeDays,d.positiveDays].every(x=>Array.isArray(x)&&x.length<=60&&x.every(v=>Number.isSafeInteger(v)&&v<=Math.floor(state.simMinute/DAY))&&new Set(x).size===x.length&&x.every((v,i)=>i===0||v>x[i-1]))||
      ![d.negativeMilestone,d.positiveMilestone,d.negativeCount,d.positiveCount].every(x=>Number.isSafeInteger(x)&&x>=0)||
      (d.negativeMilestone>d.negativeCount||d.positiveMilestone>d.positiveCount)||
      !Array.isArray(d.evidenceIds)||d.evidenceIds.length>64||new Set(d.evidenceIds).size!==d.evidenceIds.length||
      !d.evidenceIds.every(x=>typeof x==='string'&&x.startsWith(state.worldId+':')))fail();
  }
}
