import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {taskInterruption} from './task-interruption.mjs';
import {dispatchLivelihood} from './livelihood-policy.mjs';
import {dispatchGarden} from './garden-policy.mjs';
import {dispatchFoodSupply} from './food-supply-policy.mjs';
import {dispatchResidentFood} from './resident-food-policy.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {createSandboxServer} from './server.mjs';
import {prepareGardenAction,applyGardenEvent,validateGarden} from '../dist/core/domain-garden.js';
import {prepareLifeAction,applyLifeEvent,lifeHunger} from '../dist/core/domain-life.js';

const TOKEN='work-pause-regression-2026';
const person='lea';
const plot={id:'y-garden-1',x:16,y:39,contextId:'park'};

function gardenFixture(){
 const state={version:12,simMinute:480,people:{[person]:{id:person,kind:'NPC',contextId:'park'}},
  scheduler:{enabled:true,nextTaskId:1,agents:{[person]:{transit:null,activity:'WAIT'}}},
  localSpace:{config:{schemaVersion:9,blocked:[],zones:[{x:1,y:34,w:78,h:10,contextId:'park'}]},
   positions:{[person]:{tile:{x:16,y:39},goal:null,contextId:'park'}}},
  life:{schemaVersion:2,fridge:{x:30,y:5,contextId:'cafe',stock:{bread:0,apple:0}},
   residents:{[person]:{hungerBase:50,atMinute:480,inventory:{bread:1,apple:0}}},
   supply:{task:null},history:[],consumed:{bread:0,apple:0}},garden:null};
 const records=[];
 const submit=action=>{
  const isGarden=action.type.startsWith('GARDEN_');
  const event=isGarden?prepareGardenAction(state,action):prepareLifeAction(state,action);
  if(isGarden)applyGardenEvent(state,event.type,event.payload);
  else applyLifeEvent(state,event.type,event.payload);
  state.version++;records.push(event);return event;
 };
 submit({type:'GARDEN_OPEN',actorId:'world',plots:[plot,{id:'y-garden-2',x:63,y:39,contextId:'park'}]});
 submit({type:'GARDEN_ASSIGN',actorId:person,plotId:plot.id});
 submit({type:'GARDEN_STEP',actorId:person});
 for(let i=0;i<3;i++){state.simMinute++;submit({type:'GARDEN_STEP',actorId:person});}
 assert.equal(state.garden.job.workedMinutes,3);
 const world={frame:()=>({worldVersion:state.version,simMinute:state.simMinute,localDoors:{},
   residents:[{id:person,localTile:{x:16,y:39},localGoal:null,transit:null,contextId:'park'}]}),
  gardenState:()=>structuredClone(state.garden),
  livelihoodState:()=>null,waterState:()=>null,
  careState:()=>({needs:{[person]:{bladder:20,hygiene:60}}}),
  lifeState:()=>structuredClone({...state.life,simMinute:state.simMinute,hunger:{[person]:lifeHunger(state,person)}}),
  npc:()=>({submit:({action})=>submit(action)})};
 return {state,world,submit,records};
}

test('garden break keeps verified minutes, an actual meal frees the actor, and work resumes',()=>{
 const {state,world,records}=gardenFixture();
 state.life.residents.lea.hungerBase=80;
 const before=records.length;
 assert.equal(taskInterruption(world,person),'FOOD');
 dispatchGarden(world,HOUSE_LAYOUT);
 assert.equal(records.length,before,'no release or work while a meal is urgent');
 dispatchResidentFood(world,HOUSE_LAYOUT);
 assert.equal(records.at(-1).payload.entry.kind,'EAT');
 assert.equal(state.life.residents.lea.inventory.bread,0);
 assert.equal(state.garden.job.workedMinutes,3);
 assert.equal(taskInterruption(world,person),null);
 state.simMinute+=4; // an absent observer must not backfill any work time
 dispatchGarden(world,HOUSE_LAYOUT);
 assert.equal(state.garden.job.workedMinutes,3,'first observation after interruption does not credit elapsed minutes');
 state.simMinute++;
 dispatchGarden(world,HOUSE_LAYOUT);
 assert.equal(state.garden.job.workedMinutes,4);
 validateGarden(state);
});

