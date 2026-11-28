#!/usr/bin/env node
/** Offline day-by-day analysis of a completed, strictly verified free-practice report. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const STEP=1440;
const uniqueSorted=values=>[...new Set(values)].sort();
const sum=values=>values.reduce((a,b)=>a+b,0);
const pct=(n,d)=>d?Math.round(n/d*10000)/100:null;
export function assessLife(report){
 const {initial,final,timeBudget:b,samples,outcomes,proof}=report;
 assert.equal(report.status,'OBSERVED','REPORT_NOT_VERIFIED');assert.equal(report.restarted,true,'RESTART_REQUIRED');
 assert.match(proof?.stateHash??'',/^[a-f0-9]{64}$/);assert.equal(proof.version,final.version);assert.ok(Number.isSafeInteger(proof.events)&&proof.events>0);
 assert.equal(b.schemaVersion,1);assert.equal(b.method,'START_BOUNDARY_WITH_DISPLACEMENT');
 const start=initial.minute,end=final.minute,ids=Object.keys(b.actors).sort();
 assert.ok(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&end>start&&ids.length>0);
 assert.equal(end-start,report.minutes);assert.equal(b.startMinute,start);assert.equal(b.endMinute,end);assert.equal(b.minutes,end-start);
 assert.deepEqual(Object.keys(initial.actors).sort(),ids);assert.deepEqual(Object.keys(final.actors).sort(),ids);
 const categories=uniqueSorted(Object.values(b.actors).flatMap(a=>Object.keys(a.counts)));
 for(const id of ids){const a=b.actors[id],counts=Object.fromEntries(categories.map(k=>[k,0]));let cursor=start;
  for(const s of a.segments){assert.equal(s.startMinute,cursor,'NONCONTIGUOUS_BUDGET');assert.ok(Number.isSafeInteger(s.endMinute)&&s.endMinute>cursor&&s.endMinute<=end&&Object.hasOwn(counts,s.category));counts[s.category]+=s.endMinute-cursor;cursor=s.endMinute;}
  assert.equal(cursor,end);assert.deepEqual(Object.keys(a.counts).sort(),categories);assert.deepEqual(counts,a.counts);
 }
 assert.ok(Array.isArray(samples)&&samples.length>=2);assert.equal(samples[0].minute,start);assert.equal(samples.at(-1).minute,end);
 let prev=start-1;for(const s of samples){assert.ok(Number.isSafeInteger(s.minute)&&s.minute>prev&&s.minute<=end);prev=s.minute;assert.deepEqual(Object.keys(s.actors).sort(),ids);
  assert.ok(s.pantry&&typeof s.pantry==='object'&&!Array.isArray(s.pantry)&&Object.keys(s.pantry).length>0&&Object.values(s.pantry).every(n=>Number.isSafeInteger(n)&&n>=0));
  for(const a of Object.values(s.actors))assert.ok(Number.isFinite(a.hunger)&&a.hunger>=0&&a.hunger<=100);
 }
 const days=[];
 for(let from=start;from<end;from+=STEP){const to=Math.min(from+STEP,end),duration=to-from,actors={},counts=Object.fromEntries(categories.map(k=>[k,0]));
  // Sample boundaries are not a duration estimate. A shared boundary sample belongs to the next day, except for the final endpoint.
  const slice=samples.filter(s=>s.minute>=from&&(s.minute<to||to===end&&s.minute===to));
  for(const id of ids){const a=b.actors[id],c=Object.fromEntries(categories.map(k=>[k,0]));
   for(const s of a.segments){const n=Math.max(0,Math.min(to,s.endMinute)-Math.max(from,s.startMinute));c[s.category]+=n;counts[s.category]+=n;}
   assert.equal(sum(Object.values(c)),duration);
   const hunger=slice.map(s=>s.actors[id].hunger);actors[id]={counts:c,travelPct:pct(c.TRAVEL??0,duration),unknownWaitPct:pct(c.WAIT_UNKNOWN??0,duration),hungerSamples:hunger.length,maxSampledHunger:hunger.length?Math.max(...hunger):null,hungerSamples85Plus:hunger.filter(n=>n>=85).length};
  }
  const stocks=slice.map(s=>({minute:s.minute,total:sum(Object.values(s.pantry))}));
  const terminal=(outcomes??[]).filter(o=>o.minute>from&&o.minute<=to),terminalStages={};for(const o of terminal)terminalStages[o.stage]=(terminalStages[o.stage]??0)+1;
  const leisure=(report.leisureEvidence??[]).filter(e=>Number.isSafeInteger(e.endedAt)&&e.endedAt>from&&e.endedAt<=to);
  const personMinutes=duration*ids.length;assert.equal(sum(Object.values(counts)),personMinutes);
  days.push({day:days.length+1,from,to,duration,complete:duration===STEP,personMinutes,counts,travelPct:pct(counts.TRAVEL??0,personMinutes),unknownWaitPct:pct(counts.WAIT_UNKNOWN??0,personMinutes),pantrySamples:stocks.length,emptyPantrySampleMinutes:stocks.filter(s=>s.total===0).map(s=>s.minute),minSampledPantry:stocks.length?Math.min(...stocks.map(s=>s.total)):null,terminalStages,confirmedRest:leisure.filter(e=>e.kind==='REST'&&e.stage==='CONFIRMED').length,confirmedSocial:leisure.filter(e=>e.kind==='SOCIAL'&&e.stage==='CONFIRMED').length,actors});
 }
 return {schemaVersion:1,seed:report.seed,mode:report.mode,stateHash:proof.stateHash,events:proof.events,minutes:report.minutes,dayDefinition:'1440-minute windows from simulation start; activity intervals [from,to), terminal outcomes (from,to], samples [from,to) except final endpoint',scope:'Derived from a previously verified report, not a fresh replay. Hunger and inventory are sampled, not durations or exact minima. Terminal outcomes are observed projections, not exhaustive journal counts. Travel is not necessarily waste; WAIT_UNKNOWN is not leisure.',days};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{assert.equal(process.argv.length,3,'Aufruf: node tools/alpha-life-assessment.mjs <verifizierter Freilaufbericht.json>');console.log(JSON.stringify(assessLife(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
