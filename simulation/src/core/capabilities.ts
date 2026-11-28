import {integer,valid,grant,projectedAgent,effects,definitionFor,checkAccess} from './domain-action-rules.js';
export {previewRegisteredEffects} from './domain-action-rules.js';
import {recentActionExecutions} from './domain-action-history.js';
export {recentActionExecutions} from './domain-action-history.js';

export {activeExecutions,runningAction} from './domain-action-state.js';
/** ALW-006/007: declarative, seed-bound capability/action contract. No eval,
 * provider calls or host functions can become an effect. All effects are numeric
 * and confined to the bound actor, its needs, or one co-located resource. */
import {canonical,clone} from './canonical.js';
import {WorldError} from './types.js';
import type {Change} from './types.js';
import {advanceNeeds} from './activity-policy.js';
import {accrueDomainNeeds} from './domain-recovery.js';
import {selectWorkReleaseRecipient} from './domain-visits.js';
import {hasMeasuredRest,hasWorkFairness,hasSingleFairRelease,hasIndividualBehaviorV9} from './domain-visit-versions.js';
import {recordWorldObjectCompletion} from './domain-object-completion.js';
import {effectiveDomainProfile} from './domain-effective-profile.js';
import type {DomainStateV2,WorldContext,DomainPerson} from './domain-v2.js';
export type ActionScope='ACTOR'|'TARGET'|'NEED';
export interface AttributeV1 {id:string;min:number;max:number;}
export interface NumericConditionV1 {scope:ActionScope;key:string;op:'gte'|'lte'|'eq';value:number;}
export interface NumericEffectV1 {scope:ActionScope;key:string;op:'add'|'set';value:number;}
export interface ResourceV1 {id:string;contextId:string;values:Record<string,number>;}
export interface ActionDefinitionV1 {
  id:string;version:1;capabilityId:string;durationMinutes:number;requiresTarget:boolean;
  contextIds?:string[];visibility?:'PRIVATE'|'PUBLIC';
  preconditions:NumericConditionV1[];effects:NumericEffectV1[];
}
export interface ActionPackV1 {
  schemaVersion:1;
  capabilities:{id:string;version:1}[];
  attributes:AttributeV1[];resources:ResourceV1[];
  actorValues:Record<string,Record<string,number>>;
  grants:{personId:string;capabilityId:string;contextId?:string}[];
  actions:ActionDefinitionV1[];
}
export interface ExecuteActionV1 {type:'EXECUTE_ACTION';actorId:string;actionId:string;executionId:string;targetId?:string;}
export interface ActionFinishTask {id:number;at:number;priority:1;personId:string;kind:'ACTION_FINISH';executionId:string;}
export interface ActionExecutionV1 {
  id:string;actionId:string;actorId:string;contextId:string;targetId:string|null;startedAt:number;finishesAt:number;
  status:'RUNNING'|'COMPLETED'|'FAILED';reason:string|null;
}
export interface ActionRuntimeV1 {
  schemaVersion:1;pack:ActionPackV1;actorValues:Record<string,Record<string,number>>;
  resources:Record<string,ResourceV1>;executions:Record<string,ActionExecutionV1>;
}
/** Explicit opt-in. Immutable event log is the complete execution archive.
 * Only reservations and a bounded private read cache remain in the projection.
 * usedIds is a compact uniqueness index, not an execution/receipt archive. */
export interface ActionRuntimeV2 {
  schemaVersion:2;pack:ActionPackV1;actorValues:Record<string,Record<string,number>>;
  resources:Record<string,ResourceV1>;active:Record<string,ActionExecutionV1>;
  recent:ActionExecutionV1[];usedIds:Record<string,true>;completedCount:number;
}
/** V3 keeps no unbounded uniqueness set inside the projection.  The authoritative
 * execution-ID lookup is the trusted SQLite event index, under the commit lock.
 * Full replay/restore independently checks uniqueness across journal prefixes. */
export interface ActionRuntimeV3 {
  schemaVersion:3;pack:ActionPackV1;actorValues:Record<string,Record<string,number>>;
  resources:Record<string,ResourceV1>;active:Record<string,ActionExecutionV1>;
  recent:ActionExecutionV1[];completedCount:number;
}
export type ActionRuntime=ActionRuntimeV1|ActionRuntimeV2|ActionRuntimeV3;
export const RECENT_ACTION_LIMIT=64;

