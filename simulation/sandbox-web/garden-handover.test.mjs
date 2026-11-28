import test from 'node:test';
import assert from 'node:assert/strict';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {prepareGardenAction,applyGardenEvent,validateGarden,GARDEN_YIELD,GARDEN_GROWTH_MINUTES} from '../dist/core/domain-garden.js';
import {dispatchGarden} from './garden-policy.mjs';
import {dispatchResidentFood} from './resident-food-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {prepareLocalAction,applyLocalChange} from '../dist/core/domain-local-space.js';
import {lifeHunger,prepareLifeAction,applyLifeEvent} from '../dist/core/domain-life.js';
import {createLivingCore} from '../index.mjs';

const PLOTS=[{id:'y-garden-1',x:16,y:39,contextId:'park'},{id:'y-garden-2',x:63,y:39,contextId:'park'}];

function createFixture({leaHunger=50,timHunger=40,leaPos={x:16,y:39},timPos={x:17,y:39},contextId='park',simMinute=480}={}){
  const {HOUSE_LAYOUT:layout,makeHouseLocalSpaceConfig}=houseLayout('P07');
  const fridge=layout.points.find(point=>point.id==='house-pantry');
  const config=makeHouseLocalSpaceConfig();
  const state={
    version:42,simMinute,
    people:{
      lea:{id:'lea',kind:'NPC',contextId},
      tim:{id:'tim',kind:'NPC',contextId}
    },
    queue:[],
    scheduler:{enabled:true,nextTaskId:1,processedTasks:0,agents:{
      lea:{transit:null,contextId},
      tim:{transit:null,contextId}
    }},
    localSpace:{config,doors:Object.fromEntries(config.doors.map(door=>[door.id,true])),
      positions:{
        lea:{tile:leaPos,goal:null,contextId},
        tim:{tile:timPos,goal:null,contextId}
      },
      navigationFailures:{lea:[],tim:[]}
    },
    garden:null,
    life:{
      schemaVersion:2,
      fridge:{...fridge,stock:{bread:2,apple:2}},
      supply:{task:null},
      history:[],
      consumed:{bread:0,apple:0},
      residents:{
        lea:{hungerBase:leaHunger,atMinute:simMinute,inventory:{bread:1,apple:0}},
        tim:{hungerBase:timHunger,atMinute:simMinute,inventory:{bread:0,apple:0}}
      }
    }
  };

  const actions=[];
  const perform=(action)=>{
    actions.push(action);
    let event;
    if(action.type.startsWith('GARDEN_')){
      event=prepareGardenAction(state,action);
      applyGardenEvent(state,event.type,event.payload);
    }else if(action.type==='MOVE_LOCAL'){
      event=prepareLocalAction(state,action);
      applyLocalChange(state,event.type,event.payload);
    }else{
      event=prepareLifeAction(state,action);
      applyLifeEvent(state,event.type,event.payload);
    }
    state.version++;
    validateGarden(state);
    return event;
  };

  const world={
    frame:()=>({worldVersion:state.version,localDoors:state.localSpace.doors,
      residents:Object.entries(state.localSpace.positions).map(([id,p])=>
        ({id,localTile:p.tile,localGoal:p.goal,transit:null,contextId:p.contextId}))}),
    gardenState:()=>structuredClone(state.garden),
    lifeState:()=>structuredClone({...state.life,simMinute:state.simMinute,
      hunger:Object.fromEntries(Object.keys(state.people).map(id=>[id,lifeHunger(state,id)]))}),
    careState:()=>({needs:{lea:{bladder:0,hygiene:100},tim:{bladder:0,hygiene:100}}}),
    waterState:()=>null,
    livelihoodState:()=>null,
    npc:(id)=>({
      submit:({action})=>{
        return perform({actorId:id,...action});
      },
      relationshipTo:()=>({score:50})
    })
  };

  return {state,world,layout,perform,actions};
}

function advanceToHarvest(state,perform){
  if(!state.garden)perform({type:'GARDEN_OPEN',actorId:'world',plots:PLOTS});
  if(!state.garden.job)perform({type:'GARDEN_ASSIGN',actorId:'lea',plotId:PLOTS[0].id});
  // Plant
  if(state.garden.plots[0].plantedAt===null){
    perform({type:'GARDEN_STEP',actorId:'lea'});
    for(let i=0;i<10;i++){state.simMinute++;perform({type:'GARDEN_STEP',actorId:'lea'});}
    assert.equal(state.garden.plots[0].plantedAt,state.simMinute);
  }

  // Tend
  state.simMinute+=30;
  perform({type:'GARDEN_ASSIGN',actorId:'lea',plotId:PLOTS[0].id});
  perform({type:'GARDEN_STEP',actorId:'lea'});
  for(let i=0;i<5;i++){state.simMinute++;perform({type:'GARDEN_STEP',actorId:'lea'});}
  assert.equal(state.garden.plots[0].tendedAt,state.simMinute);

  // Growth (48 hours)
  state.simMinute+=GARDEN_GROWTH_MINUTES;
  state.life.residents.lea.atMinute=state.simMinute;
  state.life.residents.tim.atMinute=state.simMinute;

  // Harvest
  perform({type:'GARDEN_ASSIGN',actorId:'lea',plotId:PLOTS[0].id});
  perform({type:'GARDEN_STEP',actorId:'lea'});
  for(let i=0;i<12;i++){state.simMinute++;perform({type:'GARDEN_STEP',actorId:'lea'});}
  assert.equal(state.garden.job.phase,'DELIVER');
  assert.equal(state.garden.job.carried,GARDEN_YIELD);
  assert.equal(state.garden.job.actorId,'lea');
}

