#!/usr/bin/env node
/** Post-run observations only. Integrity is not a welfare or solvency verdict. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const total=o=>Object.values(o??{}).reduce((a,b)=>a+b,0);
export function summarizeFounderRun(run){
 const samples=run.samples??[], first=samples[0], last=samples.at(-1);
 if(!first||!last)return {seed:run.seed,result:run.result,requestedMinutes:run.minutes,observedMinutes:0,error:run.error??null};
 const maxHunger=s=>Math.max(...Object.values(s.hunger));
 const meanHunger=s=>total(s.hunger)/Object.keys(s.hunger).length;
 const delta=(key,sub)=>last[key][sub]-first[key][sub];
 const stock=s=>total(s.foodStock);
 const counts={};
 for(const s of samples) for(const [id,h] of Object.entries(s.hunger)) if(h>=90)counts[id]=(counts[id]??0)+1;
 const stalled=new Map();
 for(const s of samples){const a=s.work.active;if(!a)continue;const prev=stalled.get(a.id);if(!prev||prev.creditedMinutes!==a.creditedMinutes)stalled.set(a.id,{creditedMinutes:a.creditedMinutes,observedAt:s.elapsed,longest:prev?.longest??0});else prev.longest=Math.max(prev.longest,s.elapsed-prev.observedAt);}
 const dayWindows=[];
 for(let i=0;i<samples.length-1;){const a=samples[i];let j=i+1;while(j<samples.length-1&&samples[j].elapsed<a.elapsed+1440)j++;const b=samples[j];dayWindows.push({from:a.elapsed,to:b.elapsed,fullDay:b.elapsed-a.elapsed===1440,workCompleted:b.work.completed-a.work.completed,workIncomeCents:b.money.workIncomeCents-a.money.workIncomeCents,exportIncomeCents:b.money.exportIncomeCents-a.money.exportIncomeCents,harvested:b.garden.harvested-a.garden.harvested,endingFridge:stock(b),endingDepot:b.foodDepot??null,endingOffers:b.work.available,recurring:b.work.recurring??null});i=j;}
 const plotSamples=samples.filter(s=>Array.isArray(s.garden.plots));
 const plotEvidence=plotSamples.length?{observedSamples:plotSamples.length,everPlanted:[...new Set(plotSamples.flatMap(s=>s.garden.plots.filter(p=>p.plantedAt!==null).map(p=>p.id)))].sort(),everTended:[...new Set(plotSamples.flatMap(s=>s.garden.plots.filter(p=>p.tendedAt!==null).map(p=>p.id)))].sort(),ripeSamples:plotSamples.filter(s=>s.garden.plots.some(p=>p.tendedAt!==null&&p.readyAt!==null&&s.simMinute>=p.readyAt)).length,endingPlots:plotSamples.at(-1).garden.plots,endingJobs:plotSamples.at(-1).garden.jobs,endingSeeds:plotSamples.at(-1).garden.seeds}:null;
 // Compare only measured state. A stock is not a cumulative delivery count.
 const gardenCycle=plotSamples.length?{
  harvestedUnits:last.garden.harvested-first.garden.harvested,
  consumedUnits:Number.isFinite(last.garden.consumed)&&Number.isFinite(first.garden.consumed)?last.garden.consumed-first.garden.consumed:null,
  exportedUnits:last.garden.exported-first.garden.exported,
  endingStoredUnits:last.garden.stored??null,
  endingCarriedUnits:Array.isArray(last.garden.jobs)?last.garden.jobs.filter(j=>j.phase==='DELIVER').reduce((n,j)=>n+(j.carried??0),0):null,
  openingSeeds:first.garden.seeds??null,endingSeeds:last.garden.seeds??null,
  plotCycles:plotSamples.at(-1).garden.plots.map(p=>{
   const history=plotSamples.flatMap(s=>s.garden.plots.filter(q=>q.id===p.id));
   const plantingTimes=[...new Set(history.map(q=>q.plantedAt).filter(Number.isSafeInteger))].sort((a,b)=>a-b);
   return {id:p.id,observedPlantingTimes:plantingTimes,harvestCount:p.harvested??null,
    observedReplanting:plantingTimes.length>1,endingRipe:p.readyAt!=null&&p.tendedAt!=null&&last.simMinute>=p.readyAt};
  })
 }:null;
 const cottageObserved=samples.filter(s=>Object.hasOwn(s,'cottage'));
 const occupied=cottageObserved.filter(s=>s.cottage?.residentId);
 const newcomer=cottageObserved.length?{observedSamples:cottageObserved.length,occupiedSamples:occupied.length,
  residentIds:[...new Set(occupied.map(s=>s.cottage.residentId))].sort(),
  observedRequestIds:[...new Set(occupied.map(s=>s.cottage.request?.id).filter(Boolean))].sort(),
  emptyStockSamples:occupied.filter(s=>total(s.cottage.stock)===0).length,
  endingCottage:cottageObserved.at(-1).cottage??null}:null;
 return {seed:run.seed,profile:run.profile,result:run.result,requestedMinutes:run.minutes,observedMinutes:last.elapsed,complete:run.result==='PASS_INTEGRITY'&&last.elapsed===run.minutes,verifiedReopens:run.reopens?.length??0,error:run.error??null,
  household:{openingCents:first.money.balanceCents,endingCents:last.money.balanceCents,changeCents:delta('money','balanceCents'),endingReservedCents:last.money.reservedCents,endingProjectReservedCents:last.money.projectReservedCents,workIncomeCents:delta('money','workIncomeCents'),exportIncomeCents:delta('money','exportIncomeCents')},
  food:{openingFridge:stock(first),endingFridge:stock(last),fridgeEmptySamples:samples.filter(s=>stock(s)===0).length,consumed:total(last.foodConsumed)-total(first.foodConsumed),harvested:delta('garden','harvested'),exported:delta('garden','exported')},
  hunger:{openingMean:meanHunger(first),endingMean:meanHunger(last),peakObserved:Math.max(...samples.map(maxHunger)),samplesAtLeast90ByResident:counts},
  water:{endingWell:last.water.well,endingTank:last.water.tank,deposited:delta('water','deposited'),recharged:delta('water','recharged'),catchment:last.water.catchment},
  work:{completed:delta('work','completed'),endingAvailable:last.work.available,endingActive:last.work.active,longestObservedUnchangedCreditMinutes:Math.max(0,...[...stalled.values()].map(a=>a.longest))},construction:last.construction,sampleCount:samples.length,dayWindows,plotEvidence,gardenCycle,newcomer};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const runs=process.argv.slice(2).flatMap(f=>{const data=JSON.parse(readFileSync(f,'utf8'));return data.runs??[data];});console.log(JSON.stringify(runs.map(summarizeFounderRun),null,2));}
