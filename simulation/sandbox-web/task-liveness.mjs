/** Read-only diagnostics over canonical job state. No second task ledger. */
import {gardenJobs} from '../dist/core/domain-garden.js';
import {gardenRecoveryRequired} from './vital-reaction-policy.mjs';
import {taskInterruption} from './task-interruption.mjs';
export const GARDEN_MAX_UNOBSERVED_MINUTES=720;
export function gardenLeaseExpired(job,minute){
 return job.phase!=='DELIVER'&&minute-(job.observedAt??job.assignedAt)>=GARDEN_MAX_UNOBSERVED_MINUTES;
}
export function projectGardenLiveness(world,frame=world.frame()){
 const garden=world.gardenState(),life=world.lifeState(),water=world.waterState(),work=world.livelihoodState();
 const audit=world.activityAuditState().actors;
 return gardenJobs(garden).map(job=>{
  const actor=frame.residents.find(r=>r.id===job.actorId),a=audit[job.actorId];
  const station=job.phase==='DELIVER'?life.fridge:garden.plots.find(p=>p.id===job.plotId);
  const context=job.phase==='DELIVER'?life.fridge.contextId:'park';
  const distance=actor?.localTile&&station?Math.max(Math.abs(actor.localTile.x-station.x),Math.abs(actor.localTile.y-station.y)):null;
  const interruption=job.actorId?taskInterruption(world,job.actorId):null;
  const blocks=[];
  if(!actor)blocks.push('NO_ACTOR');
  if(interruption)blocks.push(interruption);
  if(actor?.transit)blocks.push('IN_TRANSIT');
  if(actor?.localGoal)blocks.push('ACTIVE_ROUTE');
  if(a?.rest)blocks.push('RECOVERY');
  if(garden.advanced&&job.actorId&&gardenRecoveryRequired(world,job.actorId,job.phase,a))blocks.push('REST_REQUIRED');
  if(job.actorId&&water?.task?.actorId===job.actorId)blocks.push('WATER_TASK');
  if(job.actorId&&life?.supply?.task?.actorId===job.actorId)blocks.push('FOOD_SUPPLY_TASK');
  if(job.actorId&&work?.active?.actorId===job.actorId)blocks.push('PAID_WORK');
  if(actor&&(distance===null||distance>1||actor.contextId!==context))blocks.push('NOT_AT_STATION');
  return {plotId:job.plotId,actorId:job.actorId,phase:job.phase,ageMinutes:frame.simMinute-job.assignedAt,
   unobservedMinutes:frame.simMinute-(job.observedAt??job.assignedAt),workedMinutes:job.workedMinutes,leaseExpired:gardenLeaseExpired(job,frame.simMinute),
   distance,context:actor?.contextId??null,activity:a?.activity??null,rest:a?.rest??null,blocks};
 });
}

/** Transport observation only; no second clock, cargo ledger or retry policy. */
export function projectSupplyLiveness(world){
 const life=world.lifeState(),task=life?.supply?.task;
 if(!task)return null;
 const now=life.simMinute;
 return {actorId:task.actorId,phase:task.phase,food:task.food,quantity:task.quantity,
  ageMinutes:now-task.startedAt,
  sinceMilestoneMinutes:now-(task.pickedAt??task.startedAt)};
}