test('GARDEN_HANDOVER: a hungry carrier hands over 4 carried vegetables to an adjacent partner', ()=>{
  const {state,perform}=createFixture({leaHunger:50,timHunger:30});
  advanceToHarvest(state,perform);

  // Lea's hunger escalates to urgent threshold
  state.life.residents.lea.hungerBase=FOOD_POLICY_THRESHOLD_V1;

  // Lea hands over to Tim who is standing next to her
  const ev=perform({type:'GARDEN_HANDOVER',actorId:'lea',recipientId:'tim'});
  assert.equal(ev.type,'GardenChangedV1');
  assert.equal(ev.payload.record.type,'HANDOVER');
  assert.equal(ev.payload.record.quantity,4);

  // Assert job ownership transferred seamlessly
  assert.equal(state.garden.job.actorId,'tim');
  assert.equal(state.garden.job.phase,'DELIVER');
  assert.equal(state.garden.job.carried,4);

  // Conservation invariant: 0 stored + 0 consumed + 4 carried === 4 harvested
  assert.equal(state.garden.stored+state.garden.consumed+state.garden.job.carried,state.garden.harvested);
  validateGarden(state);

  // Tim delivers harvest to kitchen fridge
  state.localSpace.positions.tim.tile={x:state.life.fridge.x,y:state.life.fridge.y};
  state.people.tim.contextId=state.life.fridge.contextId;
  perform({type:'GARDEN_STEP',actorId:'tim'});

  assert.equal(state.garden.stored,4);
  assert.equal(state.garden.job,null);
  assert.equal(state.garden.harvested,4);
  validateGarden(state);
});

test('GARDEN_RELEASE during DELIVER: delivery interruption preserves carried produce in stock', ()=>{
  const {state,perform}=createFixture({leaHunger:50,timHunger:40});
  advanceToHarvest(state,perform);

  // Lea becomes urgently hungry while carrying harvest alone
  state.life.residents.lea.hungerBase=FOOD_POLICY_THRESHOLD_V1;

  const ev=perform({type:'GARDEN_RELEASE',actorId:'lea'});
  assert.equal(ev.type,'GardenChangedV1');
  assert.equal(ev.payload.record.type,'RELEASED');
  assert.equal(ev.payload.record.quantity,4);

  // Job is not deleted: actorId is unassigned, carried remains 4
  assert.equal(state.garden.job.actorId,null);
  assert.equal(state.garden.job.phase,'DELIVER');
  assert.equal(state.garden.job.carried,4);
  assert.equal(state.garden.stored,0);
  assert.equal(state.garden.harvested,4);

  // Invariant strictly holds: 0 + 0 + 4 === 4
  assert.equal(state.garden.stored+state.garden.consumed+state.garden.job.carried,state.garden.harvested);
  validateGarden(state);

  // Lea eats her owned bread now that she is no longer carrying
  perform({type:'LIFE_EAT',actorId:'lea',food:'bread',receiptId:'food-lea-bread-1'});
  assert.equal(state.life.residents.lea.inventory.bread,0);
  assert.ok(lifeHunger(state,'lea')<FOOD_POLICY_THRESHOLD_V1);

  // Later, Tim is assigned to resume and deliver the carried produce
  perform({type:'GARDEN_ASSIGN',actorId:'tim',plotId:PLOTS[0].id});
  assert.equal(state.garden.job.actorId,'tim');
  assert.equal(state.garden.job.phase,'DELIVER');
  assert.equal(state.garden.job.carried,4);

  // Tim delivers to kitchen fridge
  state.localSpace.positions.tim.tile={x:state.life.fridge.x,y:state.life.fridge.y};
  state.people.tim.contextId=state.life.fridge.contextId;
  perform({type:'GARDEN_STEP',actorId:'tim'});

  assert.equal(state.garden.stored,4);
  assert.equal(state.garden.job,null);
  assert.equal(state.garden.harvested,4);
  validateGarden(state);
});