export function actionExecutionById(s:DomainStateV2,executionId:string):ActionExecutionV1|undefined {
  const a=s.actions;return a&&(a.schemaVersion===2||a.schemaVersion===3)?(Object.hasOwn(a.active,executionId)?a.active[executionId]:undefined):
    a&&Object.hasOwn(a.executions,executionId)?a.executions[executionId]:undefined;
}
export function actionExecutionExists(s:DomainStateV2,executionId:string):boolean {
  const a=s.actions;return !!a&&(a.schemaVersion===2?Object.hasOwn(a.usedIds,executionId):a.schemaVersion===3?Object.hasOwn(a.active,executionId)||a.recent.some(e=>e.id===executionId):Object.hasOwn(a.executions,executionId));
}

export function upgradeActionRuntime(s:DomainStateV2):Change {
  valid(!!s.actions&&s.actions.schemaVersion===1,'Action ledger is absent or already upgraded','INVALID_ACTION_STATE');
  return {type:'ActionLedgerUpgradedV2',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{contractVersion:1}};
}
export function applyActionRuntimeUpgrade(s:DomainStateV2):void {
  const a=s.actions!;
  valid(a.schemaVersion===1,'Action ledger is already upgraded','INVALID_ACTION_STATE');
  const all=Object.values(a.executions);
  const active=Object.fromEntries(all.filter(e=>e.status==='RUNNING').map(e=>[e.id,e]));
  const recent=all.filter(e=>e.status!=='RUNNING').sort((x,y)=>x.startedAt-y.startedAt||x.id.localeCompare(y.id)).slice(-RECENT_ACTION_LIMIT);
  s.actions={schemaVersion:2,pack:a.pack,actorValues:a.actorValues,resources:a.resources,
    active,recent,usedIds:Object.fromEntries(all.map(e=>[e.id,true])) as Record<string,true>,
    completedCount:all.length-Object.keys(active).length};
}
/** Separate host-only, explicit V2 -> V3 migration. Old history is never rewritten. */
export function upgradeActionRuntimeV3(s:DomainStateV2):Change {
  valid(!!s.actions&&s.actions.schemaVersion===2,'V3 requires an existing V2 action ledger','INVALID_ACTION_STATE');
  return {type:'ActionLedgerUpgradedV3',actorId:null,affectedIds:[],visibility:'INTERNAL',payload:{contractVersion:1}};
}
export function applyActionRuntimeUpgradeV3(s:DomainStateV2):void {
  const a=s.actions!;
  valid(a.schemaVersion===2,'V3 action ledger is already upgraded','INVALID_ACTION_STATE');
  s.actions={schemaVersion:3,pack:a.pack,actorValues:a.actorValues,resources:a.resources,
    active:a.active,recent:a.recent,completedCount:a.completedCount};
}
export interface AppliedEffectV1 {scope:ActionScope;key:string;before:number;after:number;}
const record=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);

const keys=(o:object,ks:string[])=>Object.keys(o).every(k=>ks.includes(k));
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(v)&&
  !v.split('.').some(x=>['constructor','__proto__','prototype'].includes(x));

