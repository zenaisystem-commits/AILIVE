/** Canonical domain action rules; extracted without changing rules. */
import type {DomainStateV2,DomainAgent} from './domain-v2.js';
import type {ActionDefinitionV1,ActionScope,AppliedEffectV1} from './capabilities.js';
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import {activeExecutions} from './domain-action-state.js';
import {accrueDomainNeeds} from './domain-recovery.js';
export const integer=(n:unknown,min=-1_000_000_000,max=1_000_000_000):n is number=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;

export function valid(ok:unknown,message:string,code='INVALID_ACTION_PACK'):asserts ok {if(!ok)throw new WorldError(code,message);}

export function grant(s:DomainStateV2,actorId:string,definition:ActionDefinitionV1){
  return s.actions!.pack.grants.some(g=>g.personId===actorId&&g.capabilityId===definition.capabilityId&&
    (g.contextId===undefined||g.contextId===s.people[actorId]?.contextId));
}

export function projectedAgent(s:DomainStateV2,actorId:string,at:number):DomainAgent|undefined {
  const a=s.scheduler.agents[actorId];if(!a)return undefined;
  const result=clone(a),proxy={activity:result.activity==='ACTION'?'WAIT' as const:result.activity,updatedAt:result.updatedAt,needs:result.needs};
  accrueDomainNeeds(s,actorId,proxy,at);result.updatedAt=proxy.updatedAt;return result;
}

export function view(s:DomainStateV2,actorId:string,targetId:string|null,agent:DomainAgent|undefined){
  return {ACTOR:clone(Object.hasOwn(s.actions!.actorValues,actorId)?s.actions!.actorValues[actorId]:{}),TARGET:clone(targetId?s.actions!.resources[targetId]?.values??{}:{}),NEED:clone(agent?.needs??{})} as Record<ActionScope,Record<string,number>>;
}

export function effects(s:DomainStateV2,actorId:string,targetId:string|null,d:ActionDefinitionV1,agent:DomainAgent|undefined){
  const values=view(s,actorId,targetId,agent),applied:AppliedEffectV1[]=[];
  for(const c of d.preconditions){
    const value=values[c.scope][c.key];
    valid(value!==undefined&&(c.op==='gte'?value>=c.value:c.op==='lte'?value<=c.value:value===c.value),'Precondition is not met','PRECONDITION_FAILED');
  }
  for(const e of d.effects){
    const before=values[e.scope][e.key];valid(before!==undefined,'Effect attribute is absent','MISSING_ATTRIBUTE');
    const after=e.op==='add'?before+e.value:e.value,a=s.actions!.pack.attributes.find(x=>x.id===e.key);
    const bounds=e.scope==='NEED'?{min:0,max:100}:a!;
    valid(integer(after,bounds.min,bounds.max),'Effect exceeds declared bounds','EFFECT_OUT_OF_RANGE');
    values[e.scope][e.key]=after;applied.push({scope:e.scope,key:e.key,before,after});
  }
  return applied;
}

export function definitionFor(s:DomainStateV2,actionId:string){
  const d=s.actions?.pack.actions.find(a=>a.id===actionId);
  valid(d,'Unknown registered action','UNKNOWN_ACTION');return d;
}

export function checkAccess(s:DomainStateV2,actorId:string,targetId:string|null,d:ActionDefinitionV1,exceptId?:string){
  valid(Object.hasOwn(s.people,actorId)&&grant(s,actorId,d),'Capability grant is missing','POLICY_DENIED');
  const contextId=s.people[actorId].contextId;
  valid(!d.contextIds||d.contextIds.includes(contextId),'Action unavailable in this context','ACTION_CONTEXT_DENIED');
  valid(!s.scheduler.agents[actorId]?.transit,'Actor is travelling','CONTEXT_BUSY');
  valid(!activeExecutions(s).some(e=>e.actorId===actorId&&e.id!==exceptId),'Actor is busy','ACTION_BUSY');
  valid(d.requiresTarget?targetId!==null&&Object.hasOwn(s.actions!.resources,targetId)&&s.actions!.resources[targetId].contextId===contextId:targetId===null,
    'Target is unavailable or not co-located','INVALID_ACTION_TARGET');
  if(targetId)valid(!activeExecutions(s).some(e=>e.targetId===targetId&&e.id!==exceptId),'Target is reserved','RESOURCE_BUSY');
}

/** Read-only, bounded projection through the *same* access/precondition/effect rules.
 * Used solely for optimistic planning; the real action is always prepared again. */
export function previewRegisteredEffects(s:DomainStateV2,actorId:string,actionId:string,targetId:string|null):AppliedEffectV1[] {
  const d=definitionFor(s,actionId);
  checkAccess(s,actorId,targetId,d);
  valid(d.durationMinutes===0||s.scheduler.enabled,'Timed action requires scheduler','SCHEDULER_INACTIVE');
  return effects(s,actorId,targetId,d,projectedAgent(s,actorId,s.simMinute));
}
