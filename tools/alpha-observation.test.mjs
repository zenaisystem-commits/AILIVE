import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readdirSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createObservation} from './alpha-observation.mjs';
import {summarizeObservation} from './alpha-observation-report.mjs';
function fixture(){const root=mkdtempSync(join(tmpdir(),'alw-observation-'));mkdirSync(join(root,'simulation'));writeFileSync(join(root,'simulation','runtime-build-fingerprint.json'),'{}');return root;}
test('rotating evidence, sampled rest and hunger warnings, report and incomplete tail',async()=>{
 const root=fixture();try{
  let minute=0,wall=0;const actor={energy:15,hunger:90,rest:'DAY_RECOVERY',needsUpdatedAt:0,task:null};
  const app={clockStatus:()=>({running:true,secondsPerMinute:1,error:null}),world:{frame:()=>({simMinute:minute,worldVersion:minute+1}),activityAuditState:()=>({minute,version:minute+1,actors:{nora:actor}}),lifeState:()=>({hunger:{nora:90},fridge:{stock:{bread:0,apple:2}}}),waterState:()=>({balance:{current:20}}),cognitionState:()=>({intentLedger:{pending:{},recent:[{traceId:"test-pantry",personId:"nora",kind:"PANTRY",food:"bread",reason:"PANTRY_EMPTY",stage:"INVALIDATED",updatedAt:1}],counters:{registered:4,confirmed:3,failed:1}}})}};
  const observer=createObservation({root,maxBytes:1024,now:()=>wall});
  for(let i=0;i<=6;i++){minute=i*5;wall=i*5000;observer.sample(app);}
  observer.close();const report=await summarizeObservation(observer.directory);assert.equal(report.status,'CLOSED');assert.equal(report.samples,7);assert.ok(report.parts>1);assert.equal(report.warnings.LOW_ENERGY,1);assert.equal(report.warnings.HIGH_HUNGER,1);assert.equal(report.warnings.SAMPLED_REST_WITHOUT_ENERGY_GAIN,1);assert.equal(report.startMinute,0);assert.equal(report.endMinute,30);assert.equal(report.intentCountersAtEnd.confirmed,3);assert.equal(report.resources.pantry.emptySamples,0);assert.equal(report.resources.pantry.byFood.bread.zeroSamples,7);assert.equal(report.resources.pantry.minTotal,2);assert.equal(report.resources.water.minCurrent,20);assert.deepEqual(report.observedPantryFailuresByFood,{bread:1});
  const last=readdirSync(observer.directory).sort().at(-1);appendFileSync(join(observer.directory,last),'{broken');assert.equal((await summarizeObservation(observer.directory)).status,'PARTIAL_OR_ERROR');
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('inconsistent state or recording failure is not accepted',()=>{
 const root=fixture();try{const observer=createObservation({root});assert.throws(()=>observer.sample({world:{frame:()=>({simMinute:0,worldVersion:1}),activityAuditState:()=>({minute:0,version:2}),lifeState:()=>null,waterState:()=>null,cognitionState:()=>null},clockStatus:()=>({})}),/INCONSISTENT_FRAME/);observer.close('recording_error');assert.throws(()=>observer.write('SAMPLE'),/OBSERVATION_CLOSED/);}finally{rmSync(root,{recursive:true,force:true});}
});
test('offline pause keeps a live heartbeat without storing the same observation on every poll',async t=>{
 const root=fixture();
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 let minute=480,version=22,secondsPerMinute=1,wall=0;
 const app={
  clockStatus:()=>({running:false,offlineClockControl:true,secondsPerMinute,error:null}),
  world:{
   frame:()=>({simMinute:minute,worldVersion:version}),
   activityAuditState:()=>({minute,version,actors:{}}),
   lifeState:()=>null,waterState:()=>null,cognitionState:()=>null,
  },
 };
 const observer=createObservation({root,now:()=>wall});
 for(let i=0;i<5;i++){
  assert.deepEqual(observer.sample(app),{clockRunning:false,clockError:null,minute,version});
  wall+=5000;
 }
 secondsPerMinute=0.5;
 observer.sample(app);
 minute++;
 version+=6;
 observer.sample(app);
 observer.close();
 const report=await summarizeObservation(observer.directory);
 assert.equal(report.status,'CLOSED');
 assert.equal(report.samples,3);
 assert.equal(report.endMinute,481);
 assert.equal(report.endVersion,28);
 assert.equal(report.warnings.NO_PROGRESS_OBSERVED,undefined);
});
test('live daily summaries retain sparse sampling and do not invent missing days',async()=>{
 const root=fixture();try{const observer=createObservation({root});
  const sample=(minute,energy,hunger,bread)=>observer.sample({clockStatus:()=>({running:true}),world:{frame:()=>({simMinute:minute,worldVersion:minute}),activityAuditState:()=>({minute,version:minute,actors:{nora:{energy}}}),lifeState:()=>({hunger:{nora:hunger},fridge:{stock:{bread}}}),waterState:()=>({balance:{current:10}}),cognitionState:()=>null}});
  sample(480,70,40,1);sample(1919,60,90,0);sample(1920,50,85,0);sample(4800,90,20,2);observer.close();
  const r=await summarizeObservation(observer.directory);assert.equal(r.status,'CLOSED');assert.deepEqual(r.dailySamples.map(x=>x.day),[1,2,4]);assert.equal(r.dailySamples[0].pantry.emptySamples,1);assert.equal(r.dailySamples[1].residents.nora.minSampledEnergy,50);assert.equal(r.dailySamples[1].residents.nora.highHungerSamples,1);assert.equal(r.dailySamples[2].maxGapFromPreviousSample,2880);assert.equal(r.dailySamples[2].pantry.minTotal,2);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('report rejects malformed lifecycle, missing part, regressions and mismatched close',async()=>{
 const root=fixture();try{
  const dir=join(root,'evidence');mkdirSync(dir);
  const start={kind:'SESSION_START'},sample={kind:'SAMPLE',simMinute:10,worldVersion:20},end={kind:'SESSION_END',reason:'operator_stop',simMinute:10,worldVersion:20};
  const write=(rows,part='000001')=>writeFileSync(join(dir,`part-${part}.jsonl`),rows.map((r,i)=>JSON.stringify({format:1,sequence:i+1,...r})).join('\n')+'\n');
  write([start,sample,end]);assert.equal((await summarizeObservation(dir)).status,'CLOSED');
  for(const rows of [[sample,start,end],[start,start,sample,end],[start,sample,end,{kind:'WARNING',code:'LATE'}],[start,sample,{...end,worldVersion:21}],[start,sample,{...sample,worldVersion:19},{...end,worldVersion:19}],[start,sample,{kind:'UNKNOWN'},end],[start,sample,end,end]]){
   write(rows);assert.equal((await summarizeObservation(dir)).status,'PARTIAL_OR_ERROR');
  }
  write([start,sample,end]);write([], '000003');const r=await summarizeObservation(dir);assert.equal(r.status,'PARTIAL_OR_ERROR');assert.equal(r.partGaps,1);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('offline export preserves logs, keeps sessions separate and flags incomplete ones',async()=>{
 const root=fixture();try{
  const {exportReports}=await import('./alpha-report-export.mjs');
  await assert.rejects(exportReports(root),/NO_OBSERVATION_RUNS/);
  const a=createObservation({root});a.sample({clockStatus:()=>({}),world:{frame:()=>({simMinute:1,worldVersion:2}),activityAuditState:()=>({minute:1,version:2,actors:{}}),lifeState:()=>null,waterState:()=>null,cognitionState:()=>null}});a.close();
  const b=createObservation({root});b.close('recording_error');
  const result=await exportReports(root);assert.equal(result.status,'PARTIAL_OR_ERROR');assert.equal(result.runs.length,2);assert.equal(result.runs.find(r=>r.status==='CLOSED').samples,1);assert.equal(readdirSync(result.directory).length,3);
  const again=await exportReports(root);assert.notEqual(again.directory,result.directory);assert.equal(readdirSync(a.directory).length,1);assert.equal(readdirSync(b.directory).length,1);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('long-run report limits are explicit and retain final state',async()=>{
 const root=fixture();try{const dir=join(root,'evidence');mkdirSync(dir);const sample=(m,id)=>({kind:'SAMPLE',simMinute:m,worldVersion:m,intents:{recent:[{traceId:id,stage:'FAILED',reason:'TEST'}]}});const rows=[{kind:'SESSION_START'},sample(1,'a'),sample(1441,'b'),sample(2881,'c'),{kind:'SESSION_END',reason:'operator_stop',simMinute:2881,worldVersion:2881}];writeFileSync(join(dir,'part-000001.jsonl'),rows.map((r,i)=>JSON.stringify({format:1,sequence:i+1,...r})).join('\n')+'\n');const r=await summarizeObservation(dir,{maxFailureRefs:1,maxDailyWindows:1});assert.equal(r.status,'CLOSED');assert.equal(r.endMinute,2881);assert.equal(r.aggregationLimits.truncated,true);assert.equal(r.aggregationLimits.omittedFailureReferences,2);assert.equal(r.aggregationLimits.omittedDailySamples,2);assert.equal(r.observedFailureReasons.TEST,1);assert.equal(r.dailySamples.length,1);
 }finally{rmSync(root,{recursive:true,force:true});}
});
