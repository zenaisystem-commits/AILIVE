import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {nextLocalPlan, nextLocalStep, applyLocalChange} from '../dist/core/domain-local-space.js';
import {makeHouseSeed} from './house-fixture.mjs';

function blockedCabinetFixture(policyVersion=3){
 const s=initialDomainState(makeHouseSeed(73));
 s.simMinute=500;
 s.localSpace.config.houseProfile.navigation={schemaVersion:policyVersion,policy:'TEST_POLICY'};
 s.scheduler.enabled=true;
 for(const id of Object.keys(s.people))s.scheduler.agents[id]={personId:id,contextId:s.people[id].contextId,activity:'WAIT',transit:null,
  needs:{energy:95,social:80,stress:10},updatedAt:500,decisions:0};
 // A stationary resident occupies the *exact* access tile; a second resident
 // has a journalled destination there and already had to wait twice.
 s.localSpace.positions.nora={contextId:'cafe',tile:{x:29,y:5},goal:null};
 s.localSpace.positions.jonas={contextId:'cafe',tile:{x:28,y:7},goal:{x:29,y:5,blockedSteps:2}};
 for(const id of ['jonas','nora']){
  s.people[id].contextId='cafe';s.scheduler.agents[id].contextId='cafe';
 }
 s.scheduler.nextTaskId=300;
 s.queue=[{kind:'LOCAL_PLAN',id:299,at:500,priority:4,personId:'nora'},
  {kind:'LOCAL_STEP',id:298,at:501,priority:1,personId:'jonas'}];
 return s;
}

test('V3 stationary resident autonomously yields a real, safe tile to a blocked peer',()=>{
 const s=blockedCabinetFixture();
 const planned=nextLocalPlan(s);
 assert.equal(planned.type,'LocalGoalChosenV2');
 assert.equal(planned.payload.reason,'YIELD');
 assert.equal(planned.payload.choice,'MOVE');
 assert.notDeepEqual(planned.payload.target,{x:29,y:5});
 assert.ok(Math.abs(planned.payload.target.x-29)+Math.abs(planned.payload.target.y-5)===1);
 const original={...s.localSpace.positions.nora.tile};
 applyLocalChange(s,planned.type,planned.payload);
 const due=s.queue.find(t=>t.kind==='LOCAL_STEP'&&t.personId==='nora');
 s.queue=[due,...s.queue.filter(t=>t!==due)];
 const step=nextLocalStep(s);
 assert.ok(['ARRIVED','MOVED'].includes(step.payload.outcome));
 assert.notDeepEqual(step.payload.tile,original);
 applyLocalChange(s,step.type,step.payload);
 assert.deepEqual(s.localSpace.positions.nora.tile,step.payload.tile);
 assert.deepEqual(s.localSpace.positions.jonas.tile,{x:28,y:7},'No teleport for the waiting resident');
});

test('V2 journals retain the previous policy (no proactive yield)',()=>{
 const s=blockedCabinetFixture(2);
 const planned=nextLocalPlan(s);
 assert.notEqual(planned.payload.reason,'YIELD');
});

test('V3 does not force an exhausted or unavailable resident to yield',()=>{
 const s=blockedCabinetFixture();
 s.scheduler.agents.nora.needs.energy=15;
 assert.notEqual(nextLocalPlan(s).payload.reason,'YIELD');
});


test('V3 avoids yielding into another resident’s reserved destination',()=>{
 const s=blockedCabinetFixture();
 const onlyCandidates=[{x:29,y:4},{x:30,y:5},{x:29,y:6},{x:28,y:5}];
 const baseline=nextLocalPlan(s);
 assert.equal(baseline.payload.reason,'YIELD');
 // Reserve the originally selected target for a different, already travelling NPC.
 const reserved=baseline.payload.target;
 s.localSpace.positions.tim={contextId:'cafe',tile:{x:38,y:9},goal:{...reserved,blockedSteps:0}};
 const planned=nextLocalPlan(s);
 assert.notDeepEqual(planned.payload.target,reserved,'Do not steal the other resident’s planned standing spot');
 if(planned.payload.reason==='YIELD')assert.ok(onlyCandidates.some(t=>t.x===planned.payload.target.x&&t.y===planned.payload.target.y));
});

test('V3 does not depend on optional home recovery being configured',()=>{
 const s=blockedCabinetFixture();
 s.homeRecovery=null;
 const planned=nextLocalPlan(s);
 assert.notEqual(planned.payload.reason,'YIELD');
});
