#!/usr/bin/env node
/** Compare trusted built releases on identical, read-only fixtures. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {nextLocalPlan} from '../dist/core/domain-local-space.js';
import {projectResidentInterests} from '../sandbox-web/resident-interests.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
if(process.argv.length!==3)throw Error('Specify built reference project root');
const load=path=>import(pathToFileURL(resolve(process.argv[2],path)).href);
const oldPlan=(await load('simulation/dist/core/domain-local-space.js')).nextLocalPlan;
const oldInterest=(await load('simulation/sandbox-web/resident-interests.mjs')).projectResidentInterests;
const s=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',3));
s.simMinute=600;s.scheduler.enabled=true;s.scheduler.nextTaskId=1000;
for(const id of Object.keys(s.people))s.scheduler.agents[id]={personId:id,contextId:s.people[id].contextId,activity:'WAIT',transit:null,needs:{energy:90,social:100,stress:65},updatedAt:600,decisions:0};
s.queue=[{kind:'LOCAL_PLAN',id:999,at:600,priority:4,personId:'nora'}];
s.localSpace.positions.nora={contextId:'work',tile:{x:66,y:18},goal:null};s.scheduler.agents.nora.contextId='work';s.people.nora.contextId='work';
const states=[structuredClone(s),structuredClone(s),structuredClone(s)];states[1].scheduler.agents.nora.needs.energy=20;states[2].scheduler.agents.nora.needs.social=40;
const snapshots=structuredClone(states);
const objects=[['house-workbench','work','werkbank'],['house-pantry','cafe','house-pantry'],['house-reading','work','house-reading'],['yard-walk','park','yard-walk']];
const memories=Array.from({length:64},(_,i)=>{const [id,contextId,topic]=objects[i%4];return {ownerId:i%11?'nora':'tim',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:`world:${i}`,perceptionEventId:`world:${i+100}`,at:11000-i*43,contextId,topic:`alltag:interesse:${topic}`,entities:['landmark-evidence:v1',`landmark:${id}`],valence:i%25-8};});
const input={personId:'nora',simMinute:11000,memories};
const orig=structuredClone(input);
for(const state of states)assert.deepEqual(nextLocalPlan(state),oldPlan(state));
assert.deepEqual(projectResidentInterests(input),oldInterest(input));
function benchmark(before,after,calls){for(let i=0;i<150;i++){before(i);after(i);}const rounds=[];for(let round=0;round<7;round++){const row={};for(const [label,fn] of round%2?[['after',after],['before',before]]:[['before',before],['after',after]]){const start=performance.now();for(let i=0;i<calls;i++)fn(i);row[label]=(performance.now()-start)*1000/calls;}rounds.push(row);}const median=label=>rounds.map(r=>r[label]).sort((a,b)=>a-b)[3];return {calls,rounds,median:{before:median('before'),after:median('after')}};}
const planning=benchmark(i=>oldPlan(states[i%3]),i=>nextLocalPlan(states[i%3]),200);
const interests=benchmark(()=>oldInterest(input),()=>projectResidentInterests(input),2000);
assert.deepEqual(states,snapshots);assert.deepEqual(input,orig);
console.log(JSON.stringify({node:process.version,unit:'microseconds per call',planning,interests,limitations:'Three synthetic planning states and one 64-memory projection; not overall throughput.'},null,2));
