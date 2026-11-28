import {recordWorldObjectCompletion} from './domain-object-completion.js';
export {recordWorldObjectCompletion} from './domain-object-completion.js';
/** ALW-013, opt-in object/venue affordances. World objects offer registered actions;
 * they cannot author outcomes or bypass existing capability and time gates. */
import {clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change} from './types.js';
import type {ActionPackV1,AppliedEffectV1} from './capabilities.js';
import {previewRegisteredEffects} from './domain-action-rules.js';
import {runningAction} from './domain-action-state.js';
import type {DomainEventV2,DomainStateV2,WorldContext} from './domain-v2.js';
import {contactBusy} from './domain-contact-activity.js';
import {dailyPhase,routineFor,untilProtected,clockMinute} from './domain-daily-routine.js';
import {accrueDomainNeeds} from './domain-recovery.js';
import {validatePortableTags} from './portable-personality.js';
import {effectiveDomainProfile} from './domain-effective-profile.js';
import type {DailyRoutineV2} from './domain-daily-routine.js';

export interface WorldObjectV1 {
  id:string;kind:'HOME'|'WORK'|'SOCIAL';contextId:string;
  actionId:string;targetId?:string;appeal:number;tags?:string[];
}
export interface WorldInteractionConfigV1 {
  schemaVersion:1;ruleVersion:1;enabled:true;intervalMinutes:number;
  cooldownMinutes:number;minUtility:number;objects:WorldObjectV1[];
}
/** Opt-in V2 leaves every V1 archived decision and event unchanged. */
export interface WorldInteractionConfigV2 extends Omit<WorldInteractionConfigV1,'ruleVersion'> {ruleVersion:2;}
/** V3 adds character-specific preferences and bounded habituation. */
export interface WorldInteractionConfigV3 extends Omit<WorldInteractionConfigV2,'ruleVersion'> {
  ruleVersion:3;habitWindowMinutes:number;habitPenalty:number;
}
export type WorldInteractionConfig=WorldInteractionConfigV1|WorldInteractionConfigV2|WorldInteractionConfigV3;
export interface WorldInteractionOptionV1 {
  objectId:string;kind:WorldObjectV1['kind'];actionId:string;targetId:string|null;
  available:boolean;reason:string|null;needBenefit:number;durationCost:number;
  repeatCost:number;appeal:number;utility:number|null;
  /** Only emitted under V3: auditable personality and own-experience contributions. */
  traitAffinity?:number;memoryAdjustment?:number;habituationCost?:number;
}
export interface WorldInteractionTraceV1 {
  actorId:string;at:number;contextId:string;phase:'FREE'|'WORK'|'REST'|null;
  choice:'ACTION'|'STAY'|'UNAVAILABLE';objectId:string|null;
  options:WorldInteractionOptionV1[];
}
export interface WorldInteractionStateV1 {
  schemaVersion:1;config:WorldInteractionConfig;
  lastChoices:Record<string,WorldInteractionTraceV1>;
  lastAttempts:Record<string,Record<string,number>>;
  recentCompletions?:Record<string,{objectId:string;actionId:string;at:number}[]>;
}
const obj=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const int=(v:unknown,min:number,max:number)=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const id=(v:unknown)=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(v)&&!['__proto__','constructor','prototype'].includes(v);
const fields=(x:object,ks:string[])=>Object.keys(x).every(k=>ks.includes(k));
function requireValid(ok:unknown,message:string):asserts ok {if(!ok)throw new WorldError('INVALID_WORLD_INTERACTIONS',message);}

