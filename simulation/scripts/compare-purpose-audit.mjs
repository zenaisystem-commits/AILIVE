#!/usr/bin/env node
/** Paired observation report, not a behavioral success gate. No world access. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function summarizePurpose(report){
 assert.equal(report.status,'OBSERVED');assert.equal(report.restarted,true);
 assert.equal(report.studyFailuresDropped,0);
 assert.equal(report.final.minute-report.initial.minute,report.minutes);
 const totals={};const budget=report.timeBudget;
 assert.equal(budget.minutes,report.minutes);
 assert.deepEqual(Object.keys(budget.actors).sort(),Object.keys(report.initial.actors).sort());
 for(const a of Object.values(budget.actors)){
  assert.equal(Object.values(a.counts).reduce((x,y)=>x+y,0),report.minutes);
  for(const [k,v] of Object.entries(a.counts))totals[k]=(totals[k]??0)+v;
 }
 const study=report.outcomes.filter(o=>o.kind==='STUDY');
 const practice=report.final.receipts.filter(r=>r.purpose==='PRACTICE').map(r=>{
  const memories=report.memories[r.actorId]??[];
  const observation=memories.find(m=>m.sourceEventId===r.studyEventId&&m.topic==='alltag:interesse:werkbank'&&m.at<=r.startedAt);
  const discoveries=memories.filter(m=>m.topic.startsWith('alltag:erkundung:')&&m.entities?.includes('landmark:house-workbench')&&observation&&m.at<=observation.at).sort((a,b)=>b.at-a.at);
  return {actorId:r.actorId,jobId:r.id,recipeId:r.recipeId,structureId:r.structureId,startedAt:r.startedAt,completedAt:r.minute,workedMinutes:r.workedMinutes,studyEventId:r.studyEventId,observation:observation??null,priorDiscovery:discoveries[0]??null};
 });
 const repeatedRestRoutes=report.movementAudit.routes.reduce((acc,r)=>{
  if(r.source!=='AUTONOMY_REST')return acc;
  const previous=acc.last.get(r.personId);if(previous!==undefined&&r.minute-previous<=60)acc.count++;
  acc.last.set(r.personId,r.minute);return acc;
 },{last:new Map(),count:0}).count;
 return {mode:report.mode,seed:report.seed,totals,studyConfirmed:study.filter(o=>o.stage==='CONFIRMED').length,studyFailed:study.filter(o=>o.stage!=='CONFIRMED').length,practice,propertyRequests:report.movementAudit.counts.PROPERTY_ERRAND?.requests??0,perceptionRequests:report.movementAudit.schemaVersion>=2?(report.movementAudit.counts.PERCEPTION_APPROACH?.requests??0):null,repeatedRestRoutes,auditVersion:report.movementAudit.schemaVersion,stateHash:report.proof.stateHash,abortLinks:report.movementAudit.abortLinks};
}
export function comparePurposeAudit(before,after){
 assert.equal(before.seed,after.seed);assert.equal(before.minutes,after.minutes);
 assert.equal(before.mode,'open-coordinated');assert.equal(after.mode,'open-purpose');
 assert.deepEqual(before.initial,after.initial);
 const {purposeDrivenProperty:old,...baseConfig}=before.configuration;
 const {purposeDrivenProperty:next,...pilotConfig}=after.configuration;
 assert.ok(old===undefined||old===false);assert.equal(next,true);assert.deepEqual(baseConfig,pilotConfig);
 const base=summarizePurpose(before),pilot=summarizePurpose(after);
 return {status:'COMPARED',seed:after.seed,minutes:after.minutes,base,pilot,travelDelta:pilot.totals.TRAVEL-base.totals.TRAVEL,limitations:'Recall is bounded; missing exported discovery is not proof of no discovery. Audit schema differences limit step attribution comparisons. Repeated rest routes are candidates for review, not proven waste. No causality for individual behavior beyond verified world rules and matched pilot conditions.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [before,after]=process.argv.slice(2);if(!before||!after)throw Error('Usage: compare-purpose-audit.mjs BEFORE.json AFTER.json');console.log(JSON.stringify(comparePurposeAudit(JSON.parse(readFileSync(before)),JSON.parse(readFileSync(after))),null,2));}
