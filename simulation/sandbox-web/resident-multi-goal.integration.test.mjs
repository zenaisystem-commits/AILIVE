import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {planResidentGoalPilot,chooseResidentGoalPilot,orderGoalPilotActors} from './resident-goal-pilot.mjs';
import {projectResidentGoals} from './resident-goals.mjs';

const make=(options={})=>createSandboxServer({port:0,layoutRevision:'P07',seed:17,...options});

test('multiple opted-in residents require explicit, unique, existing IDs',async()=>{
 for(const bad of [null,'mia',['mia','mia'],['../mia'],['mia',123],Array(9).fill('mia')]){
  if(bad===null)continue; // null is the disabled default
  assert.throws(()=>make({goalPilotPersonIds:bad}),/INVALID_GOAL_PILOT_PEOPLE/);
 }
 assert.throws(()=>make({goalPilotPersonIds:['mia'],goalPilotPersonId:'tim'}),/AMBIGUOUS_GOAL_PILOT_PEOPLE/);
 assert.throws(()=>make({goalPilotPersonIds:['ghost']}),/UNKNOWN_GOAL_PILOT_PERSON/);
 const app=make({goalPilotPersonIds:[]});
 try{app.advance(1);assert.equal(app.world.cognitionState().intentLedger?.counters?.registered??0,0);}
 finally{await app.stop();}
});

test('two personal meal goals register independently, then verify real meals',async()=>{
 const app=make({goalPilotPersonIds:['mia','lea'],goalPilotGoalId:'NOURISH'});
 try{
  const original=app.world.lifeState().fridge.stock.bread;
  app.advance(1);
  const pending=app.world.cognitionState().intentLedger.pending;
  assert.equal(pending.lea?.kind,'PANTRY');
  assert.equal(pending.mia?.kind,'PANTRY');
  assert.notEqual(pending.lea.traceId,pending.mia.traceId);
  assert.equal(app.world.lifeState().history.filter(e=>e.kind==='EAT').length,0,
   'new plans must not fabricate food or meals');
  app.advance(120);
  const recent=app.world.cognitionState().intentLedger.recent;
  for(const id of ['lea','mia']){
   assert.ok(recent.some(r=>r.personId===id&&r.kind==='PANTRY'&&r.stage==='CONFIRMED'&&r.reason==='FOOD_EATEN'),id);
   assert.ok(app.world.lifeState().history.some(e=>e.actorId===id&&e.kind==='EAT'),id);
  }
  assert.ok(app.world.lifeState().fridge.stock.bread<original);
  assert.notEqual(app.world.verify().ok,false);
 }finally{await app.stop();}
});

test('simultaneous gardening wishes do not create two conflicting garden intents',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-multigoal-garden-'));
 const config={databaseFile:join(dir,'world.sqlite'),goalPilotPersonIds:['tim','mia'],goalPilotGoalId:'CULTIVATE'};
 let app;
 try{
  app=make(config);
  app.advance(1);
  const ledger=app.world.cognitionState().intentLedger;
  const open=Object.values(ledger.pending).filter(r=>r.kind==='GARDEN');
  assert.equal(open.length,1,'one real garden worker slot cannot have multiple claimant intents');
  assert.equal(open[0].personId,'mia','ordering must be deterministic, regardless of configuration order');
  assert.equal(app.world.gardenState().job?.actorId,'mia');
  const before=app.world.verify();
  await app.stop();app=null;
  app=make(config);
  assert.deepEqual(app.world.verify(),before,'multi-resident journal survives a restart');
  app.advance(35);
  assert.ok(Object.values(app.world.cognitionState().intentLedger.pending)
    .filter(r=>r.kind==='GARDEN').length<=1);
  assert.notEqual(app.world.verify().ok,false);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('reserved garden resources cannot create fake offers or alter the other personal goals',()=>{
 const actor={id:'mia',hunger:72,bladder:10,hygiene:90,traits:{curiosity:8}};
 const choices=[{id:'GARDEN:mia',personId:'mia',kind:'GARDEN',sourceId:'resident',phase:'PLANT',worldVersion:50},
  {id:'PANTRY:mia',personId:'mia',kind:'PANTRY',sourceId:'resident',worldVersion:50}];
 const v={personId:'mia',worldVersion:50,simMinute:480,pendingIntent:null,choices};
 v.goalProjection=projectResidentGoals({actor,opportunities:v,simMinute:480});
 const original=structuredClone(v);
 const direct=planResidentGoalPilot({actor,opportunities:v,simMinute:480,
  goalId:'CULTIVATE',reservedKinds:['GARDEN']});
 assert.equal(direct.status,'SHARED_GARDEN_RESERVED');
 assert.equal(direct.proposal,null);
 const fallback=chooseResidentGoalPilot({actor,opportunities:v,simMinute:480,reservedKinds:['GARDEN']});
 assert.equal(fallback.goalId,'NOURISH');
 assert.equal(fallback.proposal.kind,'PANTRY');
 assert.deepEqual(v,original,'arbitration must never change offers');
});

test('shared-work ordering rotates fairly and deterministically with simulation time',()=>{
 const cohort=['tim','mia','lea'];
 const initial=orderGoalPilotActors(cohort,480);
 assert.deepEqual(initial,['mia','tim','lea']);
 assert.deepEqual(orderGoalPilotActors(cohort,480),initial);
 assert.deepEqual(orderGoalPilotActors(cohort,600),['tim','lea','mia']);
 assert.deepEqual(orderGoalPilotActors(cohort,720),['lea','mia','tim']);
 assert.deepEqual(cohort,['tim','mia','lea'],'must not mutate input configuration');
 assert.throws(()=>orderGoalPilotActors(['mia','mia'],480),/INVALID_GOAL_PILOT_SCHEDULE/);
});