const unique=(xs:{id:string}[])=>new Set(xs.map(x=>x.id)).size===xs.length;
const needs=['energy','social','stress'];
export function validateActionPack(pack:unknown,people:DomainPerson[],contexts:WorldContext[]):asserts pack is ActionPackV1 {
  valid(record(pack)&&keys(pack,['schemaVersion','capabilities','attributes','resources','actorValues','grants','actions'])&&pack.schemaVersion===1,'Unsupported action pack');
  const p=pack as unknown as ActionPackV1;
  valid(Array.isArray(p.capabilities)&&p.capabilities.length<=128&&p.capabilities.every(c=>record(c)&&keys(c,['id','version'])&&id(c.id)&&c.version===1)&&unique(p.capabilities),'Invalid capabilities');
  valid(Array.isArray(p.attributes)&&p.attributes.length<=64&&p.attributes.every(a=>record(a)&&keys(a,['id','min','max'])&&id(a.id)&&integer(a.min)&&integer(a.max)&&a.min<=a.max)&&unique(p.attributes),'Invalid attributes');
  const values=(v:unknown)=>record(v)&&Object.entries(v).every(([key,value])=>{
    const a=p.attributes.find(x=>x.id===key);return !!a&&integer(value,a.min,a.max);
  });
  valid(Array.isArray(p.resources)&&p.resources.length<=256&&p.resources.every(r=>record(r)&&keys(r,['id','contextId','values'])&&id(r.id)&&contexts.some(c=>c.id===r.contextId)&&values(r.values))&&unique(p.resources),'Invalid resources');
  valid(record(p.actorValues)&&Object.entries(p.actorValues).every(([personId,v])=>people.some(n=>n.id===personId)&&values(v)),'Invalid actor values');
  valid(Array.isArray(p.grants)&&p.grants.length<=4096&&p.grants.every(g=>record(g)&&keys(g,['personId','capabilityId','contextId'])&&people.some(n=>n.id===g.personId)&&
    p.capabilities.some(c=>c.id===g.capabilityId)&&(g.contextId===undefined||contexts.some(c=>c.id===g.contextId)))&&
    new Set(p.grants.map(g=>`${g.personId}/${g.capabilityId}/${g.contextId??''}`)).size===p.grants.length,'Invalid capability grants');
  const term=(t:NumericConditionV1|NumericEffectV1,condition:boolean)=>record(t)&&keys(t,['scope','key','op','value'])&&
    ['ACTOR','TARGET','NEED'].includes(t.scope)&&id(t.key)&&integer(t.value)&&
    (condition?['gte','lte','eq']:['add','set']).includes(t.op)&&
    (t.scope==='NEED'?needs.includes(t.key):p.attributes.some(a=>a.id===t.key))&&
    (condition||t.op!=='set'||(t.scope==='NEED'?integer(t.value,0,100):p.attributes.some(a=>a.id===t.key&&integer(t.value,a.min,a.max))));
  valid(Array.isArray(p.actions)&&p.actions.length<=128&&p.actions.every(a=>record(a)&&keys(a,['id','version','capabilityId','durationMinutes','requiresTarget','contextIds','visibility','preconditions','effects'])&&
    id(a.id)&&a.version===1&&p.capabilities.some(c=>c.id===a.capabilityId)&&integer(a.durationMinutes,0,1440)&&typeof a.requiresTarget==='boolean'&&
    (a.visibility===undefined||['PRIVATE','PUBLIC'].includes(a.visibility))&&
    (a.contextIds===undefined||Array.isArray(a.contextIds)&&a.contextIds.length>0&&a.contextIds.every(x=>contexts.some(c=>c.id===x))&&new Set(a.contextIds).size===a.contextIds.length)&&
    Array.isArray(a.preconditions)&&a.preconditions.length<=32&&a.preconditions.every(c=>term(c,true))&&
    Array.isArray(a.effects)&&a.effects.length>0&&a.effects.length<=32&&a.effects.every(e=>term(e,false))&&
    (a.requiresTarget||![...a.preconditions,...a.effects].some(t=>t.scope==='TARGET')))&&unique(p.actions),'Invalid action definitions');
}
export function initialActionRuntime(pack:ActionPackV1):ActionRuntimeV1 {
  return {schemaVersion:1,pack:clone(pack),actorValues:clone(pack.actorValues),
    resources:Object.fromEntries(pack.resources.map(r=>[r.id,clone(r)])),executions:{}};
}

