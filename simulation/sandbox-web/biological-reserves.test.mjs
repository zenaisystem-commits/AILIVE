import test from 'node:test';
import assert from 'node:assert/strict';
import {projectBiologicalReserves as project,projectTaskReserveScenarios as routes} from './biological-reserves.mjs';
const base={energy:50,stress:70,segments:[{activity:'WORK',minutes:60}]};
test('canonical work rates',()=>{const r=project(base);assert.equal(r.status,'SCENARIO_ONLY');assert.deepEqual(r.segments[0].energy,{min:46,max:46});assert.deepEqual(r.segments[0].stress,{min:74,max:74});});
test('fractional phase is enumerated',()=>{const r=project({...base,segments:[{activity:'TRAVEL',minutes:31}]});assert.deepEqual(r.segments[0].energy,{min:48,max:49});assert.deepEqual(r.segments[0].stress,{min:71,max:72});assert.equal(r.phaseCount,30);});
test('phase carries across activity boundaries',()=>{const r=project({...base,phase:0,segments:[{activity:'TRAVEL',minutes:20},{activity:'WORK',minutes:10}]});assert.deepEqual(r.segments[1].energy,{min:48,max:48});assert.equal(r.segments[1].elapsed,30);});
test('mixed activity rest uses canonical reducer but not home recovery',()=>{const r=project({...base,phase:0,segments:[{activity:'WORK',minutes:60},{activity:'REST',minutes:30}]});assert.deepEqual(r.segments[1].energy,{min:51,max:51});assert.deepEqual(r.segments[1].stress,{min:71,max:71});assert.match(r.method,/not home WAIT/);});
test('clamps without underflow or overflow',()=>{const r=project({...base,energy:1,stress:99,segments:[{activity:'WORK',minutes:120}]});assert.deepEqual(r.segments[0].energy,{min:0,max:0});assert.deepEqual(r.segments[0].stress,{min:100,max:100});});
test('threshold signals retain uncertainty',()=>{const r=project({...base,energy:31,stress:84,segments:[{activity:'TRAVEL',minutes:1}]});assert.equal(r.segments[0].lowEnergy,'SOME_PHASES');assert.equal(r.segments[0].highStress,'SOME_PHASES');});
test('threshold equality and zero duration',()=>{const r=project({...base,energy:30,stress:85,segments:[{activity:'WORK',minutes:0}]});assert.equal(r.segments[0].lowEnergy,'ALL_PHASES');assert.equal(r.segments[0].highStress,'ALL_PHASES');});
test('does not mutate caller inputs',()=>{const input=structuredClone(base);project(input);assert.deepEqual(input,base);});
test('different activities provide comparable itinerary scenarios',()=>{const r=routes({energy:50,stress:70,collection:60,delivery:60,returnCost:30});assert.equal(r.travel.segments[2].energy.min,45);assert.equal(r.work.segments[2].energy.min,40);assert.equal(r.work.segments[2].elapsed,150);});
for(const changes of [{energy:NaN},{stress:101},{phase:30},{segments:[]},{segments:[{activity:'WAIT',minutes:60}]},{segments:[{activity:'WORK',minutes:-1}]},{segments:[{activity:'WORK',minutes:43200},{activity:'WORK',minutes:1}]},{segments:Array(33).fill({activity:'WORK',minutes:1})}])test(`invalid input: ${JSON.stringify(changes).slice(0,80)}`,()=>assert.equal(project({...base,...changes}).status,'UNKNOWN'));
test('missing route stays unknown',()=>assert.equal(routes({energy:50,stress:30,collection:null,delivery:30}).status,'UNKNOWN'));

test('sparse itinerary cannot bypass validation',()=>assert.equal(project({...base,segments:Array(2)}).status,'UNKNOWN'));
