#!/usr/bin/env node
/** Microbenchmark only. Both roots must contain trusted, built project sources.
 * Usage: node simulation/scripts/benchmark-local-validation.mjs /path/to/reference/project
 * Alternating batches on the same immutable-in-use fixture, no state writes. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {validateLocalSpace as after} from '../dist/core/domain-local-space.js';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
if(process.argv.length!==3)throw Error('Specify the built reference project directory');
const {validateLocalSpace:before}=await import(pathToFileURL(resolve(process.argv[2],'simulation/dist/core/domain-local-space.js')).href);
const s=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',3));
s.scheduler.enabled=true;
s.queue=Object.keys(s.people).flatMap((personId,i)=>{
 const p=s.localSpace.positions[personId];p.goal={...p.tile,blockedSteps:0};
 return [{kind:'LOCAL_SENSE',personId,id:i*2,at:600,priority:3},{kind:'LOCAL_STEP',personId,id:i*2+1,at:600,priority:1}];
});
const baseline=structuredClone(s);
const variants={before,after},batchCalls=500;
for(let i=0;i<500;i++){before(s,true);after(s,true);}
const rounds=[];
for(let i=0;i<7;i++){
 const row={};
 for(const label of i%2===0?['before','after']:['after','before']){
  const start=performance.now();for(let n=0;n<batchCalls;n++)variants[label](s,true);
  row[label]=1000*(performance.now()-start)/batchCalls;
 }
 rounds.push(row);
}
assert.deepEqual(s,baseline);
const median=label=>rounds.map(r=>r[label]).sort((a,b)=>a-b)[3];
console.log(JSON.stringify({node:process.version,unit:'microseconds per validation',fixture:{people:Object.keys(s.people).length,blocked:s.localSpace.config.blocked.length,doors:s.localSpace.config.doors.length,queue:s.queue.length},batchCalls,rounds,median:{before:median('before'),after:median('after')},limitations:'Same synthetic P07 fixture, configAlreadyValidated=true, single process, alternating order; not a world throughput measurement.'},null,2));