export function validateWorldInteractionConfig(c:unknown,contexts:WorldContext[],pack?:ActionPackV1):asserts c is WorldInteractionConfig {
  requireValid(obj(c)&&fields(c,c.ruleVersion===3?['schemaVersion','ruleVersion','enabled','intervalMinutes','cooldownMinutes','minUtility','objects','habitWindowMinutes','habitPenalty']:
      ['schemaVersion','ruleVersion','enabled','intervalMinutes','cooldownMinutes','minUtility','objects'])&&
    c.schemaVersion===1&&(c.ruleVersion===1||c.ruleVersion===2||c.ruleVersion===3)&&c.enabled===true&&int(c.intervalMinutes,30,1440)&&
    int(c.cooldownMinutes,30,4320)&&int(c.minUtility,-1000,1000)&&
    Array.isArray(c.objects)&&c.objects.length>=1&&c.objects.length<=128&&!!pack&&
    (c.ruleVersion!==3||(int(c.habitWindowMinutes,60,10080)&&int(c.habitPenalty,0,100))),
    'World interactions require a bounded policy and registered actions');
  const seen=new Set<string>();
  for(const o of c.objects){
    requireValid(obj(o)&&fields(o,c.ruleVersion===3?['id','kind','contextId','actionId','targetId','appeal','tags']:
      ['id','kind','contextId','actionId','targetId','appeal'])&&id(o.id)&&
      !seen.has(o.id)&&['HOME','WORK','SOCIAL'].includes(o.kind)&&int(o.appeal,0,100)&&
      contexts.some(x=>x.id===o.contextId&&x.kind==='SPATIAL')&&
      (o.targetId===undefined||id(o.targetId)), 'Invalid world object');
    if(c.ruleVersion===3&&o.tags!==undefined){
      let normalized:string[];
      try{normalized=validatePortableTags(o.tags,'world object tags');}
      catch{throw new WorldError('INVALID_WORLD_INTERACTIONS','Invalid world object tags');}
      requireValid(JSON.stringify(normalized)===JSON.stringify(o.tags),'Object tags must be normalized');
    }
    seen.add(o.id);
    const action=pack!.actions.find(x=>x.id===o.actionId);
    requireValid(!!action&&action.requiresTarget===(o.targetId!==undefined)&&
      (!action.contextIds||action.contextIds.includes(o.contextId))&&
      (o.targetId===undefined||pack!.resources.some(r=>r.id===o.targetId&&r.contextId===o.contextId)),
      'Object must reference an actionable co-located capability');
  }
}
export function initialWorldInteractions(config:WorldInteractionConfig):WorldInteractionStateV1 {
  return {schemaVersion:1,config:clone(config),lastChoices:{},lastAttempts:{},
    ...(config.ruleVersion===3?{recentCompletions:{}}:{})};
}
/** This is an environmental offer, NOT an authorization to act. */
export function objectOffersAction(s:DomainStateV2,actorId:string,actionId:string,targetId:string|null):boolean {
  return !!s.worldInteractions?.config.objects.some(o=>o.kind==='WORK'&&o.contextId===s.people[actorId]?.contextId&&
    o.actionId===actionId&&(o.targetId??null)===targetId);
}
function benefit(effects:AppliedEffectV1[],needs:{energy:number;social:number;stress:number}):number {
  let result=0;
  for(const e of effects){
    if(e.scope!=='NEED')continue;
    const delta=e.after-e.before;
    if(e.key==='energy')result+=delta>=0?Math.floor(delta*(100-needs.energy)/10):delta*3;
    if(e.key==='social')result+=delta>=0?Math.floor(delta*(100-needs.social)/10):delta*3;
    if(e.key==='stress')result+=delta<=0?Math.floor(-delta*needs.stress/10):-delta*3;
  }
  return result;
}
/** Shortest declared physical journey: no implicit teleportation to protected contexts. */
function travelTo(s:DomainStateV2,from:string,to:string):number|null {
  if(from===to)return 0;
  const dist=new Map<string,number>([[from,0]]),visited=new Set<string>();
  while(dist.size){
    const pending=[...dist].filter(([id])=>!visited.has(id)).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]));
    if(!pending.length)break;
    const [id,minutes]=pending[0];if(id===to)return minutes;
    visited.add(id);
    for(const edge of s.contexts[id]?.connections??[]){
      const next=minutes+edge.minutes;
      if(!visited.has(edge.contextId)&&(!dist.has(edge.contextId)||next<dist.get(edge.contextId)!))
        dist.set(edge.contextId,next);
    }
  }
  return null;
}
function nextProtectedContext(r:DailyRoutineV2,at:number):string {
  const minute=clockMinute(at),day=Math.floor(at/1440)%7;
  const rest=(r.restStartMinute-minute+1440)%1440||1440;
  let soonest=rest,target=r.homeContextId;
  if(r.workContextId)for(let offset=0;offset<8;offset++){
    if(!r.workDays?.includes((day+offset)%7))continue;
    const delta=offset*1440+r.workStartMinute!-minute;
    if(delta>0&&delta<soonest){soonest=delta;target=r.workContextId;}
  }
  return target;
}
export function evaluateWorldInteractions(s:DomainStateV2,actorId:string,startDelayMinutes=1):WorldInteractionTraceV1 {
  requireValid(!!s.worldInteractions&&Object.hasOwn(s.people,actorId),'Object policy/actor not enabled');
  const cfg=s.worldInteractions.config,actor=s.scheduler.agents[actorId],routine=routineFor(s,actorId);
  const phase=routine?dailyPhase(routine,s.simMinute):null;
  const trace:WorldInteractionTraceV1={actorId,at:s.simMinute,contextId:s.people[actorId].contextId,
    phase,choice:'STAY',objectId:null,options:[]};
  const v3=cfg.ruleVersion===3?cfg:null;
  const profile=v3?effectiveDomainProfile(s,actorId):undefined;
  const ownMem=v3&&s.memory?.byNpc&&Object.hasOwn(s.memory.byNpc,actorId)?s.memory.byNpc[actorId].records:[];
  const recent=s.worldInteractions.recentCompletions;
  const recentDone=v3&&recent&&Object.hasOwn(recent,actorId)?recent[actorId]:[];
  const usable=!!actor&&s.scheduler.enabled&&!actor.transit&&actor.activity==='WAIT'&&
    !contactBusy(s,actorId)&&!runningAction(s,actorId);
  if(!usable){trace.choice='UNAVAILABLE';return trace;}
  for(const o of cfg.objects.filter(o=>o.contextId===trace.contextId).sort((a,b)=>a.id.localeCompare(b.id))){
    const definition=s.actions!.pack.actions.find(a=>a.id===o.actionId)!;
    const plannedWork=!!routine&&phase==='WORK';
    const allowed=o.kind==='WORK'?plannedWork:phase===null||phase==='FREE';
    let whyNot:string|null=null,effects:AppliedEffectV1[]=[];
    if(!allowed)whyNot=phase==='REST'?'PROTECTED_REST':plannedWork?'WORK_HAS_PRIORITY':'NOT_IN_WORK_SHIFT';
    // Work actions are initiated exclusively by the existing work scheduler.
    else if(o.kind==='WORK')whyNot='WORK_ROUTINE_AUTHORITY';
    else if(routine&&phase==='FREE'&&s.people[actorId].contextId===routine.workContextId&&routine.workContextId!==undefined)
      whyNot='WORKPLACE_FREE_TIME';
    // A leisure action must fully fit before the next protected work/rest block.
    if(!whyNot&&routine){
      const allowance=untilProtected(routine,s.simMinute);
      if(cfg.ruleVersion>=2){
        const destination=nextProtectedContext(routine,s.simMinute);
        const commute=travelTo(s,trace.contextId,destination);
        const buffer=s.socialVisits?.config.ruleVersion===1?0:(s.socialVisits?.config.commuteBufferMinutes??0);
        if(commute===null||definition.durationMinutes+startDelayMinutes+commute+buffer>allowance)whyNot='TIME_WINDOW';
      }else if(definition.durationMinutes+1>allowance)whyNot='TIME_WINDOW';
    }
    if(!whyNot&&Object.values(s.socialCommitments?.records??{}).some(agreement=>{
      if(agreement.status!=='ACCEPTED'||agreement.promisorId!==actorId)return false;
      if(agreement.actionId===o.actionId&&agreement.targetId===(o.targetId??null)&&
         agreement.contextId===o.contextId&&s.simMinute+definition.durationMinutes+1<=agreement.dueAt)return false;
      return agreement.dueAt<=s.simMinute+definition.durationMinutes+cfg.intervalMinutes+1;
    }))whyNot='PROMISE_CONFLICT';
    if(!whyNot){
      try{effects=previewRegisteredEffects(s,actorId,o.actionId,o.targetId??null);}
      catch(err){if(!(err instanceof WorldError))throw err;whyNot=err.code;}
    }
    // IDs may legitimately match inherited Object.prototype names (e.g. "toString").
    // Only persisted own entries are interaction history; never read prototype values.
    const attempts=s.worldInteractions.lastAttempts;
    const previous=Object.hasOwn(attempts,actorId)&&Object.hasOwn(attempts[actorId],o.id)
      ?attempts[actorId][o.id]:undefined;
    const elapsed=previous===undefined?cfg.cooldownMinutes:Math.max(0,s.simMinute-previous);
    const repeatCost=Math.floor(50*(cfg.cooldownMinutes-Math.min(cfg.cooldownMinutes,elapsed))/cfg.cooldownMinutes);
    const needBenefit=benefit(effects,actor.needs),durationCost=Math.ceil(definition.durationMinutes/5);
    let traitAffinity=0,memoryAdjustment=0,habituationCost=0;
    if(v3&&profile){
      const tagMatches=Math.min(24,(o.tags??[]).filter(t=>profile.interests.includes(t)).length*12);
      const traits=profile.traits;
      const kindBias=o.kind==='HOME'?traits.quietPreference*2:
        o.kind==='SOCIAL'?traits.disclosure+traits.initiative-traits.quietPreference:0;
      traitAffinity=tagMatches+kindBias;
      const latest=ownMem.filter(m=>m.actionId===o.actionId&&m.contextId===trace.contextId&&
        m.knowledgeType==='EXPERIENCED'&&(m.outcome==='COMPLETED'||m.outcome==='FAILED')&&
        s.simMinute-m.at<v3.habitWindowMinutes)
        .sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id))[0];
      if(latest)memoryAdjustment=latest.outcome==='COMPLETED'?Math.floor(traits.persistence/2):
        -(10+2*(10-traits.uncertaintyTolerance));
      const completions=recentDone.filter(x=>x.actionId===o.actionId&&s.simMinute-x.at<v3.habitWindowMinutes).length;
      const perAction=Math.max(0,v3.habitPenalty+traits.curiosity*2-traits.persistence);
      habituationCost=completions*perAction;
    }
    const utility=whyNot?null:o.appeal+needBenefit+traitAffinity+memoryAdjustment-durationCost-repeatCost-habituationCost;
    trace.options.push({objectId:o.id,kind:o.kind,actionId:o.actionId,targetId:o.targetId??null,
      available:whyNot===null,reason:whyNot,needBenefit,durationCost,repeatCost,appeal:o.appeal,utility,
      ...(v3?{traitAffinity,memoryAdjustment,habituationCost}:{})});
  }
  const top=trace.options.filter(x=>x.available&&x.utility!==null&&x.utility>cfg.minUtility)
    .sort((a,b)=>b.utility!-a.utility!||a.objectId.localeCompare(b.objectId))[0];
  if(top){trace.choice='ACTION';trace.objectId=top.objectId;}
  return trace;
}

