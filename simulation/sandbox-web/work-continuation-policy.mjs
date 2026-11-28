/**
 * Resume an already accepted, CANONICAL work order. The registered workshop
 * job in PropertyState is the sole durable commitment; this adapter has no
 * task queue, timers, inventory, permission grants or second owner.
 *
 * The same work-capability contract describes stations and recipes. A plan is
 * advisory until the existing WorldStore NPC port revalidates each action.
 */
import {projectWorkCapabilities,prepareWorkAction} from './work-capabilities.mjs';
import {createHash} from 'node:crypto';
import {previewApproach} from './route-preview.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';
import {primaryNeed} from './resident-task-arbiter.mjs';

const RETRYABLE=new Set([
 'ACTION_BUSY','LOCAL_BUSY','LOCAL_SPACE_INVALID','CONTEXT_BUSY','CONTACT_BUSY',
 'DOMAIN_ACTION_REJECTED','WORKSHOP_NOT_AT_STATION','WORKSHOP_MINUTE_UNAVAILABLE',
 'WORKSHOP_MATERIALS_MISSING','WORKSHOP_NOT_FINISHED','WORKSHOP_NOT_BUILT',
 'WORKSHOP_PRACTICE_UNAVAILABLE','WORKSHOP_JOB_NOT_FOUND','WORKSHOP_ACTOR_INVALID','WORKSHOP_RECIPE_UNAVAILABLE',
 'LOCAL_DESTINATION_UNREACHABLE'
]);

/** Returns honest next steps for existing orders, never starts new work. */
export function projectWorkContinuations(world,layout){
 const property=world.propertyState?.();
 const ledger=property?.workshop;
 const jobs=Object.values(ledger?.jobs??{}).sort((a,b)=>a.startedAt-b.startedAt||a.id.localeCompare(b.id));
 if(!jobs.length)return [];
 const frame=world.frame(),care=world.careState(),life=world.lifeState();
 const work=projectWorkCapabilities(world);
 return jobs.map(job=>{
  const order=work.orders.find(o=>o.source==='workshop'&&o.id===`workshop:${job.id}`);
  const station=work.sites.find(s=>s.id===`workshop:${job.structureId}`);
  const actor=frame.residents.find(r=>r.id===job.actorId);
  const recipe=work.recipes.find(r=>r.id===job.recipeId);
  if(!order||!station||!actor||!recipe)throw new Error('WORK_CONTINUATION_CANONICAL_REFERENCE_MISSING');
  const base={contractVersion:1,source:'workshop',jobId:job.id,personId:job.actorId,
   worldVersion:frame.worldVersion,simMinute:frame.simMinute,siteId:station.id,
   creditedMinutes:order.creditedMinutes,requiredMinutes:order.requiredMinutes};
  const response=(status,operation=null,action=null)=>({...base,status,operation,action});
  // Stock is an existing property balance, not a reservation invented here.
  // Do not send the worker back to a machine that cannot produce yet.
  const storageId=world.constructionState?.()?.structures?.[job.structureId]?.storage?.id;
  const supplied=Object.entries(recipe.inputs).every(([kind,count])=>
   Object.values(property.items).filter(item=>item.kind===kind&&item.quantity>0&&
    (job.structureId==='house-workbench'?item.location.kind==='CARRIED'&&item.location.id===job.actorId&&item.quantity===count:item.location.kind==='STORAGE'&&item.location.id===storageId)&&
    item.access==='COMMUNITY'&&item.owner.kind==='COMMUNITY')
    .reduce((sum,item)=>sum+item.quantity,0)>=count);
  if(!supplied)return job.purpose==='PRACTICE'?response('PRACTICE_MATERIALS_LOST','CANCEL'):response('WAITING_FOR_MATERIALS');
  if(!actor.localTile||actor.transit)return response('ACTOR_IN_TRANSIT');
  if(careBusy(care,actor.id))return job.purpose==='PRACTICE'?response('CARE_ACTIVE','CANCEL'):response('CARE_ACTIVE');
  const need=primaryNeed({hunger:life?.hunger?.[actor.id]??0,
   bladder:care?.needs?.[actor.id]?.bladder??0,hygiene:care?.needs?.[actor.id]?.hygiene??100});
  if(need)return job.purpose==='PRACTICE'?response(`URGENT_${need.kind}`,'CANCEL'):response(`URGENT_${need.kind}`);
  if(actor.localGoal)return response('ROUTE_ALREADY_ACTIVE');
  if(actor.activity!=='WAIT')return response('ACTOR_BUSY');
  const sameContext=actor.contextId===station.contextId;
  const atSite=sameContext&&actor.localTile.x===station.x&&actor.localTile.y===station.y;
  if(atSite){
   if(order.creditedMinutes===order.requiredMinutes)
    return response('READY_TO_COMPLETE','COMPLETE');
   if(job.lastWorkedAt===frame.simMinute||frame.simMinute<=job.startedAt)
    return response('WORK_MINUTE_NOT_DUE');
   return response('READY_TO_WORK','WORK_MINUTE');
  }
  const route=previewApproach({snapshot:frame,layout,personId:actor.id,
   target:{x:station.x,y:station.y},careClosed:careClosedFor(care,actor.id)});
  return route?.action?response('READY_TO_RETURN','ROUTE',route.action):
   job.purpose==='PRACTICE'?response('ROUTE_UNAVAILABLE','CANCEL'):response('ROUTE_UNAVAILABLE');
 });
}

/** Executes exactly one canonical action per assigned workshop per minute. */
export function dispatchWorkContinuations(world,layout){
 const plans=projectWorkContinuations(world,layout),results=[];
 for(const plan of plans){
  if(!plan.operation){results.push({...plan,executed:false});continue;}
  const {personId,jobId,siteId,operation}=plan;
  try{
   const action=operation==='ROUTE'?plan.action:
    prepareWorkAction(world,{source:'workshop',actorId:personId,operation,siteId,jobId}).action;
   const v=world.frame().worldVersion;
   // NPC requests accept at most 80 key characters. Hash canonical inputs so
   // arbitrary future job IDs cannot exceed the adapter's request contract.
   const key=`work-resume-${createHash('sha256').update(JSON.stringify([jobId,operation,v])).digest('hex').slice(0,32)}`;
   world.npc(personId).submit({expectedVersion:v,
    idempotencyKey:key,
    action:{...action,actorId:personId}});
   results.push({...plan,status:'SUBMITTED',executed:true});
  }catch(error){
   if(!RETRYABLE.has(error?.code))throw error;
   const job=world.propertyState?.()?.workshop?.jobs?.[jobId];
   if(job?.purpose==='PRACTICE'&&['WORKSHOP_PRACTICE_UNAVAILABLE','WORKSHOP_MATERIALS_MISSING'].includes(error.code)){
    const v=world.frame().worldVersion;
    const action=prepareWorkAction(world,{source:'workshop',actorId:personId,operation:'CANCEL',siteId,jobId}).action;
    const key=`work-resume-${createHash('sha256').update(JSON.stringify([jobId,'CANCEL',v])).digest('hex').slice(0,32)}`;
    world.npc(personId).submit({expectedVersion:v,idempotencyKey:key,action});
    results.push({...plan,operation:'CANCEL',status:'PRACTICE_INTERRUPTED',executed:true,reason:error.code});continue;
   }
   results.push({...plan,status:'REVALIDATION_REJECTED',executed:false,reason:error.code});
  }
 }
 return results;
}
