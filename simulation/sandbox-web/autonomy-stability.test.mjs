import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {nextLocalPlan,nextLocalSense} from '../dist/core/domain-local-space.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {createSandboxServer} from './server.mjs';

function fixture(version,kind='LOCAL_PLAN'){
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',version));
 const id='nora',at=600;
 s.simMinute=at;
 s.scheduler.enabled=true;
 for(const id of Object.keys(s.people))s.scheduler.agents[id]={personId:id,contextId:s.people[id].contextId,activity:'WAIT',transit:null,needs:{energy:90,social:100,stress:65},updatedAt:at,decisions:0};
 s.scheduler.nextTaskId=1000;
 s.queue=[{kind,id:999,at,priority:kind==='LOCAL_PLAN'?4:3,personId:id}];
 s.localSpace.positions[id]={contextId:'work',tile:{x:66,y:18},goal:null};
 s.scheduler.agents[id].contextId='work';s.people[id].contextId='work';
 // All other actors remain at their actual spawn positions.
 return s;
}
test('V2 can remain at the best existing landmark; V1 still chooses a new route',()=>{
 const s=fixture(2);const plan=nextLocalPlan(s).payload;
 assert.equal(plan.choice,'STAY');assert.equal(plan.landmarkId,'house-sofa');assert.equal(plan.stepTask,null);
 const old=nextLocalPlan(fixture(1)).payload;
 assert.equal(old.choice,'MOVE');assert.notEqual(old.landmarkId,'house-sofa');
});
test('V2 retains the real recovery route for exhausted residents',()=>{
 const s=fixture(2);s.scheduler.agents.nora.needs.energy=20;
 const p=nextLocalPlan(s).payload;
 assert.equal(p.choice,'MOVE');assert.equal(p.reason,'REST');assert.equal(p.landmarkId,'home-bed-nora');
});
function social(version){
 const s=fixture(version,'LOCAL_SENSE');
 s.localSpace.positions.tim={contextId:'work',tile:{x:61,y:17},goal:null};
 const p=s.personalities.profiles.find(p=>p.personId==='nora');
 p.traits.initiative=10;p.traits.curiosity=10;p.traits.quietPreference=0;
 s.scheduler.agents.nora.needs.social=40;
 return s;
}
function study(s,overrides={}){
 s.cognition={intentLedger:{pending:{nora:{personId:'nora',kind:'STUDY',stage:'ACTIVE',reason:'STUDY_MINUTE_1_V1',updatedAt:600,target:{x:66,y:18},...overrides}}}};
 return s;
}
test('V2 social sensing keeps actual visibility but does not approach during a fresh study',()=>{
 const old=nextLocalSense(study(social(1))).payload;
 assert.equal(old.choice,'APPROACH');
 const p=nextLocalSense(study(social(2))).payload;
 assert.equal(p.choice,'BUSY');assert.equal(p.stepTask,null);assert.equal(p.target,null);
 assert.deepEqual(p.visible,old.visible);
});
test('stale or off-site study does not suppress a V2 social approach',()=>{
 for(const overrides of [{updatedAt:598},{target:{x:67,y:18}},{stage:'REGISTERED'}]){
  assert.equal(nextLocalSense(study(social(2),overrides)).payload.choice,'APPROACH');
 }
});
test('autonomy version is journal identity; restart preserves it and explicit upgrade is refused',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-autonomy-v2-'));let app;
 const opts={port:0,databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',memoryRuleVersion:4};
 try{
  app=createSandboxServer({...opts,autonomyVersion:2});app.advance(20);const proof=app.world.verify();await app.stop();app=null;
  assert.throws(()=>createSandboxServer({...opts,autonomyVersion:1}),/AUTONOMY_TRANSITION_REQUIRES_APPROVAL/);
  app=createSandboxServer(opts);assert.deepEqual(app.world.verify(),proof);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
test('planning grid is rebuilt after door changes, without mutating world',()=>{
 const s=fixture(2);s.scheduler.agents.nora.needs.energy=20;
 const old=structuredClone(s);const first=nextLocalPlan(s);
 assert.deepEqual(s,old);assert.equal(first.payload.choice,'MOVE');
 const id=s.localSpace.config.privateRooms.find(r=>r.personId==='nora').doorId;
 s.localSpace.doors[id]=false;
 const closed=nextLocalPlan(s);
 assert.notEqual(closed.payload.landmarkId,'home-bed-nora');
 s.localSpace.doors[id]=true;
 assert.deepEqual(nextLocalPlan(s),first);
});


// DEV68f3b2: Task continuity tests
test('V3 with taskContinuity=1 protects garden job from unrelated social approach',()=>{
 const s=fixture(3,'LOCAL_SENSE');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.localSpace.positions.tim={contextId:'work',tile:{x:61,y:17},goal:null};
 const p=s.personalities.profiles.find(p=>p.personId==='nora');
 p.traits.initiative=10;p.traits.curiosity=10;p.traits.quietPreference=0;
 s.scheduler.agents.nora.needs.social=40;
 // Simulate active garden job
 s.garden={schemaVersion:2,plots:[],advanced:{jobs:[{actorId:'nora',plotId:'test-plot',phase:'PLANT',assignedAt:600}]}};
 const sense=nextLocalSense(s).payload;
 assert.equal(sense.choice,'BUSY');
 assert.equal(sense.stepTask,null);
});

test('V3 with taskContinuity=1 protects food supply task from unrelated social approach',()=>{
 const s=fixture(3,'LOCAL_SENSE');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.localSpace.positions.tim={contextId:'work',tile:{x:61,y:17},goal:null};
 const p=s.personalities.profiles.find(p=>p.personId==='nora');
 p.traits.initiative=10;p.traits.curiosity=10;p.traits.quietPreference=0;
 s.scheduler.agents.nora.needs.social=40;
 // Simulate active food supply task
 s.life={schemaVersion:2,supply:{task:{actorId:'nora',phase:'COLLECT',food:'bread',quantity:0,startedAt:580}}};
 const sense=nextLocalSense(s).payload;
 assert.equal(sense.choice,'BUSY');
 assert.equal(sense.stepTask,null);
});

test('V3 with taskContinuity=1 protects garden job from unrelated exploration in planning',()=>{
 const s=fixture(3,'LOCAL_PLAN');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.scheduler.agents.nora.needs.energy=90;
 s.scheduler.agents.nora.needs.social=100;
 // Simulate active garden job
 s.garden={schemaVersion:2,plots:[],advanced:{jobs:[{actorId:'nora',plotId:'test-plot',phase:'PLANT',assignedAt:600}]}};
 const plan=nextLocalPlan(s).payload;
 assert.equal(plan.choice,'BUSY');
 assert.equal(plan.stepTask,null);
});

test('V3 with taskContinuity=1 protects food supply task from unrelated exploration in planning',()=>{
 const s=fixture(3,'LOCAL_PLAN');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.scheduler.agents.nora.needs.energy=90;
 s.scheduler.agents.nora.needs.social=100;
 // Simulate active food supply task
 s.life={schemaVersion:2,supply:{task:{actorId:'nora',phase:'COLLECT',food:'bread',quantity:0,startedAt:580}}};
 const plan=nextLocalPlan(s).payload;
 assert.equal(plan.choice,'BUSY');
 assert.equal(plan.stepTask,null);
});

test('V3 with taskContinuity=1 allows genuine rest to override garden job',()=>{
 const s=fixture(3,'LOCAL_PLAN');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.scheduler.agents.nora.needs.energy=20; // Low energy triggers rest
 // Simulate active garden job
 s.garden={schemaVersion:2,plots:[],advanced:{jobs:[{actorId:'nora',plotId:'test-plot',phase:'PLANT',assignedAt:600}]}};
 const plan=nextLocalPlan(s).payload;
 assert.equal(plan.choice,'MOVE');
 assert.equal(plan.reason,'REST');
 assert.equal(plan.landmarkId,'home-bed-nora');
});

test('V3 with taskContinuity=1 allows genuine rest to override food supply task',()=>{
 const s=fixture(3,'LOCAL_PLAN');
 s.localSpace.config.autonomy.taskContinuity=1;
 s.scheduler.agents.nora.needs.energy=20; // Low energy triggers rest
 // Simulate active food supply task
 s.life={schemaVersion:2,supply:{task:{actorId:'nora',phase:'COLLECT',food:'bread',quantity:0,startedAt:580}}};
 const plan=nextLocalPlan(s).payload;
 assert.equal(plan.choice,'MOVE');
 assert.equal(plan.reason,'REST');
 assert.equal(plan.landmarkId,'home-bed-nora');
});

test('V3 without taskContinuity flag behaves like V2 (no task protection)',()=>{
 const s=fixture(3,'LOCAL_PLAN');
 // No taskContinuity flag set
 s.scheduler.agents.nora.needs.energy=90;
 s.scheduler.agents.nora.needs.social=100;
 // Simulate active garden job
 s.garden={schemaVersion:2,plots:[],advanced:{jobs:[{actorId:'nora',plotId:'test-plot',phase:'PLANT',assignedAt:600}]}};
 const plan=nextLocalPlan(s).payload;
 // Without taskContinuity, should allow exploration
 assert.notEqual(plan.choice,'BUSY');
});

test('taskContinuity flag validation: only allowed with autonomyVersion=3',()=>{
 assert.throws(()=>makeHouseSeed(17,'everyday',4,4,'P07',1,false,true),/INVALID_TASK_CONTINUITY/);
 assert.throws(()=>makeHouseSeed(17,'everyday',4,4,'P07',2,false,true),/INVALID_TASK_CONTINUITY/);
 // Should work with V3
 const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,false,true);
 assert.equal(seed.localSpace.autonomy.taskContinuity,1);
 assert.equal(seed.localSpace.autonomy.schemaVersion,3);
});

test('historical seeds without taskContinuity flag maintain exact canonical matching',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-task-continuity-'));let app;
 try{
  // Create V3 world without taskContinuity
  app=createSandboxServer({port:0,databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',memoryRuleVersion:4,autonomyVersion:3});
  app.advance(20);
  const proof1=app.world.verify();
  await app.stop();
  
  // Reopen should preserve absent flag
  app=createSandboxServer({port:0,databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',memoryRuleVersion:4});
  const proof2=app.world.verify();
  assert.deepEqual(proof2,proof1);
  assert.equal(app.world.localSpaceState().config.autonomy.taskContinuity,undefined);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

import {alphaHomeOptions,ALPHA_HOME_ID} from './alpha-home-profile.mjs';
import {alphaManifest} from './alpha-home-save.mjs';
import {writeFileSync} from 'node:fs';
test('fresh Alpha seed protection survives real SQLite cold reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-alpha-task-continuity-'));let app;
 const options={port:0,databaseFile:join(dir,'world.sqlite'),...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID};
 writeFileSync(join(dir,'alpha-home-profile.json'),JSON.stringify(alphaManifest()));
 try{
  app=createSandboxServer(options);app.advance(20);
  assert.equal(app.world.localSpaceState().config.autonomy.taskContinuity,1);
  const proof=app.world.verify(),frame=app.world.frame();
  await app.stop();app=null;
  app=createSandboxServer(options);
  assert.deepEqual(app.world.verify(),proof);
  assert.deepEqual(app.world.frame(),frame);
  assert.equal(app.world.localSpaceState().config.autonomy.taskContinuity,1);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
test('invalid continuity seed values and old schema are rejected by canonical validator',()=>{
 for(const [schemaVersion,value] of [[3,0],[3,2],[2,1],[1,1]]){
  const seed=makeHouseSeed(17,'everyday',4,4,'P07',schemaVersion);
  seed.localSpace.autonomy.taskContinuity=value;
  assert.throws(()=>initialDomainState(seed),err=>err.code==='LOCAL_SPACE_INVALID');
 }
});
test('task completion restores leisure and protection preserves actual visible observations',()=>{
 const s=social(3);s.localSpace.config.autonomy.taskContinuity=1;
 const idle=nextLocalSense(s).payload;
 assert.equal(idle.choice,'APPROACH');
 s.garden={schemaVersion:1,plots:[],job:{actorId:'nora',phase:'PLANT'}};
 const busy=nextLocalSense(s).payload;
 assert.equal(busy.choice,'BUSY');assert.deepEqual(busy.visible,idle.visible);
 s.garden.job=null;
 assert.deepEqual(nextLocalSense(s).payload,idle);
});
