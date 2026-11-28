#!/usr/bin/env node
/** Offline comparison of two reports, never opens a world. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function compareActivityAudit(before,after){
 assert.equal(before.seed,after.seed);assert.equal(before.minutes,after.minutes);assert.equal(before.mode,after.mode);
 assert.deepEqual(before.configuration,after.configuration);
 assert.equal(after.restarted,true);assert.deepEqual(after.proof,before.proof);assert.deepEqual(after.outcomes,before.outcomes);
 const budget=after.timeBudget;assert.equal(budget.minutes,after.minutes);assert.equal(budget.startMinute,after.initial.minute);assert.equal(budget.endMinute,after.final.minute);
 assert.deepEqual(Object.keys(budget.actors).sort(),Object.keys(after.initial.actors).sort());
 const totals={};for(const a of Object.values(budget.actors)){
  assert.equal(Object.values(a.counts).reduce((x,y)=>x+y,0),budget.minutes);
  let next=budget.startMinute;const reconstructed=Object.fromEntries(Object.keys(a.counts).map(k=>[k,0]));
  for(const segment of a.segments){assert.equal(segment.startMinute,next);assert.ok(segment.endMinute>next);assert.ok(Object.hasOwn(reconstructed,segment.category));reconstructed[segment.category]+=segment.endMinute-next;next=segment.endMinute;}
  assert.equal(next,budget.endMinute);assert.deepEqual(reconstructed,a.counts);
  for(const [k,v] of Object.entries(a.counts))totals[k]=(totals[k]??0)+v;
 }
 assert.equal(after.studyFailuresDropped,0);
 const failed=after.outcomes.filter(o=>o.kind==='STUDY'&&o.stage!=='CONFIRMED');
 for(const e of failed)assert.ok(after.studyFailures.some(x=>x.personId===e.personId&&x.stage===e.stage&&x.reason===e.reason&&x.minute===e.minute&&x.objectId===e.objectId),`missing STUDY audit: ${JSON.stringify(e)}`);
 return {status:'PASS',seed:after.seed,minutes:after.minutes,residents:Object.keys(budget.actors).length,stateHash:after.proof.stateHash,totals,studyTerminalFailures:failed.length,studyDiagnostics:after.studyFailures.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [before,after]=process.argv.slice(2);if(!before||!after)throw Error('Usage: compare-activity-audit.mjs BEFORE.json AFTER.json');console.log(JSON.stringify(compareActivityAudit(JSON.parse(readFileSync(before)),JSON.parse(readFileSync(after))),null,2));}
