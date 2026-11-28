#!/usr/bin/env node
/** Streaming offline report; never opens or changes a world database. */
import {createReadStream,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
export async function summarizeObservation(directory,{maxFailureRefs=100000,maxDailyWindows=3660}={}){
 if(!Number.isSafeInteger(maxFailureRefs)||maxFailureRefs<1||!Number.isSafeInteger(maxDailyWindows)||maxDailyWindows<1)throw Error('INVALID_REPORT_LIMITS');
 let omittedFailureReferences=0,omittedDailySamples=0;
 const files=readdirSync(directory).filter(f=>/^part-\d{6}\.jsonl$/.test(f)).sort();
 if(!files.length)throw Error('OBSERVATION_NO_PARTS');
 let records=0,samples=0,first=null,last=null,start=null,end=null,invalid=0,sequenceGaps=0,expected=1,peakRss=0;
 const warnings={},mindResults={},residents={},recentFailures=new Map(),days=new Map();
 let previousSampleMinute=null,previousSampleVersion=null;
 const partGaps=files.filter((f,i)=>f!==`part-${String(i+1).padStart(6,'0')}.jsonl`).length;
 let lifecycleErrors=0;
 const apiUsage={attemptsWithResult:0,blockedNotices:0,measured:0,estimatedOrUnknown:0,inputTokens:0,outputTokens:0,thoughtTokens:0,microUSD:0,statuses:{}};
 const pantry={samples:0,emptySamples:0,minTotal:null,maxTotal:null,byFood:{}},water={samples:0,minCurrent:null,maxCurrent:null};
 for(const file of files){
  const lines=createInterface({input:createReadStream(join(directory,file)),crlfDelay:Infinity});
  for await(const line of lines){
   let r;try{r=JSON.parse(line);if(r.format!==1||!Number.isSafeInteger(r.sequence)||typeof r.kind!=='string')throw Error('INVALID_RECORD');}catch{invalid++;continue;}
   records++;if(r.sequence!==expected)sequenceGaps++;expected=r.sequence+1;
   if(end||(!start&&r.kind!=='SESSION_START'))lifecycleErrors++;
   if(r.kind==='SESSION_START'){if(start||records!==1)lifecycleErrors++;else start=r;}
   if(r.kind==='SESSION_END'){if(end)lifecycleErrors++;else end=r;}
   if(!['SESSION_START','SESSION_END','SAMPLE','WARNING','MIND'].includes(r.kind))lifecycleErrors++;
   if(r.kind==='MIND'){mindResults[r.source]=(mindResults[r.source]??0)+1;const u=r.usage;if(r.source==='api_usage'&&u){apiUsage.statuses[u.status]=(apiUsage.statuses[u.status]??0)+1;if(u.status==='blocked')apiUsage.blockedNotices++;else{apiUsage.attemptsWithResult++;if(u.measured)apiUsage.measured++;else apiUsage.estimatedOrUnknown++;for(const k of ['inputTokens','outputTokens','thoughtTokens','microUSD'])if(Number.isSafeInteger(u[k])&&u[k]>=0)apiUsage[k]+=u[k];}}}
   if(r.kind==='WARNING')warnings[r.code]=(warnings[r.code]??0)+1;
   if(r.kind!=='SAMPLE')continue;
   samples++;first??=r;last=r;peakRss=Math.max(peakRss,r.memory?.rss??0);
   // Real live runs can span days; keep sampled signals distinct from exact minute accounting.
  let day=null;
  if(Number.isSafeInteger(r.simMinute)&&r.simMinute>=0&&Number.isSafeInteger(r.worldVersion)&&r.worldVersion>=0&&Number.isSafeInteger(first.simMinute)&&r.simMinute>=first.simMinute&&(previousSampleMinute===null||r.simMinute>=previousSampleMinute)&&(previousSampleVersion===null||r.worldVersion>=previousSampleVersion)){
   const index=Math.floor((r.simMinute-first.simMinute)/1440)+1;
   if(days.has(index)||days.size<maxDailyWindows){
   day=days.get(index)??{day:index,fromMinute:first.simMinute+(index-1)*1440,toMinuteExclusive:first.simMinute+index*1440,firstSampleMinute:r.simMinute,lastSampleMinute:r.simMinute,samples:0,maxGapFromPreviousSample:null,pantry:{samples:0,emptySamples:0,minTotal:null},water:{samples:0,minCurrent:null},residents:{}};
   day.samples++;day.lastSampleMinute=r.simMinute;
   if(previousSampleMinute!==null)day.maxGapFromPreviousSample=Math.max(day.maxGapFromPreviousSample??0,r.simMinute-previousSampleMinute);
   days.set(index,day);
   }else omittedDailySamples++;
   previousSampleMinute=r.simMinute;previousSampleVersion=r.worldVersion;
  }else invalid++;
  const stock=r.resources?.fridge;
   if(stock&&typeof stock==='object'&&!Array.isArray(stock)){
    const values=Object.entries(stock);if(values.length&&values.every(([,n])=>Number.isFinite(n)&&n>=0)){
     const total=values.reduce((sum,[,n])=>sum+n,0);pantry.samples++;if(total===0)pantry.emptySamples++;
     if(day){day.pantry.samples++;if(total===0)day.pantry.emptySamples++;day.pantry.minTotal=Math.min(day.pantry.minTotal??total,total);}
     pantry.minTotal=Math.min(pantry.minTotal??total,total);pantry.maxTotal=Math.max(pantry.maxTotal??total,total);
     for(const [food,n] of values){const o=pantry.byFood[food]??={samples:0,zeroSamples:0,min:null,max:null};o.samples++;if(n===0)o.zeroSamples++;o.min=Math.min(o.min??n,n);o.max=Math.max(o.max??n,n);}
    }
   }
   const currentWater=r.resources?.water?.current;if(Number.isFinite(currentWater)&&currentWater>=0){water.samples++;water.minCurrent=Math.min(water.minCurrent??currentWater,currentWater);water.maxCurrent=Math.max(water.maxCurrent??currentWater,currentWater);if(day){day.water.samples++;day.water.minCurrent=Math.min(day.water.minCurrent??currentWater,currentWater);}}
   for(const [id,a] of Object.entries(r.actors??{})){
    const o=residents[id]??={samples:0,minEnergy:100,maxHunger:null,restSamples:0,taskSamples:0};
    o.samples++;o.minEnergy=Math.min(o.minEnergy,a.energy??100);if(a.hunger!==null&&a.hunger!==undefined)o.maxHunger=Math.max(o.maxHunger??0,a.hunger);
    if(a.rest)o.restSamples++;if(a.task)o.taskSamples++;
    if(day){const d=day.residents[id]??={samples:0,energySamples:0,minSampledEnergy:null,hungerSamples:0,maxSampledHunger:null,highHungerSamples:0,restSamples:0,taskSamples:0};d.samples++;
     if(Number.isFinite(a.energy)){d.energySamples++;d.minSampledEnergy=Math.min(d.minSampledEnergy??a.energy,a.energy);}
     if(Number.isFinite(a.hunger)){d.hungerSamples++;d.maxSampledHunger=Math.max(d.maxSampledHunger??a.hunger,a.hunger);if(a.hunger>=85)d.highHungerSamples++;}
     if(a.rest)d.restSamples++;if(a.task)d.taskSamples++;
    }
   }
   for(const e of r.intents?.recent??[])if(e.traceId&&['FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(e.stage)){if(recentFailures.has(e.traceId)||recentFailures.size<maxFailureRefs)recentFailures.set(e.traceId,{personId:e.personId,kind:e.kind,food:e.food??null,reason:e.reason,stage:e.stage,at:e.updatedAt});else omittedFailureReferences++;}
  }
 }
 const failureReasons={},pantryFailuresByFood={};for(const e of recentFailures.values()){const k=e.reason??'UNKNOWN';failureReasons[k]=(failureReasons[k]??0)+1;if(k==='PANTRY_EMPTY'){const food=e.food??'UNKNOWN';pantryFailuresByFood[food]=(pantryFailuresByFood[food]??0)+1;}}
 if(end&&last&&(end.simMinute!==last.simMinute||end.worldVersion!==last.worldVersion))lifecycleErrors++;
 return {status:!invalid&&!sequenceGaps&&!partGaps&&!lifecycleErrors&&start&&end&&last&&end.reason==='operator_stop'?'CLOSED':'PARTIAL_OR_ERROR',scope:'sampled observations only; not a canonical replay or exhaustive failure count',mindMode:start?.mindMode??'rules',mindResults,apiUsage,parts:files.length,records,samples,invalid,sequenceGaps,partGaps,lifecycleErrors,startMinute:first?.simMinute??null,endMinute:last?.simMinute??null,startVersion:first?.worldVersion??null,endVersion:last?.worldVersion??null,stopReason:end?.reason??null,peakSampledRssBytes:peakRss,intentCountersAtStart:first?.intents?.counts??null,intentCountersAtEnd:last?.intents?.counts??null,warnings,residents,resources:{pantry,water},observedFailureReasons:failureReasons,observedPantryFailuresByFood:pantryFailuresByFood,dailyScope:"1440-minute windows from first sample, only windows with samples; no exact duration or coverage guarantee. Gaps may cross day boundaries.",aggregationLimits:{maxFailureRefs,maxDailyWindows,omittedFailureReferences,omittedDailySamples,truncated:omittedFailureReferences>0||omittedDailySamples>0},dailySamples:[...days.values()]};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{if(process.argv.length!==3)throw Error('Aufruf: node tools/alpha-observation-report.mjs <run-Ordner>');const result=await summarizeObservation(process.argv[2]);console.log(JSON.stringify(result,null,2));if(result.status!=='CLOSED')process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}}