test('GARDEN_HANDOVER validation: rejects invalid attempts', ()=>{
  const {state,perform}=createFixture({leaHunger:50,timHunger:40});
  perform({type:'GARDEN_OPEN',actorId:'world',plots:PLOTS});
  perform({type:'GARDEN_ASSIGN',actorId:'lea',plotId:PLOTS[0].id});

  // 1. Handover during PLANT phase -> rejected
  assert.throws(()=>perform({type:'GARDEN_HANDOVER',actorId:'lea',recipientId:'tim'}),
    /GARDEN_HANDOVER_UNAVAILABLE/);

  // Fast forward to harvest
  advanceToHarvest(state,perform);

  // 2. Handover to self -> rejected
  assert.throws(()=>perform({type:'GARDEN_HANDOVER',actorId:'lea',recipientId:'lea'}),
    /GARDEN_HANDOVER_UNAVAILABLE/);

  // 3. Handover to starving recipient -> rejected
  state.life.residents.tim.hungerBase=FOOD_POLICY_THRESHOLD_V1;
  assert.throws(()=>perform({type:'GARDEN_HANDOVER',actorId:'lea',recipientId:'tim'}),
    /GARDEN_HANDOVER_UNAVAILABLE/);
  state.life.residents.tim.hungerBase=40;

  // 4. Handover when not standing together -> rejected
  state.localSpace.positions.tim.tile={x:50,y:20};
  assert.throws(()=>perform({type:'GARDEN_HANDOVER',actorId:'lea',recipientId:'tim'}),
    /GARDEN_HANDOVER_NOT_TOGETHER/);
});

test('Policy integration: dispatchGarden triggers handover when partner is adjacent', ()=>{
  const simMinute=3360;
  const {world,state,layout,actions}=createFixture({
    leaHunger:FOOD_POLICY_THRESHOLD_V1,
    timHunger:30,
    leaPos:{x:16,y:39},
    timPos:{x:17,y:39},
    simMinute
  });

  // Setup state with Lea carrying harvest
  state.garden={
    schemaVersion:1,openedAt:480,initialSeeds:6,seeds:5,
    harvested:4,stored:0,consumed:0,records:[
      {id:'garden-1',type:'PLANTED',actorId:'lea',plotId:'y-garden-1',minute:480,quantity:1},
      {id:'garden-2',type:'PICKED',actorId:'lea',plotId:'y-garden-1',minute:3360,quantity:4}
    ],
    plots:[
      {id:'y-garden-1',x:16,y:39,contextId:'park',plantedAt:null,tendedAt:null,harvested:1},
      {id:'y-garden-2',x:63,y:39,contextId:'park',plantedAt:null,tendedAt:null,harvested:0}
    ],
    job:{actorId:'lea',plotId:'y-garden-1',phase:'DELIVER',assignedAt:3360,carried:4,workedMinutes:0,observedAt:null}
  };

  dispatchGarden(world,layout);

  const handoverAction=actions.find(a=>a.type==='GARDEN_HANDOVER');
  assert.ok(handoverAction,'dispatchGarden must initiate handover to adjacent partner');
  assert.equal(handoverAction.actorId,'lea');
  assert.equal(handoverAction.recipientId,'tim');
  assert.equal(state.garden.job.actorId,'tim');
  assert.equal(state.garden.job.carried,4);

  // Now Lea is no longer occupied and can immediately be fed by dispatchResidentFood
  actions.length=0;
  dispatchResidentFood(world,layout);
  const eatAction=actions.find(a=>a.type==='LIFE_EAT'||a.type==='MOVE_LOCAL'||a.type==='GARDEN_EAT');
  assert.ok(eatAction,'Relieved resident must immediately be able to seek food');
  assert.equal(eatAction.type,'LIFE_EAT');
});

test('Replay determinism: SQLite world with garden domain passes w.verify()', async ()=>{
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const {makeHouseSeed}=await import('./house-fixture.mjs');

  const dir=mkdtempSync(join(tmpdir(),'alw-handover-replay-'));
  const databaseFile=join(dir,'world.sqlite');
  const core=createLivingCore({databaseFile});
  try{
    const seed=makeHouseSeed(17);
    const w=core.createWorld(seed);
    const v=()=>w.frame().worldVersion;

    w.openCare({idempotencyKey:'house-care-initialize',expectedVersion:v()});
    w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:v()});
    w.gardenControl({idempotencyKey:'garden-control-open-initialize',expectedVersion:v(),action:{type:'GARDEN_OPEN',plots:PLOTS}});

    const proofBefore=w.verify();
    assert.ok(proofBefore.stateHash);
    assert.equal(proofBefore.version,w.frame().worldVersion);
  }finally{
    core.close();
    rmSync(dir,{recursive:true,force:true});
  }
});
