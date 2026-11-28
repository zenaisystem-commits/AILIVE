import test from 'node:test';import assert from 'node:assert/strict';
import {createActivityRecoveryEvidence as create} from './activity-recovery-evidence.mjs';
const a={activity:'WAIT',energy:50,stress:40,needsUpdatedAt:0,rest:null,tile:{x:1,y:1},contextId:'home',goal:null,transit:false};
const s=(minute,actor=a)=>({minute,version:minute,actors:{lea:actor}});
test('protected endpoints record net observed recovery; no WAIT scenario',()=>{const rest={...a,rest:'DAY_RECOVERY'};const e=create(s(29,rest));e.observe(s(30,{...rest,needsUpdatedAt:30,energy:54,stress:37}));const r=e.report().actors.lea;assert.equal(r.protectedBoth.DAY_RECOVERY.energyGained,4);assert.equal(r.protectedBoth.DAY_RECOVERY.stressLost,3);assert.equal(r.projection.notComparable,1);});
test('rest starts at boundary, not proof of prior protected minute',()=>{const e=create(s(29));e.observe(s(30,{...a,rest:'REST_WINDOW',needsUpdatedAt:30,energy:55}));assert.equal(e.report().actors.lea.protectedBoth.REST_WINDOW.minutes,0);});
test('movement is occupation not canonical TRAVEL, and excludes protected classification',()=>{const b={...a,rest:'DAY_RECOVERY'};const e=create(s(29,b));e.observe(s(30,{...b,tile:{x:2,y:1},needsUpdatedAt:30}));const r=e.report();assert.equal(r.occupationCounts.lea.TRAVEL,1);assert.equal(r.actors.lea.protectedBoth.DAY_RECOVERY.minutes,0);assert.equal(r.actors.lea.projection.notComparable,1);});
test('exact phase comparison uses canonical reducer',()=>{const b={...a,activity:'WORK'};const e=create(s(28,b));e.observe(s(29,b));e.observe(s(30,{...b,needsUpdatedAt:30,energy:48,stress:42}));assert.equal(e.report().actors.lea.projection.matched,2);});
test('unexpected changes are evidence, not forced match',()=>{const b={...a,activity:'WORK'};const e=create(s(29,b));e.observe(s(30,{...b,needsUpdatedAt:30,energy:50,stress:50}));const r=e.report().actors.lea.projection;assert.equal(r.different,1);assert.deepEqual(r.examples[0].expected,{energy:48,stress:42});});
test('changing labels and unaligned clocks not comparable',()=>{const e=create(s(29,{...a,activity:'WORK'}));e.observe(s(30,{...a,activity:'REST',needsUpdatedAt:30}));e.observe(s(31,{...a,activity:'REST',needsUpdatedAt:31}));assert.equal(e.report().actors.lea.projection.notComparable,2);});
test('reject invalid input atomically, output detached, count conservation',()=>{const first=s(29);const e=create(first);first.actors.lea.energy=0;assert.throws(()=>e.observe(s(31)),/NONCONTIGUOUS/);assert.throws(()=>e.observe(s(30,{...a,energy:101})),/INVALID/);e.observe(s(30,{...a,energy:49,needsUpdatedAt:30}));const r=e.report();assert.equal(r.actors.lea.initial.energy,50);assert.equal(Object.values(r.actors.lea.byOccupation).reduce((n,b)=>n+b.minutes,0),1);r.actors.lea.final.energy=0;assert.equal(e.report().actors.lea.final.energy,49);});
test('clock reversal and missing actors rejected',()=>{const e=create(s(30,{...a,needsUpdatedAt:30}));assert.throws(()=>e.observe(s(31,{...a,needsUpdatedAt:0})),/CLOCK_REVERSED/);assert.throws(()=>e.observe({minute:31,version:31,actors:{}}),/INVALID/);});

test('canonical domain recovery fixture: day and night gains, outside bed not protected',async()=>{
 const {initialDomainState,prepareDomainScheduler}=await import('../dist/core/domain-v2.js');
 const {accrueDomainNeeds}=await import('../dist/core/domain-recovery.js');
 const {activityAudit}=await import('../adapters/activity-audit.mjs');
 const {makeHouseSeed}=await import('../sandbox-web/house-fixture.mjs');
 for(const [start,atBed,expected,kind] of [[480,true,4,'DAY_RECOVERY'],[1320,true,8,'REST_WINDOW'],[480,false,0,null]]){
  const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.simMinute=start;
  const state=initialDomainState(seed),sched=prepareDomainScheduler(state);state.scheduler=sched.payload.scheduler;state.queue=sched.payload.queue;
  const id='lea',actor=state.scheduler.agents[id],bed=state.localSpace.config.autonomy.landmarks.find(m=>m.id==='home-bed-lea');
  actor.needs.energy=50;actor.needs.stress=40;actor.activity='WAIT';actor.contextId='home';state.people[id].contextId='home';
  state.localSpace.positions[id]={contextId:'home',tile:{x:bed.x+(atBed?0:3),y:bed.y},goal:null};
  const evidence=create(activityAudit(state));
  for(let i=1;i<=30;i++){state.simMinute=start+i;state.version++;for(const [pid,agent] of Object.entries(state.scheduler.agents))accrueDomainNeeds(state,pid,agent,state.simMinute);evidence.observe(activityAudit(state));}
  const r=evidence.report().actors[id];assert.equal(r.final.energy,50+expected);
  if(kind){assert.equal(r.protectedBoth[kind].minutes,30);assert.equal(r.protectedBoth[kind].energyGained,expected);assert.equal(r.protectedBoth[kind].stressLost,3);}
  else assert.equal(r.protectedBoth.DAY_RECOVERY.minutes,0);
 }
});