export function ownWorldInteraction(s:DomainStateV2,actorId:string){
  requireValid(!!s.worldInteractions&&Object.hasOwn(s.people,actorId),'Object policy not enabled');
  return clone(Object.hasOwn(s.worldInteractions.lastChoices,actorId)
    ?s.worldInteractions.lastChoices[actorId]:null);
}
export function nextWorldInteractionChange(s:DomainStateV2,task:{id:number;at:number;personId:string}):Change {
  // Planning is read-only. V2's needs update is isolated to this actor,
  // avoiding a deep copy of the entire simulation projection per object tick.
  const projected={...s,simMinute:task.at};
  if((projected.worldInteractions?.config.ruleVersion??0)>=2&&projected.scheduler.agents[task.personId]){
    projected.scheduler={...s.scheduler,agents:{...s.scheduler.agents,
      [task.personId]:clone(s.scheduler.agents[task.personId])}};
    accrueDomainNeeds(projected,task.personId,projected.scheduler.agents[task.personId],task.at);
  }
  const trace=evaluateWorldInteractions(projected,task.personId);
  return {type:'WorldInteractionConsideredV2',actorId:null,affectedIds:[task.personId],visibility:'PRIVATE',
    payload:{contractVersion:1,taskId:task.id,at:task.at,personId:task.personId,trace}};
}
export function applyWorldInteractionChange(s:DomainStateV2,e:DomainEventV2):void {
  const p=e.payload as Record<string,any>;
  requireValid(s.queue[0]?.id===p.taskId&&s.queue[0]?.kind==='OBJECT_PLAN','Missing object scheduler task');
  s.simMinute=p.at;s.queue.shift();s.scheduler.processedTasks++;
  const ledger=s.worldInteractions!;
  ledger.lastChoices[p.personId]=clone(p.trace);
  const nextAt=p.at+ledger.config.intervalMinutes;
  if(Number.isSafeInteger(nextAt))s.queue.push({id:s.scheduler.nextTaskId++,at:nextAt,priority:4,
    personId:p.personId,kind:'OBJECT_PLAN'});
  if(p.trace.choice==='ACTION'){
    const objectId=p.trace.objectId;
    if(!Object.hasOwn(ledger.lastAttempts,p.personId))ledger.lastAttempts[p.personId]={};
    ledger.lastAttempts[p.personId][objectId]=p.at;
    s.queue.push({id:s.scheduler.nextTaskId++,at:p.at+1,priority:5,
      personId:p.personId,kind:'OBJECT_ACTION',objectId});
  }
  s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
}
export function validateWorldInteractionState(s:DomainStateV2, configurationAlreadyChecked=false):void {
  if(!s.worldInteractions)return;
  const w=s.worldInteractions;if(!configurationAlreadyChecked)validateWorldInteractionConfig(w.config,Object.values(s.contexts),s.actions?.pack);
  requireValid(w.schemaVersion===1&&fields(w,w.config?.ruleVersion===3?['schemaVersion','config','lastChoices','lastAttempts','recentCompletions']:
      ['schemaVersion','config','lastChoices','lastAttempts'])&&
    obj(w.lastChoices)&&obj(w.lastAttempts),'Invalid object state');
  if(w.config.ruleVersion===3){
    const completions=w.recentCompletions;
    requireValid(obj(completions),'Missing V3 habituation state');
    for(const [person,items] of Object.entries(completions)){
      requireValid(Object.hasOwn(s.people,person)&&Array.isArray(items)&&items.length<=16,'Invalid V3 completion history');
      let lastAt=-1;
      for(const item of items){
        requireValid(obj(item)&&fields(item,['objectId','actionId','at'])&&
          w.config.objects.some(o=>o.id===item.objectId&&o.actionId===item.actionId)&&
          int(item.at,0,s.simMinute)&&item.at>=lastAt,'Invalid V3 completion evidence');
        lastAt=item.at;
      }
    }
  }else requireValid(w.recentCompletions===undefined,'Legacy worlds cannot contain V3 history');
  for(const [person,t] of Object.entries(w.lastChoices))requireValid(Object.hasOwn(s.people,person)&&obj(t)&&
    t.actorId===person&&int(t.at,0,s.simMinute)&&['ACTION','STAY','UNAVAILABLE'].includes(t.choice)&&
    Array.isArray(t.options)&&t.options.length<=w.config.objects.length&&
    (t.objectId===null||w.config.objects.some(o=>o.id===t.objectId)),'Invalid object trace');
  for(const [person,times] of Object.entries(w.lastAttempts)){
    requireValid(Object.hasOwn(s.people,person)&&obj(times)&&Object.keys(times).length<=w.config.objects.length,'Invalid object history');
    for(const [o,at] of Object.entries(times))requireValid(w.config.objects.some(x=>x.id===o)&&int(at,0,s.simMinute),'Invalid object attempt');
  }
}
