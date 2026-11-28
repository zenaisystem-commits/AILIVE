import {fetchGardenTool} from './maintenance-policy.mjs';
import {gardenJobs,gardenActorJob,unreservedProduce,GARDEN_EXPORT_MAX_UNITS_V1} from '../dist/core/domain-garden.js';
/** Self-directed vegetable tending. Every plot action needs verified physical
 * presence; growth uses simulation time, not a host timer or a scripted event.
 */
import {findFoodApproach} from './food-approach.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';
import {canStartElective,gardenOpportunity} from './resident-task-arbiter.mjs';
import {taskInterruption} from './task-interruption.mjs';
import {gardenLeaseExpired} from './task-liveness.mjs';
import {gardenRecoveryRequired} from './vital-reaction-policy.mjs';
const IGNORE=new Set(['GARDEN_ASSIGN_UNAVAILABLE','GARDEN_WORK_NOT_READY','GARDEN_JOB_UNAVAILABLE',
  'GARDEN_NOT_AT_PLOT','GARDEN_DELIVERY_NOT_AT_KITCHEN','GARDEN_SEED_SAVING_UNAVAILABLE',
  'LIFE_PERSON_UNAVAILABLE','LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','CARE_PERSON_UNAVAILABLE']);
const close=(a,b)=>a&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
function submit(world,id,action,kind){
 const v=world.frame().worldVersion;
 try{world.npc(id).submit({idempotencyKey:`garden-${kind}-${id}-${v}`,expectedVersion:v,
   action:{actorId:id,...action}});return true;}
 catch(e){if(IGNORE.has(e.code))return false;throw e;}
}
export function dispatchGarden(world,layout,options={}){
 const g=world.gardenState();
 if(!g?.advanced)return dispatchOneGarden(world,layout,options);
 for(const j of gardenJobs(g))if(j.actorId!==null)dispatchOneGarden(world,layout,{allowNewAssignments:false,activeActorId:j.actorId});
 if(options.allowNewAssignments!==false){
  if(Array.isArray(options.preferredActorIds)&&options.preferredActorIds.length>0){
   let first=undefined;
   for(const actorId of options.preferredActorIds){
    const res=dispatchOneGarden(world,layout,{...options,preferredActorId:actorId});
    if(res&&first===undefined)first=res;
    if(res&&Array.isArray(options.resultsOut))options.resultsOut.push(res);
   }
   return first;
  }
  return dispatchOneGarden(world,layout,options);
 }
}
function dispatchOneGarden(world,layout,{allowNewAssignments=true,preferredActorId=null,activeActorId=null}={}){
 const garden=world.gardenState(),life=world.lifeState();if(!garden||!life)return;
 const snap=world.frame(),care=world.careState(),water=world.waterState();
 const job=garden.advanced?(activeActorId?gardenActorJob(garden,activeActorId):null):garden.job;
 if(job&&job.actorId!==null){
  const actor=snap.residents.find(a=>a.id===job.actorId);
  // Advanced plots have a bounded lease even after partial work. Release is
  // canonical and preserves carried harvest (delivery is never expired here).
  // Check before need gates so a permanently interrupted job cannot pin seed.
  if(garden.advanced&&gardenLeaseExpired(job,snap.simMinute)){
   submit(world,job.actorId,{type:'GARDEN_RELEASE'},'stale-lease');return;
  }
  // Pause elective gardening without throwing away credited minutes. When
  // harvest is carried, a nearby willing person may take it; otherwise the
  // original owner keeps the conserved cargo through the meal / care break.
  const interruption=taskInterruption(world,job.actorId);
  if(interruption){
   if(interruption==='FOOD'&&job.phase==='DELIVER'){
    const partner=actor?.localTile?snap.residents.find(r=>r.id!==job.actorId&&
     canStartElective(world,r,{life,care,water})&&
     close(actor.localTile,r.localTile)&&actor.contextId===r.contextId):null;
    if(partner&&submit(world,job.actorId,{type:'GARDEN_HANDOVER',recipientId:partner.id},'handover-hunger'))return;
    const inventory=life.residents[job.actorId]?.inventory??{};
    const mealAvailable=(inventory.bread??0)+(inventory.apple??0)+life.fridge.stock.bread+
      life.fridge.stock.apple+(garden.stored??0)>0;
    // No meal exists until this harvest reaches the kitchen. Keep carrying
    // it rather than freezing the sole remaining food source in the field.
    if(mealAvailable)return; // Otherwise finish delivery with the original carrier.
   }else return;
  }
  // A planting promise survives normal care, rest and temporarily blocked
  // routes. Release only after a long absence of verified progress, otherwise
  // workers who reached minute 9/10 could silently lose their time investment.
  if(garden.advanced&&gardenRecoveryRequired(world,job.actorId,job.phase))return;
  const inactivity=snap.simMinute-(job.observedAt??job.assignedAt);
  if(inactivity>=720&&job.phase!=='DELIVER'&&job.workedMinutes===0){
   submit(world,job.actorId,{type:'GARDEN_RELEASE'},'timeout');return;
  }
  if(!actor?.localTile||actor.transit||actor.localGoal)return;
  // Urgent hygiene, water collection and confirmed work take precedence.
  if(careBusy(care,actor.id)||water?.task?.actorId===actor.id||
      world.livelihoodState()?.active?.actorId===actor.id||life.supply?.task?.actorId===actor.id)return;
  if(job.phase!=='DELIVER'&&job.observedAt===null&&fetchGardenTool(world,layout,actor,job.phase))return;
  const plot=garden.plots.find(p=>p.id===job.plotId);
  // Work is authorized only by proximity to the REAL plot/fridge, not
  // proximity to an alternative approach tile (which may be two tiles away).
  const station=job.phase==='DELIVER'?life.fridge:plot;
  const context=job.phase==='DELIVER'?life.fridge.contextId:'park';
  if(close(actor.localTile,station)&&actor.contextId===context){
   submit(world,actor.id,{type:'GARDEN_STEP'},`step-${job.phase}`);return;
  }
  const access={snapshot:snap,layout,personId:actor.id,careClosed:careClosedFor(care,actor.id)};
  const target=job.phase==='DELIVER'?
   findFoodApproach({...access,fridge:life.fridge})?.target:
   findWaterStationApproach({...access,station:plot})?.tile;
  if(!target){
   // A genuinely inaccessible elective job can be released after 180
   // minutes without progress. Carried harvest stays with its carrier.
   if(job.phase!=='DELIVER'&&inactivity>=180)submit(world,actor.id,{type:'GARDEN_RELEASE'},'route-inaccessible');
   return;
  }
  submit(world,actor.id,{type:'MOVE_LOCAL',x:target.x,y:target.y},'walk');
  return;
 }
 if(!allowNewAssignments)return;
 for(const actor of snap.residents){
  if((preferredActorId&&actor.id!==preferredActorId)||!canStartElective(world,actor,{life,care,water}))continue;
  const task=gardenOpportunity({snapshot:snap,layout,actor,garden,life,care});
  if(!task||garden.advanced&&gardenRecoveryRequired(world,actor.id,task.phase))continue;
  const {phase,target,plotId,steps}=task;
  if((phase==='DELIVER'||phase==='SAVE_SEED')&&steps>0){
   if(submit(world,actor.id,{type:'MOVE_LOCAL',x:target.x,y:target.y},'walk-to-'+phase.toLowerCase()))return;
  }else if(phase==='SAVE_SEED'){
   if(submit(world,actor.id,{type:'GARDEN_SAVE_SEED'},'seed-save'))return {personId:actor.id,stage:'SEED_SAVED'};
  }else if(submit(world,actor.id,{type:'GARDEN_ASSIGN',plotId},'assign')){
   return {personId:actor.id,stage:'ASSIGNED'};
  }
 }
}

