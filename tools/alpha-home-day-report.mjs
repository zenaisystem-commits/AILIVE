#!/usr/bin/env node
/** Read-only summary of an Alpha Home maintenance free-run report. Not a replay verifier. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const int=n=>Number.isSafeInteger(n)&&n>=0;
const total=o=>{assert.ok(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length>0&&Object.values(o).every(int),'INVALID_STOCK');return Object.values(o).reduce((a,b)=>a+b,0);};
// A run of consecutive matching observations, not proof of continuous conditions.
// Missing samples split a run; a single observation has zero observed span.
function observedEpisodes(samples, predicate){
 const episodes=[];let active=null;
 for(const s of samples){
  if(!predicate(s)){active=null;continue;}
  if(!active||s.minute-active.lastMinute>15){active={firstMinute:s.minute,lastMinute:s.minute,observations:1,spanMinutes:0};episodes.push(active);}
  else{active.lastMinute=s.minute;active.observations++;active.spanMinutes=active.lastMinute-active.firstMinute;}
 }
 return {count:episodes.length,observations:episodes.reduce((n,e)=>n+e.observations,0),longest:episodes.reduce((a,b)=>!a||b.spanMinutes>a.spanMinutes?b:a,null),episodes};
}
export function summarizeAlphaHome(r){
 assert.equal(r.profile,'ALPHA_HOME_V1');assert.equal(r.seed,17);assert.ok(int(r.requestedMinutes)&&r.requestedMinutes>0&&int(r.elapsedMinutes)&&r.elapsedMinutes<=r.requestedMinutes);
 assert.ok(Array.isArray(r.samples)&&r.samples.length>0);const first=r.samples[0],last=r.samples.at(-1);assert.equal(first.minute,r.initialMinute);assert.equal(last.minute-first.minute,r.elapsedMinutes);
 const ids=first.actors.map(a=>a.id).sort();assert.equal(ids.length,6);assert.equal(new Set(ids).size,6);
 let previous=first.minute-1,previousEvents=-1,emptyFood=0,emptyWater=0,highHunger=0,minFood=Infinity,minWater=Infinity,maxHunger=0;
 const residents=Object.fromEntries(ids.map(id=>[id,{maxHunger:0,highHungerSamples:0,minEnergy:100}]));const samplesByElapsed=new Map();
 for(const s of r.samples){assert.ok(int(s.minute)&&s.minute>previous&&int(s.events)&&s.events>=previousEvents);previous=s.minute;previousEvents=s.events;samplesByElapsed.set(s.minute-first.minute,s);
 assert.deepEqual(s.actors.map(a=>a.id).sort(),ids);const food=total(s.food);assert.ok(int(s.water.tank)&&int(s.cashCents)&&int(s.earnedCents));minFood=Math.min(minFood,food);minWater=Math.min(minWater,s.water.tank);if(!food)emptyFood++;if(!s.water.tank)emptyWater++;
 let hungry=false;for(const a of s.actors){assert.ok(Number.isFinite(a.hunger)&&a.hunger>=0&&a.hunger<=100&&Number.isFinite(a.energy)&&a.energy>=0&&a.energy<=100);const d=residents[a.id];d.maxHunger=Math.max(d.maxHunger,a.hunger);d.minEnergy=Math.min(d.minEnergy,a.energy);maxHunger=Math.max(maxHunger,a.hunger);if(a.hunger>=90){d.highHungerSamples++;hungry=true;}}if(hungry)highHunger++;
 }
 assert.ok(Array.isArray(r.verifiedCheckpoints));let prevCheckpoint=-1;for(const c of r.verifiedCheckpoints){assert.ok(int(c.elapsedMinutes)&&c.elapsedMinutes>prevCheckpoint&&c.elapsedMinutes<=r.elapsedMinutes);prevCheckpoint=c.elapsedMinutes;const s=samplesByElapsed.get(c.elapsedMinutes);assert.ok(s);assert.match(c.proof.stateHash,/^[a-f0-9]{64}$/);assert.equal(c.proof.events,s.events);}
 const expectedCheckpoints=[];for(let i=240;i<r.elapsedMinutes;i+=240)expectedCheckpoints.push(i);expectedCheckpoints.push(r.elapsedMinutes);
 const actualCheckpoints=r.verifiedCheckpoints.map(c=>c.elapsedMinutes);
 const checkpointCoverage=r.fixtureFormat==='alpha-home-week-v1'?expectedCheckpoints.every(n=>actualCheckpoints.includes(n)):JSON.stringify(actualCheckpoints)===JSON.stringify(expectedCheckpoints);
 const complete=checkpointCoverage&&r.status==='PASS_INVARIANTS'&&r.elapsedMinutes===r.requestedMinutes&&r.verifiedCheckpoints.length>0&&r.verifiedCheckpoints.every(c=>c.coldReopen===true)&&prevCheckpoint===r.elapsedMinutes;
 const verifiedThroughMinutes=r.verifiedCheckpoints.filter(c=>c.coldReopen===true).at(-1)?.elapsedMinutes??0;
 const days=[];for(let from=0;from<r.elapsedMinutes;from+=1440){const to=Math.min(from+1440,r.elapsedMinutes),a=samplesByElapsed.get(from),b=samplesByElapsed.get(to);if(!a||!b)continue;const rows=r.samples.filter(s=>s.minute>=first.minute+from&&s.minute<=first.minute+to);days.push({day:from/1440+1,elapsedMinutes:to-from,fullDay:to-from===1440,withinVerifiedPrefix:to<=verifiedThroughMinutes,foodEnd:total(b.food),waterEnd:b.water.tank,cashEndCents:b.cashCents,earnedDeltaCents:b.earnedCents-a.earnedCents,minSampledFood:Math.min(...rows.map(s=>total(s.food))),minSampledWater:Math.min(...rows.map(s=>s.water.tank)),maxSampledHunger:Math.max(...rows.flatMap(s=>s.actors.map(x=>x.hunger)))});}
 // Distinguish household availability from supplies physically outside the house.
 const depotTotal=s=>total(s.foodSupply.remaining);
 const deliveredTotal=s=>total(s.foodSupply.delivered);
 const consumedTotal=s=>total(s.consumed);
 const logistics={depotStart:depotTotal(first),depotEnd:depotTotal(last),minSampledDepot:Math.min(...r.samples.map(depotTotal)),deliveredDelta:deliveredTotal(last)-deliveredTotal(first),consumedDelta:consumedTotal(last)-consumedTotal(first),emptyFridgeWithDepot:observedEpisodes(r.samples,s=>total(s.food)===0&&depotTotal(s)>0),emptyFoodWithMatchingDepot:Object.fromEntries(Object.keys(first.food).sort().map(k=>[k,observedEpisodes(r.samples,s=>s.food[k]===0&&s.foodSupply.remaining[k]>0)]))};
 assert.ok(logistics.deliveredDelta>=0&&logistics.consumedDelta>=0,'INVALID_CUMULATIVE_FOOD_COUNTER');
 for(const d of days){const from=(d.day-1)*1440,a=samplesByElapsed.get(from),b=samplesByElapsed.get(from+d.elapsedMinutes);d.depotEnd=depotTotal(b);d.deliveredDelta=deliveredTotal(b)-deliveredTotal(a);d.consumedDelta=consumedTotal(b)-consumedTotal(a);assert.ok(d.deliveredDelta>=0&&d.consumedDelta>=0,'INVALID_DAILY_FOOD_COUNTER');}
 const observedShortages={
  emptyFood:observedEpisodes(r.samples,s=>total(s.food)===0),
  emptyWaterTank:observedEpisodes(r.samples,s=>s.water.tank===0),
  emptyTankWithSourceWater:observedEpisodes(r.samples,s=>s.water.tank===0&&Number.isFinite(s.water.source)&&s.water.source>0),
  highHunger:observedEpisodes(r.samples,s=>s.actors.some(a=>a.hunger>=90)),
  byFood:Object.fromEntries(Object.keys(first.food).sort().map(k=>[k,observedEpisodes(r.samples,s=>s.food[k]===0)])),
 };
 return {profile:r.profile,seed:r.seed,verifiedThroughMinutes,days,observedShortages,logistics,technicalStatus:complete?'REPORTED_PASS':'NOT_FULLY_VERIFIED',requestedMinutes:r.requestedMinutes,elapsedMinutes:r.elapsedMinutes,events:last.events,coldReopens:r.verifiedCheckpoints.filter(c=>c.coldReopen===true).length,samples:r.samples.length,food:{start:total(first.food),end:total(last.food),minSampled:minFood,emptySamples:emptyFood},water:{start:first.water.tank,end:last.water.tank,minSampled:minWater,emptySamples:emptyWater},finance:{startCents:first.cashCents,endCents:last.cashCents,earnedDeltaCents:last.earnedCents-first.earnedCents},maxSampledHunger:maxHunger,highHungerSamples:highHunger,residents,scope:'Derived from recorded samples and reported cold-reopen proofs, not an independent replay. Sampled minima are not continuous minima. No welfare pass implied.'};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{assert.equal(process.argv.length,3,'Usage: node tools/alpha-home-day-report.mjs <report.json>');const summary=summarizeAlphaHome(JSON.parse(readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(summary,null,2));if(summary.technicalStatus!=='REPORTED_PASS')process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}}