test('paid work yields for food/care without cancelling an already credited commission',()=>{
 const changes=[];
 let hunger=83,bladder=90;
 const world={frame:()=>({simMinute:510,worldVersion:100,residents:[{id:'sarah',contextId:'work',localTile:{x:72,y:7},localGoal:null,transit:null}]}),
  livelihoodState:()=>({active:{id:'commission-11',actorId:'sarah',acceptedAt:480,lastCreditedAt:505,creditedMinutes:7}}),
  householdState:()=>({balanceCents:60000}),
  lifeState:()=>({hunger:{sarah:hunger},supply:{task:null}}),
  gardenState:()=>({job:null}),waterState:()=>null,
  careState:()=>({needs:{sarah:{bladder,hygiene:60}}}),
  livelihoodControl:({action})=>changes.push(action)};
 dispatchLivelihood(world,HOUSE_LAYOUT);
 assert.deepEqual(changes,[{type:'LIVELIHOOD_OBSERVE_V2'}],
  'at an already reached desk, brief noncritical needs do not erase a short work session');
 hunger=90;
 dispatchLivelihood(world,HOUSE_LAYOUT);
 assert.equal(changes.length,1,'critical hunger pauses without cancellation');
 hunger=40;bladder=92;
 dispatchLivelihood(world,HOUSE_LAYOUT);
 assert.equal(changes.length,1,'critical bladder pauses without cancellation');
 bladder=20;
 dispatchLivelihood(world,HOUSE_LAYOUT);
 assert.deepEqual(changes,[{type:'LIVELIHOOD_OBSERVE_V2'},{type:'LIVELIHOOD_OBSERVE_V2'}]);
});

test('a carrier still delivers the last food when there is nothing to eat yet',()=>{
 for(const kind of ['DEPOT','GARDEN']){
  const actions=[];
  const needs={lea:{bladder:20,hygiene:60}};
  let stock=0;
  const actor={id:'lea',contextId:'cafe',localTile:{x:37,y:5},localGoal:null,transit:null};
  const life={schemaVersion:2,simMinute:600,hunger:{lea:95},
   fridge:{x:38,y:5,contextId:'cafe',stock:{bread:stock,apple:0}},
   residents:{lea:{inventory:{bread:0,apple:0}}},
   supply:{task:kind==='DEPOT'?{actorId:'lea',food:'bread',phase:'DELIVER',quantity:4,pickedAt:590,startedAt:510}:null,
     depot:{x:12,y:36,contextId:'park'}}};
  const garden={job:kind==='GARDEN'?{actorId:'lea',plotId:'y-garden-1',phase:'DELIVER',
    assignedAt:550,observedAt:null,workedMinutes:0,carried:4}:null,
   stored:0,plots:[{id:'y-garden-1',x:16,y:39,contextId:'park'}]};
  const world={frame:()=>({worldVersion:50,simMinute:600,residents:[actor],localDoors:{}}),
   lifeState:()=>life,gardenState:()=>garden,careState:()=>({needs}),waterState:()=>null,
   livelihoodState:()=>null,npc:()=>({submit:({action})=>actions.push(action)})};
  const dispatch=kind==='DEPOT'?dispatchFoodSupply:dispatchGarden;
  dispatch(world,HOUSE_LAYOUT);
  assert.deepEqual(actions.map(a=>a.type),[kind==='DEPOT'?'LIFE_SUPPLY_DEPOSIT':'GARDEN_STEP']);
  actions.length=0;
  life.fridge.stock.bread=1; // A real meal is now available: a short break is allowed.
  dispatch(world,HOUSE_LAYOUT);
  assert.deepEqual(actions,[]);
  assert.equal(kind==='DEPOT'?life.supply.task.quantity:garden.job.carried,4,
   'the policy must not create, discard or duplicate carried food');
 }
});

test('existing world journal reopens unchanged after a real paused worker eats', {timeout:60_000},async()=>{
 const folder=mkdtempSync(join(tmpdir(),'alw-task-break-'));
 const databaseFile=join(folder,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
  const version=app.world.frame().worldVersion;
  // This simulates an already assigned job when an urgent need arises; the
  // domain itself authorizes the assignment, not a fabricated task projection.
  app.world.npc('jonas').submit({idempotencyKey:'task-break-test-accept-jonas',expectedVersion:version,
   action:{type:'LIVELIHOOD_ACCEPT',actorId:'jonas'}});
  assert.equal(app.world.lifeState().hunger.jonas,78);
  const activeId=app.world.livelihoodState().active.id;
  const port=await app.start();
  const res=await fetch(`http://127.0.0.1:${port}/api/advance`,{method:'POST',
   headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
   body:JSON.stringify({minutes:60,expectedVersion:app.world.frame().worldVersion})});
  assert.equal(res.status,200,await res.text());
  assert.equal(app.world.livelihoodState().active?.id,activeId,
   'urgent hunger should not erase the assigned commission');
  assert.equal(app.world.lifeState().history.some(e=>e.kind==='EAT'&&e.actorId==='jonas'),true,
   'the occupied actor must still complete a real meal');
  assert.equal(app.world.livelihoodState().earnedCents,0,'a paused task must not invent pay');
  const proof=app.world.verify();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17});
  assert.equal(app.world.livelihoodState().active?.id,activeId);
  assert.deepEqual(app.world.verify(),proof);
 }finally{if(app)await app.stop();rmSync(folder,{recursive:true,force:true});}
});
