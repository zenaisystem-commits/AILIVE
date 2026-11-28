import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';

const make=(options={})=>createSandboxServer({port:0,seed:17,layoutRevision:'P07',...options});

test('pilot is disabled by default: the ordinary world still runs without goalpilot intents',async()=>{
 const app=make();
 try{
  const before=app.world.frame().simMinute;
  app.advance(1);
  assert.equal(app.world.frame().simMinute,before+1);
  assert.equal(app.world.cognitionState().intentLedger?.counters?.registered??0,0);
  assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();}
});

test('one opted-in resident initiates a canonical multi-step goal, other actors remain autonomous',async()=>{
 const app=make({goalPilotPersonId:'lea'});
 try{
  const before=app.world.lifeState().history.length;
  app.advance(1);
  const ledger=app.world.cognitionState().intentLedger;
  assert.equal(ledger.pending.lea?.kind,'PANTRY');
  assert.equal(ledger.pending.lea?.stage,'ACTIVE');
  assert.match(ledger.pending.lea?.traceId,/^goalpilot_lea_/);
  assert.equal(ledger.counters.registered,1);
  assert.equal(app.world.lifeState().history.length,before,
   'registering/starting a route cannot invent a meal');
  assert.ok(app.world.frame().residents.some(a=>a.id==='tim'));
  assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();}
});

test('P07 goal chain survives SQLite restart and confirms only real TAKE + EAT',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-goal-pilot-'));
 const config={databaseFile:join(dir,'world.sqlite'),seed:17,layoutRevision:'P07',port:0,goalPilotPersonId:'lea'};
 let app=null;
 try{
  app=make(config);
  const foodBefore=app.world.lifeState().fridge.stock.bread;
  app.advance(12);
  const stage=app.world.cognitionState().intentLedger.pending.lea;
  assert.equal(stage?.stage,'ACTIVE');
  assert.equal(stage?.kind,'PANTRY');
  assert.equal(app.world.lifeState().history.some(x=>x.actorId==='lea'&&x.kind==='EAT'),false);
  const fingerprint=app.world.verify();
  const frame=app.world.frame();
  await app.stop();app=null;
  app=make(config);
  assert.deepEqual(app.world.verify(),fingerprint,'journal and world must reopen identically');
  assert.deepEqual(app.world.frame(),frame);
  assert.equal(app.world.cognitionState().intentLedger.pending.lea?.traceId,stage.traceId);
  for(let i=0;i<115&&app.world.cognitionState().intentLedger.pending.lea;i++)app.advance(1);
  const ledger=app.world.cognitionState().intentLedger;
  const outcome=ledger.recent.findLast(e=>e.traceId===stage.traceId);
  assert.equal(outcome?.stage,'CONFIRMED',JSON.stringify(outcome));
  assert.equal(outcome?.reason,'FOOD_EATEN');
  assert.ok(outcome.evidenceVersion>fingerprint.version);
  const transactions=app.world.lifeState().history.filter(x=>x.actorId==='lea');
  assert.ok(transactions.some(x=>x.kind==='TAKE'&&x.food==='bread'));
  assert.ok(transactions.some(x=>x.kind==='EAT'&&x.food==='bread'));
  assert.ok(app.world.lifeState().fridge.stock.bread<foodBefore);
  const count=ledger.counters.registered;
  app.advance(1);
  assert.equal(app.world.cognitionState().intentLedger.counters.registered,count,
   'a completed meal cannot trigger a duplicate goal the following minute');
  assert.ok(app.world.verify().ok!==false);
  const finalProof=app.world.verify();
  await app.stop();app=null;
  app=make(config);
  assert.deepEqual(app.world.verify(),finalProof);
 }finally{
  if(app)await app.stop();
  rmSync(dir,{recursive:true,force:true});
 }
});

test('invalid opt-in person fails before world creation',()=>{
 assert.throws(()=>make({goalPilotPersonId:'../lee'}),/INVALID_GOAL_PILOT_PERSON/);
});
