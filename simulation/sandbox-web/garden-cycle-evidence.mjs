import {gardenPlotJob} from '../dist/core/domain-garden.js';
/**
 * Read-only reconstruction of a REAL garden cycle from canonical garden
 * records. This never advances simulation time, grants work, or inserts events.
 * Full proof requires PLANTED -> TENDED -> PICKED -> STORED for the SAME plot.
 * People may hand work to each other. Plant age uses simulated minutes.
 * Archived records cannot be promoted into a fabricated full-cycle proof.
 */
import {GARDEN_GROWTH_MINUTES,GARDEN_TEND_DELAY_MINUTES,GARDEN_YIELD,GARDEN_CROPS,gardenCrop,gardenCropId} from '../dist/core/domain-garden.js';

const MILESTONES=new Set(['PLANTED','TENDED','PICKED','STORED']);
const isMinute=n=>Number.isSafeInteger(n)&&n>=0;
const error=(code)=>{throw new TypeError(code);};

export function projectGardenCycleEvidence(garden,simMinute){
 if(!garden||!Array.isArray(garden.records)||!Array.isArray(garden.plots)||!isMinute(simMinute))
  error('INVALID_GARDEN_EVIDENCE_CONTEXT');
 const plots=new Map();
 for(const p of garden.plots){
  if(typeof p?.id!=='string'||plots.has(p.id))error('INVALID_GARDEN_EVIDENCE_PLOT');
  plots.set(p.id,[]);
 }
 const archivedCount=garden.archived?.count??0;
 if(!isMinute(archivedCount))error('INVALID_GARDEN_EVIDENCE_ARCHIVE');
 // Each crop has a unique (plot, planting minute) identity. No resident is
 // made its permanent owner: work and delivery are physically collaborative.
 let lastMinute=garden.archived?.lastMinute??0;
 const recordIds=new Set();
 for(const record of garden.records){
  if(typeof record?.id!=='string'||!record.id||recordIds.has(record.id))
   error('INVALID_GARDEN_EVIDENCE_RECEIPT');
  recordIds.add(record.id);
  if(!isMinute(record.minute)||record.minute<lastMinute||
      record.minute>simMinute)error('INVALID_GARDEN_EVIDENCE_TIME');
  lastMinute=record.minute;
  if(!MILESTONES.has(record.type))continue;
  const cycles=plots.get(record.plotId);
  if(!cycles)error('INVALID_GARDEN_EVIDENCE_PLOT_REFERENCE');
  if(record.type==='PLANTED'){
   // The domain blocks starting another crop before the previous harvest
   // was actually delivered. A bare PICKED receipt does not free the slot.
   if(cycles.some(c=>c.storedAt===null))
    error('OVERLAPPING_GARDEN_CYCLES');
   cycles.push({id:`${record.plotId}:${record.minute}`,plotId:record.plotId,
    plantedAt:record.minute,tendedAt:null,pickedAt:null,storedAt:null,
    yieldUnits:0,...(record.cropId?{cropId:record.cropId}:{}),actors:{planted:record.actorId,tended:null,picked:null,stored:null},
    receiptIds:{planted:record.id,tended:null,picked:null,stored:null}});
   continue;
  }
  const current=[...cycles].reverse().find(c=>c.storedAt===null);
  // When old records were archived, the earlier milestone is unknowable.
  // Do not attach a new receipt to a guessed historic planting.
  if(!current){
   if(archivedCount>0)continue;
   error('ORPHAN_GARDEN_MILESTONE');
  }
  const crop=current.cropId?GARDEN_CROPS[current.cropId]:null;
  if((current.cropId&&!crop)||record.cropId!==current.cropId)error('INVALID_GARDEN_CROP');
  if(record.type==='TENDED'){
   if(current.tendedAt!==null||current.pickedAt!==null||
      record.minute<current.plantedAt+(crop?.tendDelay??GARDEN_TEND_DELAY_MINUTES))
    error('INVALID_GARDEN_TENDING_SEQUENCE');
   current.tendedAt=record.minute;current.actors.tended=record.actorId;
   current.receiptIds.tended=record.id;
  }else if(record.type==='PICKED'){
   if(current.tendedAt===null||current.pickedAt!==null||
     record.minute<current.plantedAt+(crop?.growth??GARDEN_GROWTH_MINUTES)||record.quantity!==(crop?.yield??GARDEN_YIELD))
     error('INVALID_GARDEN_HARVEST_SEQUENCE');
   current.pickedAt=record.minute;current.yieldUnits=record.quantity;
   current.actors.picked=record.actorId;current.receiptIds.picked=record.id;
  }else{
   if(current.pickedAt===null||current.storedAt!==null||
     record.minute<current.pickedAt||record.quantity!==current.yieldUnits)
     error('INVALID_GARDEN_STORAGE_SEQUENCE');
   current.storedAt=record.minute;current.actors.stored=record.actorId;
   current.receiptIds.stored=record.id;
  }
 }
 const cycles=[...plots.values()].flat();
 const completed=cycles.filter(c=>c.storedAt!==null);
 const active=cycles.filter(c=>c.storedAt===null);
 const live= garden.plots.map(plot=>{
  const job=gardenPlotJob(garden,plot.id)??null;
  const state=job?.phase==='DELIVER'?'DELIVERING':
   job?.phase==='HARVEST'?'HARVESTING':
   job?.phase==='TEND'?'TENDING':
   job?.phase==='PLANT'?'PLANTING':
   plot.plantedAt===null?'UNPLANTED':
   plot.tendedAt===null?(simMinute>=plot.plantedAt+gardenCrop(plot).tendDelay?'TEND_READY':'WAITING_TO_TEND'):
   simMinute>=plot.plantedAt+gardenCrop(plot).growth?'HARVEST_READY':'GROWING';
  return {plotId:plot.id,...(gardenCropId(plot)?{cropId:gardenCropId(plot),name:gardenCrop(plot).name}:{}),state,plantedAt:plot.plantedAt,tendedAt:plot.tendedAt,
   harvestReadyAt:plot.plantedAt===null?null:plot.plantedAt+gardenCrop(plot).growth,
   assignedTo:job?.actorId??null};
 });
 return {schemaVersion:1,simMinute,historyComplete:archivedCount===0,
  archivedRecords:archivedCount,completedCycles:completed.length,
  // This list includes *verified stage order* from the unarchived read model,
  // not a claim that a completed crop is still in the fridge (it may be eaten).
  cycles,activeCycles:active.length,live,
  canonicalTotals:{seeds:garden.seeds,harvested:garden.harvested,
   storedNow:garden.stored,consumed:garden.consumed}};
}
