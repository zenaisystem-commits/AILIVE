import {gardenActorJob} from '../dist/core/domain-garden.js';
/** P1d: only interrupt a confirmed *task route*, not arbitrary exploration,
 * an already-started care trip or a resident's food detour. No shadow task
 * state is kept here: the WorldStore owns movement, cargo and work minutes.
 */
import {taskInterruption} from './task-interruption.mjs';
import {paidWorkInterruption} from './livelihood-policy.mjs';
import {workDeskForLayout} from './livelihood-workstation.mjs';
import {buildingMarketSite,buildingWorkstations,buildingProductionStations} from '../dist/core/construction-catalog.js';
import {deliveryMarketSite} from './food-supply-policy.mjs';
import {chooseFoodApproach} from './food-approach.mjs';
import {previewRoute,previewApproach} from './route-preview.mjs';
import {careBusy,careClosedFor} from './care-view.mjs';

const close=(a,b)=>!!a&&!!b&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
const same=(a,b)=>!!b&&a.x===b.x&&a.y===b.y;
const inContext=(layout,goal,contextId)=>layout.regions?.some(r=>r.contextId===contextId&&
 goal.x>=r.x&&goal.x<r.x+r.w&&goal.y>=r.y&&goal.y<r.y+r.h);
// Only a site or the currently reproducible door approach belongs to the
// construction assignment. A retained assignment alone proves no route intent.
function constructionApproach(world,layout,snapshot,actor){
 const project=world.constructionState?.()?.project;
 const target=project?.site?.workTile;
 if(project?.workerId!==actor.id||!['ASSIGNED','PAUSED'].includes(project.status)||!target)return false;
 if(same(actor.localGoal,target))return true;
 const approach=previewApproach({snapshot,layout,personId:actor.id,target,careClosed:careClosedFor(world.careState(),actor.id)});
 return approach?.action?.type==='MOVE_LOCAL'&&same(actor.localGoal,approach.action);
}
function atTaskGoal(world,layout,actor,constructionRoute,{adaptiveSupply=false}={}){
 const goal=actor.localGoal;
 const workshopJob=world.workshopWorkerOnDuty?.(actor.id)?
  Object.values(world.propertyState?.()?.workshop?.jobs??{}).find(j=>j.actorId===actor.id):null;
 if(workshopJob?.structureId==='house-workbench'&&same(goal,world.frame().housePracticeStation))return true;
 if(workshopJob&&buildingProductionStations(Object.values(world.constructionState?.()?.structures??{}))
   .some(site=>site.structureId===workshopJob.structureId&&same(goal,site)))return true;
 if(constructionRoute)return true;
 if(world.marketWorkerOnDuty?.(actor.id)&&layout.structures?.some(s=>same(goal,buildingMarketSite(s)?.seller)))return true;
 const work=world.livelihoodState()?.active;
 if(work?.actorId===actor.id){
  const desk=workDeskForLayout(layout);
  return inContext(layout,goal,'work')&&goal.x>=desk.x-1&&goal.x<=desk.x+desk.w&&
   goal.y>=desk.y-1&&goal.y<=desk.y+desk.h||
   buildingWorkstations(layout.structures??[]).some(station=>goal.x===station.x&&goal.y===station.y);
 }
 const garden=world.gardenState(),job=gardenActorJob(garden,actor.id);
 if(job?.actorId===actor.id){
  const station=job.phase==='DELIVER'?world.lifeState()?.fridge:garden.plots.find(p=>p.id===job.plotId);
  const context=job.phase==='DELIVER'?world.lifeState()?.fridge?.contextId:'park';
  return !!context&&inContext(layout,goal,context)&&close(goal,station);
 }
 const life=world.lifeState(),supply=life?.supply;
 if(supply?.task?.actorId===actor.id){
  if(supply.task.phase==='DELIVER'&&same(goal,deliveryMarketSite(world,supply.task.marketId)?.delivery))return true;
  const station=supply.task.phase==='COLLECT'?supply.depot:life.fridge;
  if(!station||!inContext(layout,goal,station.contextId))return false;
  return supply.task.phase==='COLLECT'&&!adaptiveSupply?
   goal.x===station.x&&goal.y===station.y:close(goal,station);
 }
 // A delivered catchment is a physical task too. Don't mistake a
 // supply carrier or another committed actor for its installation worker.
 const water=world.waterState(),catchment=water?.catchment;
 if(catchment?.deliveredAt!=null&&catchment.installedAt===null&&water.task?.actorId!==actor.id&&
    !job&&life?.supply?.task?.actorId!==actor.id&&!workshopJob&&work?.actorId!==actor.id&&
    !world.constructionWorkerOnDuty?.(actor.id)&&!world.marketWorkerOnDuty?.(actor.id)&&
    close(goal,water.config.well))return true;
 return false;
}
function canGetMeal(world,layout,snapshot,actor){
 const life=world.lifeState(),inventory=life?.residents?.[actor.id]?.inventory;
 if(!life||!inventory)return false;
 if((inventory.bread??0)+(inventory.apple??0)>0)return true;
 const cottage=world.cottageState?.();
 const own=cottage?.residentId===actor.id;
 const fridge=own?cottage.fridge:life.fridge;
 if(fridge.stock.bread+fridge.stock.apple+(own?0:(world.gardenState()?.stored??0))<=0)return false;
 // Read-only preview with the old goal cleared. Merely knowing that food
 // exists isn't enough if the kitchen cannot actually be reached.
 const freelyStanding={...snapshot,residents:snapshot.residents.map(p=>p.id===actor.id?{...p,localGoal:null}:p)};
 return !!chooseFoodApproach({snapshot:freelyStanding,layout,personId:actor.id,fridge,
  careClosed:careClosedFor(world.careState(),actor.id)});
}
function canGetCare(world,layout,snapshot,actor){
 const care=world.careState(),need=care?.needs?.[actor.id];
 if(!need)return false;
 const cottage=world.cottageState?.(),own=cottage?.residentId===actor.id;
 const kind=need.bladder>=73?'TOILET':need.hygiene<=43?'SHOWER':null;
 if(!kind||(own?cottage.water:care.waterRemaining)<(kind==='TOILET'?1:5))return false;
 return care.careRooms.some(room=>{
  if(own?room.id!==cottage.careRoomId:room.id===cottage?.careRoomId)return false;
  if(care.rooms[room.id]?.session||care.rooms[room.id]?.reservation||!room.fixtures[kind])return false;
  const route=previewRoute({snapshot,layout,personId:actor.id,target:room.fixtures[kind],
   careClosed:careClosedFor(care,actor.id)});
  return route.status==='REACHABLE'||route.status==='AT_TARGET';
 });
}
export function chooseTravelInterruption(world,layout,snapshot,actor,options={}){
 if(!actor?.localTile||!actor.localGoal||actor.transit||careBusy(world.careState(),actor.id))return null;
 const buying=layout.structures?.some(s=>same(actor.localGoal,buildingMarketSite(s)?.counter));
 if(buying)return taskInterruption(world,actor.id)==='CARE'&&canGetCare(world,layout,snapshot,actor)?'CARE':null;
 const constructionRoute=constructionApproach(world,layout,snapshot,actor);
 if(!atTaskGoal(world,layout,actor,constructionRoute,options))return null;
 if((constructionRoute||world.marketWorkerOnDuty?.(actor.id))&&
    world.constructionWorkerBlock(actor.id)==='REST')return 'REST';
 const work=world.livelihoodState()?.active?.actorId===actor.id;
 const reason=work?paidWorkInterruption(world,layout,actor):taskInterruption(world,actor.id);
 if(reason==='FOOD'&&canGetMeal(world,layout,snapshot,actor))return 'FOOD';
 if(reason==='CARE'&&canGetCare(world,layout,snapshot,actor))return 'CARE';
 return null;
}
