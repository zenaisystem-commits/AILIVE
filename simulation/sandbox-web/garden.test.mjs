import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createSandboxServer} from './server.mjs';
import {prepareGardenAction,applyGardenEvent,validateGarden,GARDEN_GROWTH_MINUTES,GARDEN_YIELD,GARDEN_WORK_MINUTES} from '../dist/core/domain-garden.js';
import {authorizeDomain} from '../dist/core/domain-v2.js';
const PLOTS=[{id:'y-garden-1',x:16,y:39,contextId:'park'},{id:'y-garden-2',x:63,y:39,contextId:'park'}];
function state(){return {version:15,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId:'park'}},
 scheduler:{agents:{lea:{transit:null}}},localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:16,y:39},goal:null}}},
 life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe'},residents:{lea:{hungerBase:50,atMinute:480,inventory:{bread:0,apple:0}}},supply:{task:null}}};}
function perform(s,a){const e=prepareGardenAction(s,a);applyGardenEvent(s,e.type,e.payload);s.version++;validateGarden(s);return e;}
const as=(type,other={})=>({type,actorId:'lea',...other});
function doWork(s,phase){
 // Arrival alone does not count. First site observation starts the work.
 perform(s,as('GARDEN_STEP'));
 for(let m=0;m<GARDEN_WORK_MINUTES[phase];m++){
  s.simMinute++;
  perform(s,as('GARDEN_STEP'));
 }
}
test('bounded seeds -> planting -> tending -> 48h growth -> physical harvest -> kitchen vegetables -> actual food',()=>{
 const s=state();
 perform(s,{type:'GARDEN_OPEN',actorId:'world',plots:PLOTS});
 assert.equal(s.garden.initialSeeds,6);
 perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id}));
 assert.throws(()=>perform(s,as('GARDEN_EAT')),/GARDEN_MEAL_UNAVAILABLE/);
 perform(s,as('GARDEN_STEP'));assert.equal(s.garden.seeds,6,'Presence is not planting');
 assert.equal(s.garden.job.workedMinutes,0);
 assert.throws(()=>perform(s,as('GARDEN_STEP')),/GARDEN_DUPLICATE_WORK_MINUTE/);
 for(let m=0;m<GARDEN_WORK_MINUTES.PLANT;m++){s.simMinute++;perform(s,as('GARDEN_STEP'));}
 assert.equal(s.garden.seeds,5);
 assert.throws(()=>perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id})),/GARDEN_WORK_NOT_READY/);
 s.simMinute+=30;
 perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id}));
 doWork(s,'TEND');
 s.simMinute+=GARDEN_GROWTH_MINUTES-31-GARDEN_WORK_MINUTES.TEND;
 // This focused domain fixture skips two days without simulating meals. Reset
 // its synthetic hunger clock rather than misclassifying a starving worker.
 s.life.residents.lea.hungerBase=50;s.life.residents.lea.atMinute=s.simMinute;
 assert.throws(()=>perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id})),/GARDEN_WORK_NOT_READY/);
 s.simMinute++;
 perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id}));
 doWork(s,'HARVEST');
 assert.equal(s.garden.harvested,GARDEN_YIELD);
 assert.equal(s.garden.stored,0,'Picked vegetables are still carried, not teleported to kitchen');
 assert.equal(s.garden.job.phase,'DELIVER');
 assert.throws(()=>perform(s,as('GARDEN_STEP')),/GARDEN_DELIVERY_NOT_AT_KITCHEN/);
 s.localSpace.positions.lea.tile={x:25,y:5};s.people.lea.contextId='cafe';
 perform(s,as('GARDEN_STEP'));
 assert.equal(s.garden.stored,GARDEN_YIELD);
 assert.equal(s.garden.job,null);
 // The garden remains elective while hunger is low. Create a hungry eater
 // only after the harvest has been genuinely stored and the job completed.
 s.life.residents.lea.hungerBase=95;s.life.residents.lea.atMinute=s.simMinute;
 const oldHunger=95;
 perform(s,as('GARDEN_EAT'));
 assert.equal(s.garden.stored,GARDEN_YIELD-1);
 assert.equal(s.garden.consumed,1);
 assert.ok(s.life.residents.lea.hungerBase<oldHunger);
 assert.equal(s.garden.stored+s.garden.consumed,s.garden.harvested);
});
test('no phantom harvest, job duplication, late cancellation of carried produce or early growth',()=>{
 const s=state();perform(s,{type:'GARDEN_OPEN',actorId:'world',plots:PLOTS});
 assert.throws(()=>perform(s,as('GARDEN_STEP')),/GARDEN_JOB_UNAVAILABLE/);
 assert.throws(()=>authorizeDomain(s,{type:'GARDEN_OPEN',actorId:'world',plots:PLOTS},'npc'),e=>e.code==='POLICY_DENIED');
 perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[1].id}));
 assert.throws(()=>perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id})),/GARDEN_ASSIGN_UNAVAILABLE/);
 assert.throws(()=>perform(s,as('GARDEN_RELEASE')), /GARDEN_RELEASE_NOT_DUE/);
 s.simMinute+=180;perform(s,as('GARDEN_RELEASE'));
 assert.equal(s.garden.seeds,6);
 assert.equal(s.garden.harvested,0);
});
test('garden opens in the same persisted world and is available through read-only API',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-garden-'));const databaseFile=join(dir,'world.sqlite');
 let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:'garden-test-token-123456789'});let port=await app.start();
  const before=app.world.snapshot({after:0,limit:1});
  assert.equal(before.worldId,'ai-living-world-main');
  assert.deepEqual(app.world.gardenState().plots.map(p=>p.id),PLOTS.map(p=>p.id));
  const response=await fetch(`http://127.0.0.1:${port}/api/life/garden`,{headers:{Authorization:'Bearer garden-test-token-123456789'}});
  assert.equal(response.status,200);assert.equal((await response.json()).garden.seeds,6);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:'garden-test-token-123456789'});port=await app.start();
  assert.equal(app.world.snapshot({after:0,limit:1}).worldVersion,before.worldVersion,'Must not reset or reopen the garden');
  assert.equal(app.world.gardenState().openedAt,480);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('gardening counts verified working minutes, never arrival, walking or skipped time',()=>{
 const s=state();perform(s,{type:'GARDEN_OPEN',actorId:'world',plots:PLOTS});
 perform(s,as('GARDEN_ASSIGN',{plotId:PLOTS[0].id}));
 // Arrived and standing there: assignment and first observation do not plant.
 perform(s,as('GARDEN_STEP'));
 assert.equal(s.garden.seeds,6);assert.equal(s.garden.job.workedMinutes,0);
 // A time jump may not grant phantom work minutes.
 s.simMinute+=100;perform(s,as('GARDEN_STEP'));
 assert.equal(s.garden.job.workedMinutes,0);
 // Walking away interrupts evidence, even if the job was accepted.
 s.localSpace.positions.lea.tile={x:30,y:35};s.simMinute++;
 assert.throws(()=>perform(s,as('GARDEN_STEP')),/GARDEN_NOT_AT_PLOT/);
 s.localSpace.positions.lea.tile={x:16,y:39};s.simMinute++;
 perform(s,as('GARDEN_STEP'));assert.equal(s.garden.job.workedMinutes,0);
 for(let m=0;m<GARDEN_WORK_MINUTES.PLANT-1;m++){s.simMinute++;perform(s,as('GARDEN_STEP'));}
 assert.equal(s.garden.seeds,6,'9 verified minutes do not plant');
 s.simMinute++;perform(s,as('GARDEN_STEP'));
 assert.equal(s.garden.seeds,5);assert.equal(s.garden.plots[0].plantedAt,s.simMinute);
});
