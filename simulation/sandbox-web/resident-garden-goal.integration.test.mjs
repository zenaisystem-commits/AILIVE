import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {listActorOpportunities} from './cognition-bridge.mjs';
import {projectWorkCapabilities} from './work-capabilities.mjs';

const make=(options={})=>createSandboxServer({port:0,layoutRevision:'P07',seed:17,...options});

test('garden goal is opt-in and rejects a nonexistent goal type',async()=>{
 assert.throws(()=>make({goalPilotPersonId:'mia',goalPilotGoalId:'BUILDER'}),/INVALID_GOAL_PILOT_GOAL/);
 const app=make();try{
  app.advance(1);
  assert.equal(app.world.cognitionState().intentLedger?.counters.registered??0,0);
 }finally{await app.stop();}
});

test('an actor-specific garden offer includes the real domain work phase',async()=>{
 const app=make();try{
  const view=listActorOpportunities(app.world,HOUSE_LAYOUT,'mia');
  const garden=view.choices.find(x=>x.kind==='GARDEN');
  assert.equal(garden?.sourceId,'resident');
  assert.equal(garden?.phase,'PLANT');
  assert.equal(view.goalProjection.goals.some(g=>g.goalId==='CULTIVATE'&&g.status==='POSSIBLE'),true);
 }finally{await app.stop();}
});

test('P07 cultivation intent survives restart and finishes only after physical planting evidence',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-garden-pilot-'));
 const options={databaseFile:join(dir,'world.sqlite'),goalPilotPersonId:'mia',goalPilotGoalId:'CULTIVATE'};
 let app;
 try{
  app=make(options);
  const seedsBefore=app.world.gardenState().seeds;
  app.advance(20);
  const active=app.world.cognitionState().intentLedger.pending.mia;
  assert.equal(active?.kind,'GARDEN');
  assert.equal(active?.stage,'ACTIVE','acceptance of garden assignment is not real work');
  assert.equal(app.world.gardenState().records.some(x=>x.actorId==='mia'&&x.type==='PLANTED'),false);
  const checkpoint=app.world.verify();const frame=app.world.frame();
  await app.stop();app=null;
  app=make(options);
  assert.deepEqual(app.world.verify(),checkpoint);
  assert.deepEqual(app.world.frame(),frame);
  assert.equal(app.world.cognitionState().intentLedger.pending.mia?.traceId,active.traceId);
  let confirmed=null;
  for(let i=0;i<300;i++){
   app.advance(1);
   confirmed=app.world.cognitionState().intentLedger.recent.find(x=>x.traceId===active.traceId&&x.stage==='CONFIRMED');
   if(confirmed)break;
  }
  assert.equal(confirmed?.reason,'GARDEN_PLANTED',JSON.stringify(confirmed));
  assert.ok(confirmed.evidenceVersion>checkpoint.version);
  const garden=app.world.gardenState();
  assert.ok(garden.records.some(x=>x.actorId==='mia'&&x.type==='WORKED'));
  assert.ok(garden.records.some(x=>x.actorId==='mia'&&x.type==='PLANTED'));
  assert.ok(garden.plots.some(x=>x.plantedAt!==null));
  assert.equal(garden.seeds,seedsBefore-1,'one real seed spent on planting');
  const production=projectWorkCapabilities(app.world);
  const confirmedPlant=production.receipts.find(r=>r.source==='garden'&&r.phase==='PLANTED'&&r.actorId==='mia');
  assert.ok(confirmedPlant,'the generic work contract sees a REAL domain planting receipt');
  assert.equal(confirmedPlant.quantity,1);
  assert.equal(production.orders.some(o=>o.source==='garden'&&o.creditedMinutes>=10),false,
   'completed work cannot remain as a phantom active order');
  const proof=app.world.verify();const version=app.world.frame().worldVersion;
  await app.stop();app=null;
  app=make(options);
  assert.deepEqual(app.world.verify(),proof,'persisted completion survives reopening');
  assert.equal(app.world.frame().worldVersion,version);
  assert.equal(app.world.cognitionState().intentLedger.recent.some(x=>x.traceId===active.traceId&&x.stage==='CONFIRMED'),true);
 }finally{
  if(app)await app.stop();
  rmSync(dir,{recursive:true,force:true});
 }
});
