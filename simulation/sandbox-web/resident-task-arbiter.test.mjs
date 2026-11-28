import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT} from './house-layout.mjs';
import {primaryNeed,chooseNewTask} from './resident-task-arbiter.mjs';

const TOKEN='shared-task-arbiter-test-token';
const make=seed=>createSandboxServer({port:0,token:TOKEN,seed});

test('urgent needs take precedence over elective work, garden and optional Mind goals',()=>{
 assert.equal(primaryNeed({hunger:90,bladder:73})?.kind,'FOOD');
 assert.equal(primaryNeed({hunger:20,bladder:92})?.kind,'TOILET');
 assert.equal(primaryNeed({hunger:20,bladder:20,hygiene:35})?.kind,'SHOWER');
 assert.equal(primaryNeed({hunger:77,bladder:84,hygiene:44}),null);
});

test('arbiter chooses reachable garden work only for a free resident; Mind cannot override urgent needs',async()=>{
 const app=make(73);
 try{
  const world=app.world,life=world.lifeState();
  assert.ok(life.hunger.nora>=78);
  const choice=chooseNewTask(world,HOUSE_LAYOUT);
  assert.equal(choice?.kind,'GARDEN');
  assert.notEqual(choice?.personId,'nora');
  assert.equal(chooseNewTask(world,HOUSE_LAYOUT,{allowWork:false,preferredGardenActorId:'nora'}),null,
    'an optional Mind request cannot override hunger and toilet urgency');
  assert.equal(chooseNewTask(world,HOUSE_LAYOUT,{allowGarden:false}),null,
    'paid work is not financially needed at the initial balance');
 }finally{await app.stop();}
});

test('financial shortage can outrank planting, without performing a world mutation',async()=>{
 const app=make(17);
 try{
  const world=app.world,before=world.frame().worldVersion;
  const withShortage={frame:()=>world.frame(),lifeState:()=>world.lifeState(),careState:()=>world.careState(),
   waterState:()=>world.waterState(),gardenState:()=>world.gardenState(),
   livelihoodState:()=>world.livelihoodState(),householdState:()=>({...world.householdState(),balanceCents:10000}),
   npc:id=>world.npc(id)};
  assert.equal(chooseNewTask(world,HOUSE_LAYOUT)?.kind,'GARDEN');
  assert.equal(chooseNewTask(withShortage,HOUSE_LAYOUT)?.kind,'WORK');
  assert.equal(world.frame().worldVersion,before,'an arbiter decision must be a read-only proposal');
 }finally{await app.stop();}
});

test('one live minute assigns a task through the existing verified domain policy',async()=>{
 const app=make(73);
 try{
  const port=await app.start(),start=app.world.frame();
  const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
   method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
   body:JSON.stringify({minutes:1,expectedVersion:start.worldVersion})
  });
  assert.equal(response.status,200,await response.text());
  const job=app.world.gardenState().job;
  assert.ok(job,'garden job must be committed through the existing policy');
  assert.ok(app.world.lifeState().hunger[job.actorId]<78,'urgent resident did not receive an optional job');
  assert.equal(app.world.frame().simMinute,start.simMinute+1);
 }finally{await app.stop();}
});

test('opt-in completed-work experience changes the EXISTING paid-work arbiter, with an exact ablation',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07',enableWorkLearning:true});
 try{
  const w=app.world,original=w.frame(),commission=w.livelihoodState();
  // Deliberately mocked read model to isolate scheduling math; actual receipt
  // creation, ownership and cold replay are verified by livelihood.test.mjs.
  const ownCompletion={id:'commission-verified-fixture-1',actorId:'lea',completedAt:0};
  const view={frame:()=>w.frame(),lifeState:()=>w.lifeState(),careState:()=>w.careState(),
   waterState:()=>w.waterState(),gardenState:()=>w.gardenState(),
   livelihoodState:()=>({...commission,completed:[ownCompletion]}),
   householdState:()=>({...w.householdState(),balanceCents:10000}),npc:id=>w.npc(id)};
  const options={allowGarden:false,allowMarket:false,allowVisit:false};
  const control=chooseNewTask(view,HOUSE_LAYOUT,{...options,enableWorkLearning:false});
  const learned=chooseNewTask(view,HOUSE_LAYOUT,{...options,enableWorkLearning:true});
  assert.deepEqual(control,{kind:'WORK',personId:'tim',reason:'PAID_WORK_AVAILABLE'});
  assert.deepEqual(learned,{kind:'WORK',personId:'lea',reason:'PAID_WORK_AVAILABLE_OWN_COMPLETION'});
  assert.equal(w.frame().worldVersion,original.worldVersion,'ranking never journals an outcome');
  const other={...view,livelihoodState:()=>({...commission,completed:[{...ownCompletion,actorId:'unknown'}]})};
  assert.deepEqual(chooseNewTask(other,HOUSE_LAYOUT,{...options,enableWorkLearning:true}),control,
   'another resident or an unknown actor cannot borrow Lea\'s record');
  assert.throws(()=>chooseNewTask(view,HOUSE_LAYOUT,{...options,enableWorkLearning:'yes'}),/INVALID_WORK_LEARNING_MODE/);
  app.advance(2);
  assert.ok(app.world.verify().ok!==false,'opted-in real server maintains domain invariants');
 }finally{await app.stop();}
});

test('unsupported learning server flags fail before opening the world',()=>{
 assert.throws(()=>createSandboxServer({port:0,enableWorkLearning:'yes'}),/INVALID_WORK_LEARNING_MODE/);
});
