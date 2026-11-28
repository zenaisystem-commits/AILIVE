import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {gardenActorJob} from '../dist/core/domain-garden.js';
import {gardenOpportunity} from './resident-task-arbiter.mjs';
import {IntentQueue} from './cognition-bridge.mjs';

for(const finishBeforeReopen of [false,true])test(`GARDEN recovers ${finishBeforeReopen?'completed planting':'assignment'} before activation marker`,async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-garden-intent-'));const config={port:0,layoutRevision:'P07',seed:17,databaseFile:join(dir,'world.sqlite')};let app,n=0;
 const w=()=>app.world,frame=()=>w().frame(),id='mia',actor=()=>frame().residents.find(a=>a.id===id);
 const submit=(action)=>w().npc(id).submit({expectedVersion:frame().worldVersion,idempotencyKey:`qa11-garden-cmd-${++n}`,action:{actorId:id,...action}});
 const tick=()=>w().advance({expectedVersion:frame().worldVersion,idempotencyKey:`qa11-garden-tick-${++n}`,minutes:1},{includeSnapshot:false});
 const reopen=async()=>{const proof=w().verify();await app.stop();app=createSandboxServer(config);assert.deepEqual(w().verify(),proof);};
 try{
  app=createSandboxServer(config);const garden=w().gardenState(),seeds=garden.seeds;
  const task=gardenOpportunity({snapshot:frame(),layout:P07,actor:actor(),garden,life:w().lifeState(),care:w().careState()});assert.equal(task.phase,'PLANT');
  const traceId='qa11-garden-recovery';assert.equal(app.intents.register(w(),P07,{kind:'GARDEN',personId:id,traceId}).accepted,true);
  app.intents.reconcile(w(),P07);assert.equal(w().cognitionState().intentLedger.pending[id].stage,'REGISTERED','intent alone is not proof');
  submit({type:'GARDEN_ASSIGN',plotId:task.plotId});assert.equal(w().cognitionState().intentLedger.pending[id].stage,'REGISTERED');
  const finish=()=>{
   if(task.steps>0){submit({type:'MOVE_LOCAL',...task.target});for(let i=0;i<130&&actor().localGoal;i++)tick();}
   for(let i=0;i<30&&gardenActorJob(w().gardenState(),id);i++){submit({type:'GARDEN_STEP'});if(gardenActorJob(w().gardenState(),id))tick();}
   assert.equal(w().gardenState().seeds,seeds-1);assert.equal(w().gardenState().records.filter(e=>e.actorId===id&&e.type==='PLANTED').length,1);
  };
  if(finishBeforeReopen)finish();
  await reopen();
  if(finishBeforeReopen){assert.equal(app.intents.register(w(),P07,{kind:'NONE',personId:id,traceId:'qa11-next-decision'}).accepted,true);}
  else app.intents.reconcile(w(),P07);
  if(!finishBeforeReopen){assert.equal(w().cognitionState().intentLedger.pending[id]?.stage,'ACTIVE');assert.equal(w().gardenState().seeds,seeds);finish();app.intents.reconcile(w(),P07);}
  const outcome=w().cognitionState().intentLedger.recent.find(e=>e.traceId===traceId);assert.equal(outcome?.stage,'CONFIRMED');assert.equal(outcome?.reason,'GARDEN_PLANTED');
  const proof=w().verify();app.intents.reconcile(w(),P07);assert.deepEqual(w().verify(),proof);assert.equal(w().gardenState().seeds,seeds-1);await reopen();
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

// Focused policy test: real read-model shape, isolated from the SQLite cases
// above so every negative receipt is exercised even when a garden is small.
test('garden receipt recovery excludes foreign, previous, partial and late receipts',()=>{
 const q=new IntentQueue(),intent={personId:'mia',kind:'GARDEN',stage:'REGISTERED',simMinute:480,gardenSeenAt:11};
 const g={archived:{count:10},records:[
  {actorId:'mia',type:'PLANTED',minute:480}, // already visible at registration
  {actorId:'lea',type:'PLANTED',minute:481},
  {actorId:'mia',type:'WORKED',minute:482},
  {actorId:'mia',type:'TENDED',minute:479},
  {actorId:'mia',type:'STORED',minute:1201}
 ]};
 const changes=[];q.bind({gardenState:()=>g,frame:()=>({worldVersion:99})});q.transition=(...a)=>{changes.push(a);return true;};
 assert.equal(q.confirmGarden(intent),false);assert.deepEqual(changes,[]);
 g.records.push({actorId:'mia',type:'SEED_SAVED',minute:490});
 assert.equal(q.confirmGarden(intent),true);assert.deepEqual(changes,[[intent,'CONFIRMED','GARDEN_SEED_SAVED',99]]);
});
