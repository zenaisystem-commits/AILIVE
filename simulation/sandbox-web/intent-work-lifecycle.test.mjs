import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {listResidentChoices} from './cognition-bridge.mjs';
import {chooseWorkDeskApproach,atWorkDesk} from './livelihood-workstation.mjs';

for(const completedBeforeReopen of [false,true])test(`WORK reconciles ${completedBeforeReopen?'completed':'accepted'} commission if activation was not journaled`,async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-work-intent-recovery-'));const config={port:0,layoutRevision:'P07',databaseFile:join(dir,'world.sqlite')};let app,n=0;
 const w=()=>app.world,frame=()=>w().frame();
 const submit=(id,action)=>w().npc(id).submit({expectedVersion:frame().worldVersion,idempotencyKey:`qa10-work-command-${++n}`,action:{actorId:id,...action}});
 const advance=minutes=>w().advance({expectedVersion:frame().worldVersion,idempotencyKey:`qa10-work-clock-${++n}`,minutes},{includeSnapshot:false});
 const reopen=async()=>{const proof=w().verify();await app.stop();app=createSandboxServer(config);assert.deepEqual(w().verify(),proof);};
 try{
  app=createSandboxServer(config);submit('lea',{type:'HOUSEHOLD_ORDER',food:'apple',quantity:12});
  const work=listResidentChoices(w(),P07).find(c=>c.kind==='WORK');assert.ok(work);
  const id=work.personId,traceId='qa10-work-recovery';
  const approach=chooseWorkDeskApproach({snapshot:frame(),layout:P07,personId:id});assert.ok(approach);
  assert.equal(app.intents.register(w(),P07,{kind:'WORK',personId:id,traceId}).accepted,true);
  submit(id,{type:'LIVELIHOOD_ACCEPT'});
  assert.equal(w().cognitionState().intentLedger.pending[id].stage,'REGISTERED');
  const finish=()=>{
   if(approach.steps>0){submit(id,{type:'MOVE_LOCAL',...approach.tile});for(let i=0;i<100&&frame().residents.find(a=>a.id===id).localGoal;i++)advance(1);}
   assert.ok(atWorkDesk(P07,frame().residents.find(a=>a.id===id)));
   for(let i=0;i<25;i++){advance(1);w().livelihoodControl({expectedVersion:frame().worldVersion,idempotencyKey:`livelihood-control-qa10-work-${++n}`,action:{type:'LIVELIHOOD_OBSERVE_V2'}});}
   assert.equal(w().livelihoodState().completed.length,1);assert.equal(w().livelihoodState().earnedCents,2400);
  };
  if(completedBeforeReopen)finish();
  await reopen();app.intents.reconcile(w(),P07);
  if(!completedBeforeReopen){assert.equal(w().cognitionState().intentLedger.pending[id]?.stage,'ACTIVE');assert.equal(w().cognitionState().intentLedger.pending[id]?.reason,'LIVELIHOOD_ACCEPT');finish();app.intents.reconcile(w(),P07);}
  const outcome=w().cognitionState().intentLedger.recent.find(e=>e.traceId===traceId);assert.equal(outcome?.stage,'CONFIRMED');assert.equal(outcome?.reason,'COMMISSION_PAID');
  const proof=w().verify();app.intents.reconcile(w(),P07);assert.deepEqual(w().verify(),proof);assert.equal(w().livelihoodState().earnedCents,2400);await reopen();
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
