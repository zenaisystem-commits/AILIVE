import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT} from './house-layout.mjs';
import {residentDecisionSchedule} from './resident-controller.mjs';
import {chooseNewTask} from './resident-task-arbiter.mjs';

test('one resident intent reserves only that resident, not the whole community',()=>{
 const frame={simMinute:500,worldVersion:77,residents:[{id:'lea'},{id:'tim'},{id:'jonas'}]};
 const open=[{personId:'lea',kind:'ROAM',stage:'ACTIVE'},
  {personId:'unknown',kind:'WORK',stage:'REGISTERED'},
  {personId:'tim',kind:'GARDEN',stage:'CONFIRMED'}];
 const schedule=residentDecisionSchedule(frame,open,[]);
 assert.deepEqual(schedule.reservedActorIds,['lea']);
 assert.deepEqual(schedule.fallbackActorIds,['tim','jonas']);
 assert.deepEqual(schedule.preferred,{WORK:null,GARDEN:null});
 assert.equal(schedule.worldVersion,77);
});

test('only executable Mind work or garden is preferred, without broadening its authority',()=>{
 const frame={simMinute:500,worldVersion:77,residents:[{id:'lea'},{id:'tim'},{id:'jonas'}]};
 const open=[{personId:'lea',kind:'WORK',stage:'REGISTERED'},
  {personId:'tim',kind:'GARDEN',stage:'REGISTERED'}];
 const runnable=[{personId:'lea',kind:'WORK',traceId:'own-work'},
  {personId:'tim',kind:'GARDEN',traceId:'own-garden'},
  {personId:'jonas',kind:'WORK',traceId:'not-pending'}];
 const plan=residentDecisionSchedule(frame,open,runnable);
 assert.equal(plan.preferred.WORK.traceId,'own-work');
 assert.equal(plan.preferred.GARDEN.traceId,'own-garden');
 assert.deepEqual(plan.fallbackActorIds,['jonas']);
 assert.deepEqual(open.map(x=>x.stage),['REGISTERED','REGISTERED']);
});

test('local elective arbitration can exclude an actor without excluding everyone',async()=>{
 const app=createSandboxServer({port:0,seed:73});
 try{
  const winner=chooseNewTask(app.world,HOUSE_LAYOUT);
  assert.equal(winner?.kind,'GARDEN');
  const after=chooseNewTask(app.world,HOUSE_LAYOUT,{excludeActorIds:[winner.personId]});
  assert.notEqual(after?.personId,winner.personId);
  const all=app.world.frame().residents.map(a=>a.id);
  assert.equal(chooseNewTask(app.world,HOUSE_LAYOUT,{excludeActorIds:all}),null);
 }finally{await app.stop();}
});

test('online Mind heartbeat alone never pauses unrelated offline residents',async()=>{
 const app=createSandboxServer({port:0,seed:73});
 try{
  app.intents.heartbeat(true);
  assert.equal(app.intents.mindActive,true);
  const start=app.world.frame().simMinute;
  app.advance(1);
  assert.equal(app.world.frame().simMinute,start+1);
  assert.ok(app.world.gardenState().job,'free residents must still start a real garden task');
  assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();}
});