/** Conservative opt-in pilot: residents already at the kitchen may decide
 * to sell shared surplus. No automatic rescue, no movement lease, no forced
 * mandate. This uses observed world projections, not yet individual beliefs. */
export function dispatchGardenExport(world,{excludeActorIds=[]}={}){
 const g=world.gardenState(),life=world.lifeState(),h=world.householdState(),f=world.founderAuthorityState?.();
 if(!f||!g?.produce||!life||!h||h.balanceCents>=50000||g.records.length>=512)return false;
 const snap=world.frame(),free=unreservedProduce(g),n=snap.residents.length;
 if(!free.produce||free.stored<3||g.seeds===0||snap.residents.some(r=>(life.hunger?.[r.id]??100)>=65))return false;
 const kitchenStock=(life.fridge.stock.bread??0)+(life.fridge.stock.apple??0);
 const surplus=Math.min(free.stored-2,kitchenStock+free.stored-2*n);
 const offer=Object.entries(free.produce).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 if(!offer||surplus<1||offer[1]<2)return false;
 const quantity=Math.min(GARDEN_EXPORT_MAX_UNITS_V1,offer[1]-1,surplus);
 const candidates=snap.residents.filter(r=>f.founderIds.includes(r.id)&&!excludeActorIds.includes(r.id)&&r.activity==='WAIT'&&r.contextId===life.fridge.contextId&&close(r.localTile,life.fridge)&&canStartElective(world,r)).map(r=>{
  const t=world.npc(r.id).personality()?.traits;return {id:r.id,score:t?t.initiative+t.persistence-t.quietPreference:-Infinity};
 }).filter(r=>r.score>=5).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
 const selected=candidates.find(r=>(f.mandates[r.id]?.EXTERNAL_WORK??-1)>snap.simMinute)??candidates[0];
 if(!selected)return false;
 const id=selected.id,action=(f.mandates[id]?.EXTERNAL_WORK??-1)>snap.simMinute?{type:'GARDEN_EXPORT',actorId:id,cropId:offer[0],quantity}:{type:'FOUNDER_MANDATE_SET',actorId:id,scope:'EXTERNAL_WORK',expiresAt:snap.simMinute+60};
 try{world.npc(id).submit({idempotencyKey:`garden-export-${id}-${snap.worldVersion}`,expectedVersion:snap.worldVersion,action});return true;}
 catch(e){if(IGNORE.has(e.code)||['GARDEN_EXPORT_UNAVAILABLE','FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED'].includes(e.code))return false;throw e;}
}
