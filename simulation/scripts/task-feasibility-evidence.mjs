/** Optional research observer. Uses canonical receipts; no task selection. */
import {projectTaskReserveScenarios} from '../sandbox-web/biological-reserves.mjs';
import {previewDailyTaskPlanning} from '../sandbox-web/daily-task-planning.mjs';
import {forecastTaskWindow} from '../sandbox-web/task-feasibility.mjs';
import {supplyStationApproach} from '../sandbox-web/food-supply-policy.mjs';
import {careBusy} from '../sandbox-web/care-view.mjs';
export function readCollectionForecast(world,{includeTiming=false}={}){
 const f=world.frame(),l=world.lifeState(),t=l?.supply?.task,c=world.localSpaceState()?.config;
 if(t?.phase!=='COLLECT'||t.marketId||!c||c.schemaVersion<4)return null;
 const care=world.careState(),audit=world.activityAuditState().actors,actor=f.residents.find(r=>r.id===t.actorId);
 const layout={width:c.width,height:c.height,obstacles:c.blocked,doors:c.doors,regions:c.zones,privateRooms:(c.privateRooms??[]).map(r=>({...r,residentId:r.personId,access:'RESIDENT_ONLY'}))};
 const route=(snapshot,personId,station)=>supplyStationApproach({snapshot,layout,personId,station,care,preferShortcuts:true});
 const project=a=>{
  const collect=route(f,a.id,l.supply.depot),next=collect?{...f,residents:f.residents.map(r=>r.id===a.id?{...r,localTile:collect.tile,localGoal:null,contextId:l.supply.depot.contextId}:r)}:null;
  const drop=next&&route(next,a.id,l.fridge),n=care?.needs?.[a.id],v=audit[a.id],own=l.residents[a.id]?.inventory;
  const mealAvailable=(own?.bread??0)+(own?.apple??0)+l.fridge.stock.bread+l.fridge.stock.apple+(world.gardenState()?.stored??0)>0;
  const reserves=projectTaskReserveScenarios({energy:v?.energy,stress:v?.stress,collection:collect?collect.steps+1:null,delivery:drop?drop.steps+1:null});
  const input={hunger:l.hunger[a.id],bladder:n?.bladder,hygiene:n?.hygiene,energy:v?.energy,stress:v?.stress,recoveryRequired:v?.recoveryRequired,careActive:careBusy(care,a.id),mealAvailable,collection:collect?collect.steps+1:null,delivery:drop?drop.steps+1:null,leaseRemaining:a.id===t.actorId?Math.max(0,120-(f.simMinute-t.startedAt)):120};
  return {actorId:a.id,reserves,task:v?.task??null,activeGoal:!!a.localGoal,forecast:forecastTaskWindow(input),...(includeTiming?{dailyPlanning:previewDailyTaskPlanning(input)}:{})};
 };
 const p=world.propertyState(),history=l.supply.history??[];
 return {minute:f.simMinute,actorId:t.actorId,food:t.food,startedAt:t.startedAt,assignedReceipt:history.findLast(r=>r.kind==='ASSIGNED'&&r.actorId===t.actorId&&r.food===t.food&&r.minute===t.startedAt)?.id??null,
  selected:actor?project(actor):null,alternatives:f.residents.filter(a=>a.id!==t.actorId&&a.localTile&&!a.transit&&!a.localGoal&&!audit[a.id]?.task&&!careBusy(care,a.id)).map(project),
  basketHeld:Object.values(p?.items??{}).some(i=>i.kind==='basket'&&i.location?.kind==='CARRIED'&&i.location.id===t.actorId),recentRelease:history.findLast(r=>r.kind==='RELEASED'&&r.food===t.food)??null,method:'direct depot/fridge scenario at first observation; excludes acquisition/return costs; alternatives are physical comparisons, not eligible volunteers'};
}
export function createCollectionForecastEvidence({includeTiming=false}={}){
 const rows=[];let lastKey=null;
 return {observe(world){
  const l=world.lifeState(),t=l?.supply?.task,history=l?.supply?.history??[];
  for(const row of rows.filter(r=>!r.outcome&&r.assignedReceipt)){
   const matches=history.filter(r=>r.actorId===row.actorId&&r.food===row.food&&r.minute>=row.startedAt&&['ASSIGNED','PICKED_UP','RELEASED'].includes(r.kind));
   const start=matches.findIndex(r=>r.id===row.assignedReceipt);
   if(start>=0){const result=matches[start+1];if(result&&result.kind!=='ASSIGNED')row.outcome={kind:result.kind,minute:result.minute,receipt:result.id,elapsed:result.minute-row.startedAt};}
  }
  const key=t?.phase==='COLLECT'&&!t.marketId?JSON.stringify([t.actorId,t.food,t.startedAt]):null;
  if(key&&key!==lastKey){const row=readCollectionForecast(world,{includeTiming});if(row)rows.push({...row,outcome:null});}
  lastKey=key;
 },report:()=>structuredClone({schemaVersion:1,observations:rows})};
}
