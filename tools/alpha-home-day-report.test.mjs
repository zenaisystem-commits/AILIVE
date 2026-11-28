import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {summarizeAlphaHome} from './alpha-home-day-report.mjs';
const fixture=()=>JSON.parse(readFileSync(new URL('../docs/DEV70d18_ALPHA_HOME_8H.json',import.meta.url),'utf8'));
test('summarizes real Alpha Home fixture without claiming welfare',()=>{const s=summarizeAlphaHome(fixture());assert.equal(s.technicalStatus,'REPORTED_PASS');assert.equal(s.elapsedMinutes,480);assert.equal(s.events,3387);assert.equal(s.coldReopens,2);assert.equal(s.finance.earnedDeltaCents,2400);assert.equal(s.water.end,54);assert.equal(s.food.end,6);});
test('missing final cold reopen never passes',()=>{const r=fixture();delete r.verifiedCheckpoints.at(-1).coldReopen;assert.equal(summarizeAlphaHome(r).technicalStatus,'NOT_FULLY_VERIFIED');});
test('partial and failed status never pass',()=>{const r=fixture();r.status='FAIL';assert.equal(summarizeAlphaHome(r).technicalStatus,'NOT_FULLY_VERIFIED');r.status='PARTIAL';assert.equal(summarizeAlphaHome(r).technicalStatus,'NOT_FULLY_VERIFIED');});
test('rejects inconsistent time, event count and other profile',()=>{let r=fixture();r.samples[1].minute=r.samples[0].minute;assert.throws(()=>summarizeAlphaHome(r));r=fixture();r.verifiedCheckpoints[0].proof.events++;assert.throws(()=>summarizeAlphaHome(r));r=fixture();r.profile='P07';assert.throws(()=>summarizeAlphaHome(r));});

test('missing intermediate checkpoint never passes',()=>{const r=fixture();r.verifiedCheckpoints.shift();assert.equal(summarizeAlphaHome(r).technicalStatus,'NOT_FULLY_VERIFIED');});

test('daily summary distinguishes completed days, partial day and reported verified prefix',()=>{const r=JSON.parse(readFileSync(new URL('../docs/DEV70d19_ALPHA_HOME_24H.json',import.meta.url),'utf8'));const full=summarizeAlphaHome(r);assert.equal(full.days.length,1);assert.equal(full.days[0].fullDay,true);assert.equal(full.days[0].earnedDeltaCents,16800);assert.equal(full.verifiedThroughMinutes,1440);const partial=fixture();partial.requestedMinutes=10080;partial.status='PARTIAL_TIME_BUDGET';const s=summarizeAlphaHome(partial);assert.equal(s.days[0].fullDay,false);assert.equal(s.days[0].withinVerifiedPrefix,true);assert.equal(s.technicalStatus,'NOT_FULLY_VERIFIED');});


test('distinguishes isolated observations from consecutive shortage episodes',()=>{
 const r=fixture();for(const s of r.samples){s.food={bread:1,apple:1};s.water.tank=1;s.water.source=5;for(const a of s.actors)a.hunger=50;}
 for(const i of [1,2,4]){r.samples[i].food.bread=0;r.samples[i].food.apple=0;}
 r.samples[1].water.tank=0;r.samples[2].water.tank=0;r.samples[2].water.source=0;
 r.samples[4].actors[0].hunger=90;
 const e=summarizeAlphaHome(r).observedShortages;
 assert.equal(e.emptyFood.count,2);assert.equal(e.emptyFood.observations,3);assert.equal(e.emptyFood.longest.spanMinutes,15);
 assert.equal(e.emptyWaterTank.longest.spanMinutes,15);assert.equal(e.emptyTankWithSourceWater.observations,1);assert.equal(e.highHunger.longest.spanMinutes,0);
 assert.equal(e.byFood.bread.count,2);
});
test('a missing sample breaks shortage episode and no shortage has null longest',()=>{
 const r=fixture();for(const s of r.samples)s.food={bread:1,apple:1};
 r.samples[1].food.bread=0;r.samples[3].food.bread=0;r.samples.splice(2,1);
 const e=summarizeAlphaHome(r).observedShortages;assert.equal(e.byFood.bread.count,2);assert.equal(e.byFood.bread.longest.spanMinutes,0);assert.equal(e.emptyFood.longest,null);
});

test('separates depot stock, household delivery and consumption using actual counters',()=>{
 const r=JSON.parse(readFileSync(new URL('../docs/DEV70d19_ALPHA_HOME_24H.json',import.meta.url),'utf8'));
 const s=summarizeAlphaHome(r),l=s.logistics;
 assert.equal(l.depotStart,96);assert.equal(l.depotEnd,84);assert.equal(l.deliveredDelta,12);assert.equal(l.consumedDelta,15);
 assert.equal(l.emptyFridgeWithDepot.count,0);assert.equal(l.emptyFoodWithMatchingDepot.bread.count,s.observedShortages.byFood.bread.count);
 assert.equal(s.days[0].depotEnd,84);assert.equal(s.days[0].deliveredDelta,12);assert.equal(s.days[0].consumedDelta,15);
});
test('does not classify empty household and empty depot as transport backlog',()=>{
 const r=fixture();for(const s of r.samples){s.food={bread:1,apple:1};s.foodSupply.remaining={bread:0,apple:0};}
 r.samples[1].food={bread:0,apple:0};r.samples[2].food={bread:0,apple:0};r.samples[2].foodSupply.remaining.apple=4;
 const l=summarizeAlphaHome(r).logistics;assert.equal(l.emptyFridgeWithDepot.observations,1);assert.equal(l.emptyFoodWithMatchingDepot.bread.observations,0);assert.equal(l.emptyFoodWithMatchingDepot.apple.observations,1);
});