export function prepareRegisteredAction(s:DomainStateV2,a:ExecuteActionV1,scheduled=false):Change {
  valid(record(a)&&keys(a,['type','actorId','actionId','executionId','targetId'])&&a.type==='EXECUTE_ACTION'&&id(a.actorId)&&id(a.actionId)&&id(a.executionId)&&
    (a.targetId===undefined||id(a.targetId)),'Invalid execution request','INVALID_ACTION');
  // Historical manual execution IDs remain replayable. Fresh host commands
  // are checked at the domain command boundary instead of this replay path.
  const d=definitionFor(s,a.actionId),targetId=a.targetId??null;
  valid(!actionExecutionExists(s,a.executionId),'Execution ID already used','EXECUTION_EXISTS');
  checkAccess(s,a.actorId,targetId,d);
  valid(d.durationMinutes===0||s.scheduler.enabled,'Timed action requires scheduler','SCHEDULER_INACTIVE');
  const finishesAt=s.simMinute+d.durationMinutes;
  valid(Number.isSafeInteger(finishesAt),'Unsafe completion time','INVALID_TIME');
  const agent=projectedAgent(s,a.actorId,s.simMinute),applied=effects(s,a.actorId,targetId,d,agent);
  const execution:ActionExecutionV1={id:a.executionId,actionId:a.actionId,actorId:a.actorId,contextId:s.people[a.actorId].contextId,targetId,
    startedAt:s.simMinute,finishesAt,status:d.durationMinutes?'RUNNING':'COMPLETED',reason:null};
  return {type:d.durationMinutes?'ActionStartedV2':'ActionCompletedV2',actorId:a.actorId,affectedIds:[a.actorId],visibility:d.visibility??'PRIVATE',
    payload:{contractVersion:1,execution,agent:agent??null,effects:d.durationMinutes?[]:applied}};
}
export function prepareRegisteredFinish(s:DomainStateV2):Change {
  const task=s.queue[0];valid(task?.kind==='ACTION_FINISH','No action completion task','INVALID_ACTION');
  const old=actionExecutionById(s,task.executionId);
  valid(old?.status==='RUNNING'&&old.actorId===task.personId&&old.finishesAt===task.at,'Invalid scheduled execution','INVALID_ACTION');
  const d=definitionFor(s,old.actionId),agent=projectedAgent(s,old.actorId,task.at);
  let applied:AppliedEffectV1[]=[],reason:string|null=null;
  try{
    checkAccess(s,old.actorId,old.targetId,d,old.id);
    valid(s.people[old.actorId].contextId===old.contextId,'Execution context changed','ACTION_CONTEXT_DENIED');
    applied=effects(s,old.actorId,old.targetId,d,agent);
  }catch(e){if(!(e instanceof WorldError))throw e;reason=e.code;}
  return {type:'ActionCompletedV2',actorId:null,affectedIds:[old.actorId],visibility:d.visibility??'PRIVATE',
    payload:{contractVersion:1,execution:{...clone(old),status:reason?'FAILED':'COMPLETED',reason},agent:agent??null,effects:applied,
      taskId:task.id,at:task.at}};
}
export function applyRegisteredChange(s:DomainStateV2,p:Record<string,any>,started:boolean):void {
  const e=p.execution as ActionExecutionV1;
  if(p.taskId!==undefined){s.queue.shift();s.simMinute=p.at;s.scheduler.processedTasks++;}
  if(p.agent)s.scheduler.agents[e.actorId]=clone(p.agent);
  if(hasMeasuredRest(s.socialVisits?.config)&&s.scheduler.agents[e.actorId])
    s.scheduler.agents[e.actorId].updatedAt=s.simMinute; // reset when action starts or ends
  if(started){
    s.scheduler.agents[e.actorId].activity='ACTION';
    s.queue.push({id:s.scheduler.nextTaskId++,at:e.finishesAt,priority:1,personId:e.actorId,kind:'ACTION_FINISH',executionId:e.id});
    s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
  }else{
    if(s.scheduler.agents[e.actorId])s.scheduler.agents[e.actorId].activity='WAIT';
    for(const effect of p.effects as AppliedEffectV1[]){
      if(effect.scope==='ACTOR')s.actions!.actorValues[e.actorId][effect.key]=effect.after;
      else if(effect.scope==='TARGET')s.actions!.resources[e.targetId!].values[effect.key]=effect.after;
      else s.scheduler.agents[e.actorId].needs[effect.key as 'energy'|'social'|'stress']=effect.after;
    }
  }
  const ledger=s.actions!;
  if(ledger.schemaVersion===1)ledger.executions[e.id]=clone(e);
  else {
    if(started)ledger.active[e.id]=clone(e);
    else {
      delete ledger.active[e.id];
      ledger.recent.push(clone(e));
      if(ledger.recent.length>RECENT_ACTION_LIMIT)ledger.recent.shift();
      ledger.completedCount++;
    }
    if(ledger.schemaVersion===2)ledger.usedIds[e.id]=true;
  }
  if(!started)recordWorldObjectCompletion(s,e);
  // V6+: fairness ledger is derived exclusively from verified work-start events.
  const fair=hasWorkFairness(s.socialVisits?.config)?s.socialVisits!.workFairness:null;
  if(fair&&p.taskId!==undefined&&e.id===`work-${p.taskId}`){
    fair.starts[e.actorId]++;
    fair.lastStartedAt[e.actorId]=s.simMinute;
  }
  // When a work target becomes free, wake *eligible* workers deterministically.
  // Queued retries are still ordinary WORK_ACTION tasks and recheck every gate.
  if(fair&&!started&&e.targetId&&e.id.startsWith('work-')&&hasWorkFairness(s.socialVisits?.config)){
    const vcfg=s.socialVisits!.config;
    if(hasWorkFairness(vcfg)){
      const retryAt=s.simMinute+vcfg.workFairness.retryDelayMinutes;
      if(Number.isSafeInteger(retryAt)){
        const candidates=new Set(vcfg.workTasks.filter(t=>t.targetId===e.targetId)
          .map(t=>t.personId));
        // V7+ schedules the next *willing* contender only. In V6, retain the
        // original all-contender retry order for byte-identical archived replay.
        const selected=hasSingleFairRelease(vcfg)
          ?selectWorkReleaseRecipient(s,e.targetId,retryAt):null;
        const eligibleOrder=hasSingleFairRelease(vcfg)
          ?(selected?[selected]:[])
          :[...candidates].sort((a,b)=>fair.starts[a]-fair.starts[b]||
             (fair.lastStartedAt[a]??-1)-(fair.lastStartedAt[b]??-1)||a.localeCompare(b));
        for(const who of eligibleOrder){
          const routine=vcfg.routines.find(r=>r.personId===who);
          const work=vcfg.workTasks.find(t=>t.personId===who&&t.targetId===e.targetId);
          const definition=s.actions?.pack.actions.find(a=>a.id===work?.actionId);
          if(!routine||!definition||s.people[who]?.contextId!==routine.workContextId||
            s.scheduler.agents[who]?.activity!=='WAIT'||
            // Shift eligibility rechecked again when the retry executes.
            !routine.workDays?.includes(Math.floor(retryAt/1440)%7)||
            retryAt%1440<routine.workStartMinute!||
            retryAt%1440+definition.durationMinutes+vcfg.workBufferMinutes>routine.workEndMinute!||
            s.queue.some(t=>t.kind==='WORK_ACTION'&&t.personId===who&&t.at<=retryAt))continue;
          s.queue.push({id:s.scheduler.nextTaskId++,at:retryAt,priority:5,personId:who,kind:'WORK_ACTION'});
        }
        s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
      }
    }
  }
  // V9 individual work pacing: if no WORK_ACTION is queued for the completing worker
  // (e.g., solo/untargeted work or no competing winner took over), schedule the next
  // work action after an individualized break based on persistence.
  if(!started&&e.status==='COMPLETED'&&e.id.startsWith('work-')&&hasIndividualBehaviorV9(s.socialVisits?.config)){
    const vcfg=s.socialVisits!.config;
    if(hasIndividualBehaviorV9(vcfg)){
      const traits=effectiveDomainProfile(s,e.actorId)?.traits;
      const pause=(vcfg.workBreakMinutes??10)+Math.floor((10-(traits?.persistence??5))/2)*5;
      const nextAt=s.simMinute+pause;
      const routine=vcfg.routines.find(r=>r.personId===e.actorId);
      const workerTasks=vcfg.workTasks.filter(t=>t.personId===e.actorId);
      const minDur=workerTasks.reduce((m,t)=>{
        const d=s.actions?.pack.actions.find(a=>a.id===t.actionId)?.durationMinutes??Infinity;
        return Math.min(m,d);
      },Infinity);
      if(Number.isSafeInteger(nextAt)&&routine&&s.people[e.actorId]?.contextId===routine.workContextId&&
        s.scheduler.agents[e.actorId]?.activity==='WAIT'&&
        (s.scheduler.agents[e.actorId]?.needs.energy??0)>=vcfg.minimumWorkEnergy&&
        routine.workDays?.includes(Math.floor(nextAt/1440)%7)&&
        nextAt%1440>=routine.workStartMinute!&&
        nextAt%1440+minDur+vcfg.workBufferMinutes<=routine.workEndMinute!&&
        !s.queue.some(t=>t.kind==='WORK_ACTION'&&t.personId===e.actorId&&t.at<=nextAt)){
        s.queue.push({id:s.scheduler.nextTaskId++,at:nextAt,priority:5,personId:e.actorId,kind:'WORK_ACTION'});
        s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
      }
    }
  }
  if(((s.planning?.ruleVersion??0)>=2)&&e.id.startsWith('auto-')&&!started){
    const agent=s.scheduler.agents[e.actorId];
    const intention=agent?.intention;
    if(intention){
      const first=intention.steps[0];
      if(e.status==='COMPLETED'&&first?.actionId===e.actionId&&first.targetId===e.targetId){
        intention.steps.shift();
        intention.remainingSteps--;
        intention.updatedAt=s.simMinute;
        if(intention.steps.length&&intention.remainingSteps>0){
          // Immediate actions and timed finishes both resume at the verified
          // completion time, not at an untrusted host callback.
          s.queue.push({id:s.scheduler.nextTaskId++,at:s.simMinute,priority:6,
            personId:e.actorId,kind:'AUTO_ACTION'});
          s.queue.sort((a,b)=>a.at-b.at||a.priority-b.priority||a.id-b.id);
        }else agent.intention=null;
      }else agent.intention=null;
    }
  }
}
export function availableRegisteredActions(s:DomainStateV2,actorId:string,{targetId}:{targetId?:string}={}){
  valid(Object.hasOwn(s.people,actorId),'Unknown actor','UNKNOWN_PERSON');
  return (s.actions?.pack.actions??[]).map(d=>{
    let reason:string|null=null;
    try{checkAccess(s,actorId,targetId??null,d);valid(d.durationMinutes===0||s.scheduler.enabled,'Scheduler required','SCHEDULER_INACTIVE');
      effects(s,actorId,targetId??null,d,projectedAgent(s,actorId,s.simMinute));
    }catch(e){if(!(e instanceof WorldError))throw e;reason=e.code;}
    return {actionId:d.id,version:d.version,durationMinutes:d.durationMinutes,requiresTarget:d.requiresTarget,allowed:reason===null,reason};
  });
}
export function actionStateFor(s:DomainStateV2,actorId:string,{targetId}:{targetId?:string}={}){
  valid(Object.hasOwn(s.people,actorId),'Unknown actor','UNKNOWN_PERSON');
  let resource:ResourceV1|null=null;
  if(targetId!==undefined){
    valid(s.actions&&!s.scheduler.agents[actorId]?.transit&&id(targetId)&&Object.hasOwn(s.actions.resources,targetId)&&s.actions.resources[targetId].contextId===s.people[actorId].contextId&&
      s.actions.pack.actions.some(d=>d.requiresTarget&&grant(s,actorId,d)&&(!d.contextIds||d.contextIds.includes(s.people[actorId].contextId))),
      'No capability to inspect this target','POLICY_DENIED');
    resource=clone(s.actions.resources[targetId]);
  }
  return {schemaVersion:1 as const,personId:actorId,values:clone(s.actions&&Object.hasOwn(s.actions.actorValues,actorId)?s.actions.actorValues[actorId]:{}),resource,
    executions:recentActionExecutions(s).filter(e=>e.actorId===actorId)
      .sort((a,b)=>a.startedAt-b.startedAt||(a.id<b.id?-1:a.id>b.id?1:0)).slice(-32).map(e=>clone(e))};
}
export function validateActionRuntime(s:DomainStateV2, configurationAlreadyChecked=false):void {
  const a=s.actions;if(a===undefined)return;
  valid(record(a)&&keys(a,a.schemaVersion===2?['schemaVersion','pack','actorValues','resources','active','recent','usedIds','completedCount']:a.schemaVersion===3?['schemaVersion','pack','actorValues','resources','active','recent','completedCount']:['schemaVersion','pack','actorValues','resources','executions'])&&[1,2,3].includes(a.schemaVersion),'Invalid action runtime','INVALID_ACTION_STATE');
  if(!configurationAlreadyChecked)validateActionPack(a.pack,Object.values(s.people),Object.values(s.contexts));
  const values=(v:unknown)=>record(v)&&Object.entries(v).every(([key,value])=>{const x=a.pack.attributes.find(t=>t.id===key);return !!x&&integer(value,x.min,x.max);});
  valid(record(a.actorValues)&&canonical(Object.keys(a.actorValues).sort())===canonical(Object.keys(a.pack.actorValues).sort())&&
    Object.entries(a.actorValues).every(([who,v])=>values(v)&&canonical(Object.keys(v).sort())===canonical(Object.keys(a.pack.actorValues[who]).sort())), 'Invalid actor ledger','INVALID_ACTION_STATE');
  valid(record(a.resources)&&canonical(Object.keys(a.resources).sort())===canonical(a.pack.resources.map(r=>r.id).sort())&&Object.entries(a.resources).every(([rid,r])=>
    record(r)&&keys(r,['id','contextId','values'])&&r.id===rid&&r.contextId===a.pack.resources.find(x=>x.id===rid)!.contextId&&values(r.values)&&
    canonical(Object.keys(r.values).sort())===canonical(Object.keys(a.pack.resources.find(x=>x.id===rid)!.values).sort())), 'Invalid resource ledger','INVALID_ACTION_STATE');
  if(a.schemaVersion!==1){
    valid(record(a.active)&&Array.isArray(a.recent)&&a.recent.length<=RECENT_ACTION_LIMIT&&
      Number.isSafeInteger(a.completedCount)&&a.completedCount>=a.recent.length&&
      a.completedCount+Object.keys(a.active).length<=s.version&&
      a.recent.every(e=>e?.status==='COMPLETED'||e?.status==='FAILED')&&
      new Set(a.recent.map(e=>e.id)).size===a.recent.length&&
      a.recent.every(e=>!Object.hasOwn(a.active,e.id)),
      'Invalid action receipt index','INVALID_ACTION_STATE');
    if(a.schemaVersion===2)valid(record(a.usedIds)&&
      Object.entries(a.usedIds).every(([executionId,v])=>id(executionId)&&v===true)&&
      Object.keys(a.usedIds).length===a.completedCount+Object.keys(a.active).length&&
      a.recent.every(e=>Object.hasOwn(a.usedIds,e.id)),
      'Invalid V2 uniqueness index','INVALID_ACTION_STATE');
  }else valid(record(a.executions),'Invalid execution ledger','INVALID_ACTION_STATE');
  const owners=new Set<string>(),targets=new Set<string>();
  const entries=a.schemaVersion!==1?[...Object.entries(a.active),...a.recent.map(e=>[e.id,e] as [string,ActionExecutionV1])]:Object.entries(a.executions);
  for(const [executionId,e] of entries){
    const d=a.pack.actions.find(x=>x.id===e?.actionId);
    valid(record(e)&&keys(e,['id','actionId','actorId','contextId','targetId','startedAt','finishesAt','status','reason'])&&id(executionId)&&e.id===executionId&&d&&
      Object.hasOwn(s.people,e.actorId)&&Object.hasOwn(s.contexts,e.contextId)&&
      (d.requiresTarget?typeof e.targetId==='string'&&Object.hasOwn(a.resources,e.targetId):e.targetId===null)&&
      Number.isSafeInteger(e.startedAt)&&e.startedAt>=0&&e.startedAt<=s.simMinute&&e.finishesAt===e.startedAt+d.durationMinutes&&
      ['RUNNING','COMPLETED','FAILED'].includes(e.status)&&(e.status==='FAILED'?typeof e.reason==='string':e.reason===null),'Invalid execution','INVALID_ACTION_STATE');
    if(a.schemaVersion!==1)valid((a.schemaVersion===3||Object.hasOwn(a.usedIds,executionId))&&(e.status==='RUNNING')===Object.hasOwn(a.active,executionId),'Invalid execution partition','INVALID_ACTION_STATE');
    if(e.status==='RUNNING'){
      valid(!owners.has(e.actorId)&&(!e.targetId||!targets.has(e.targetId))&&s.scheduler.agents[e.actorId]?.activity==='ACTION'&&
        s.people[e.actorId].contextId===e.contextId&&s.queue.filter(t=>t.kind==='ACTION_FINISH'&&t.executionId===e.id&&t.at===e.finishesAt&&t.personId===e.actorId).length===1,
        'Invalid execution reservation','INVALID_ACTION_STATE');owners.add(e.actorId);if(e.targetId)targets.add(e.targetId);
    }else valid(e.finishesAt<=s.simMinute,'Premature terminal execution','INVALID_ACTION_STATE');
  }
}
