import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {prepareGardenAction,applyGardenEvent} from '../dist/core/domain-garden.js';
import {dispatchResidentFood} from './resident-food-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {prepareLocalAction,applyLocalChange,nextLocalStep} from '../dist/core/domain-local-space.js';
import {lifeHunger,prepareLifeAction,applyLifeEvent} from '../dist/core/domain-life.js';

const TOKEN='garden-food-priority-test-token';

const mealCases=[
  {name:'at the meal threshold',hunger:65,expectedHunger:37},
  {name:'below the urgent food threshold',hunger:77,expectedHunger:49},
  {name:'at the urgent food threshold',hunger:78,expectedHunger:50},
  {name:'with critical hunger',hunger:95,expectedHunger:67},
  {name:'below the meal threshold',hunger:64},
  {name:'with an empty store',hunger:95,stored:0},
  {name:'away from the kitchen store below the travel threshold',hunger:77,pointId:'house-table'},
  {name:'with an urgent care need',hunger:95,bladder:85}
];

function mealWorld({layoutId='P07',hunger=95,stored=1,pointId='house-pantry',bladder=0,job=null,
  inventory={bread:0,apple:0},stock={bread:0,apple:0}}={}){
  const {HOUSE_LAYOUT:layout,makeHouseLocalSpaceConfig}=houseLayout(layoutId);
  const fridge=layout.points.find(point=>point.id==='house-pantry');
  const config=makeHouseLocalSpaceConfig();
  const {x,y,contextId}=config.autonomy.landmarks.find(point=>point.id===pointId);
  const state={version:42,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId}},queue:[],
    scheduler:{enabled:true,nextTaskId:1,processedTasks:0,agents:{lea:{transit:null,contextId}}},
    localSpace:{config,doors:Object.fromEntries(config.doors.map(door=>[door.id,true])),
      positions:{lea:{tile:{x,y},goal:null,contextId}},navigationFailures:{lea:[]}},
    garden:{job,stored,consumed:0,plots:[],records:[]},
    life:{schemaVersion:2,fridge:{...fridge,stock},supply:{task:null},history:[],consumed:{bread:0,apple:0},
      residents:{lea:{hungerBase:hunger,atMinute:480,inventory}}}};
  const actions=[];
  const world={
    frame:()=>({worldVersion:state.version,localDoors:state.localSpace.doors,
      residents:Object.entries(state.localSpace.positions).map(([id,p])=>
        ({id,localTile:p.tile,localGoal:p.goal,transit:null,contextId:p.contextId}))}),
    gardenState:()=>structuredClone(state.garden),
    lifeState:()=>structuredClone({...state.life,simMinute:state.simMinute,
      hunger:Object.fromEntries(Object.keys(state.people).map(id=>[id,lifeHunger(state,id)]))}),
    careState:()=>({needs:{lea:{bladder,hygiene:100}}}),
    waterState:()=>null,
    livelihoodState:()=>null,
    npc:()=>({submit:({action})=>{
      actions.push(action);
      if(action.type==='MOVE_LOCAL'){
        const event=prepareLocalAction(state,action);
        applyLocalChange(state,event.type,event.payload);
      }else if(['GARDEN_EAT','GARDEN_COOK_EAT'].includes(action.type)){
        const event=prepareGardenAction(state,action);
        applyGardenEvent(state,event.type,event.payload);
      }else{
        const event=prepareLifeAction(state,action);
        applyLifeEvent(state,event.type,event.payload);
      }
      state.version++;
      return {ok:true}; // Real npc.submit returns a receipt after a committed domain action.
    }})
  };
  return {state,world,layout,actions};
}

for(const options of mealCases){
  test(`stored vegetables: ${options.name}`,()=>{
    const {hunger,stored=1,expectedHunger}=options;
    const {world,state,layout,actions}=mealWorld(options);
    dispatchResidentFood(world,layout);

    const ate=expectedHunger!==undefined;
    assert.deepEqual(actions,ate?[{type:'GARDEN_EAT',actorId:'lea'}]:[]);
    assert.equal(state.garden.stored,ate?stored-1:stored);
    assert.equal(state.garden.consumed,ate?1:0);
    assert.deepEqual(state.garden.records.map(({type,actorId,quantity})=>({type,actorId,quantity})),
      ate?[{type:'ATE',actorId:'lea',quantity:1}]:[]);
    assert.equal(state.life.residents.lea.hungerBase,expectedHunger??hunger);
  });
}

test('an active garden job does not prevent another resident from reaching and eating stored produce',()=>{
  for(const layoutId of ['P06','P07']){
    const job={actorId:'tim',phase:'TEND'};
    const {world,state,layout,actions}=mealWorld({layoutId,pointId:'house-front-door',job});
    dispatchResidentFood(world,layout);
    assert.equal(actions[0]?.type,'MOVE_LOCAL',layoutId);
    assert.equal(state.garden.stored,1);
    assert.equal(state.garden.consumed,0);
    assert.deepEqual(state.garden.job,job);

    for(let step=0;state.queue.length && step<80;step++){
      const event=nextLocalStep(state);
      applyLocalChange(state,event.type,event.payload);
      state.version++;
    }
    assert.equal(state.queue.length,0,'the path must reach the kitchen');
    assert.equal(state.people.lea.contextId,state.life.fridge.contextId);
    const hungerAtArrival=lifeHunger(state,'lea');

    dispatchResidentFood(world,layout);
    assert.deepEqual(actions.map(action=>action.type),['MOVE_LOCAL','GARDEN_EAT']);
    assert.equal(state.garden.stored,0);
    assert.equal(state.garden.consumed,1);
    assert.equal(state.garden.records[0]?.actorId,'lea');
    assert.equal(lifeHunger(state,'lea'),hungerAtArrival-28);
    assert.deepEqual(state.garden.job,job);
  }
});

test('owned food avoids an unnecessary trip to the garden store',()=>{
  const {world,state,layout,actions}=mealWorld({pointId:'house-front-door',inventory:{bread:1,apple:0}});
  dispatchResidentFood(world,layout);
  assert.deepEqual(actions.map(action=>action.type),['LIFE_EAT']);
  assert.equal(state.garden.stored,1);
  assert.equal(state.life.consumed.bread,1);
});

test('a resident behind a closed door cannot consume stored vegetables remotely',()=>{
  const {world,state,layout,actions}=mealWorld({pointId:'home-bed-lea'});
  const bedroom=layout.privateRooms.find(room=>room.residentId==='lea');
  state.localSpace.doors[bedroom.doorId]=false;
  dispatchResidentFood(world,layout);
  assert.deepEqual(actions,[]);
  assert.equal(state.garden.stored,1);
  assert.equal(lifeHunger(state,'lea'),95);
});

test('two hungry residents recheck the last portion before either can eat it twice',()=>{
  const {world,state,layout,actions}=mealWorld();
  const {x,y,contextId}=state.life.fridge;
  state.people.mia={id:'mia',kind:'NPC',contextId};
  state.scheduler.agents.mia={transit:null,contextId};
  state.localSpace.positions.mia={tile:{x:x+1,y},goal:null,contextId};
  state.life.residents.mia=structuredClone(state.life.residents.lea);

  dispatchResidentFood(world,layout);
  assert.deepEqual(actions,[{type:'GARDEN_EAT',actorId:'lea'}]);
  assert.equal(state.garden.stored,0);
  assert.equal(state.garden.consumed,1);
  assert.equal(lifeHunger(state,'mia'),95);
});

test('seed 73: urgent hunger is not sidelined by a new garden assignment',async()=>{
  const app=createSandboxServer({port:0,token:TOKEN,seed:73});
  try{
    const start=app.world.lifeState();
    assert.ok(start.hunger.nora>=FOOD_POLICY_THRESHOLD_V1,'Fixture must reproduce Nora’s critical hunger');
    const port=await app.start();
    const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
      method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
      body:JSON.stringify({minutes:1,expectedVersion:app.world.frame().worldVersion})
    });
    assert.equal(response.status,200,await response.text());
    const job=app.world.gardenState().job;
    assert.ok(!job||app.world.lifeState().hunger[job.actorId]<FOOD_POLICY_THRESHOLD_V1,
      'A resident urgently needing food must not be assigned an elective garden task');
  }finally{await app.stop();}
});

test('an already assigned gardener can release the job on urgent hunger before 180 minutes',()=>{
  const state={version:15,simMinute:480,people:{lea:{id:'lea',kind:'NPC',contextId:'park'}},
    scheduler:{agents:{lea:{transit:null}}},
    localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},
      positions:{lea:{tile:{x:16,y:39},goal:null}}},
    life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe'},residents:{lea:{hungerBase:50,atMinute:480,inventory:{bread:0,apple:0}}},supply:{task:null}}};
  const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park'},{id:'y-garden-2',x:63,y:39,contextId:'park'}];
  let e=prepareGardenAction(state,{type:'GARDEN_OPEN',actorId:'world',plots});
  applyGardenEvent(state,e.type,e.payload);
  e=prepareGardenAction(state,{type:'GARDEN_ASSIGN',actorId:'lea',plotId:'y-garden-1'});
  applyGardenEvent(state,e.type,e.payload);
  state.simMinute=485;
  state.life.residents.lea.hungerBase=FOOD_POLICY_THRESHOLD_V1;
  e=prepareGardenAction(state,{type:'GARDEN_RELEASE',actorId:'lea'});
  applyGardenEvent(state,e.type,e.payload);
  assert.equal(state.garden.job,null,'Releasing a job must be a journaled domain event, not a local bypass');
  assert.equal(state.garden.records.at(-1).type,'RELEASED');
});

test('seed 73: urgent hunger leads to a real journaled meal within 180 simulated minutes', {timeout:90_000},async()=>{
  const app=createSandboxServer({port:0,token:TOKEN,seed:73});
  try{
    const port=await app.start();
    for(let i=0;i<3;i++){
      const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
        method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
        body:JSON.stringify({minutes:60,expectedVersion:app.world.frame().worldVersion})
      });
      assert.equal(response.status,200,await response.text());
    }
    const life=app.world.lifeState();
    const confirmed=life.history.filter(e=>e.kind==='EAT'&&e.actorId==='nora');
    assert.ok(confirmed.length>0,'A hunger decision must culminate in actual, validated food consumption');
    assert.ok(confirmed[0].minute>=480&&confirmed[0].minute<=660);
    assert.ok(life.hunger.nora<FOOD_POLICY_THRESHOLD_V1,'A verified meal must reduce actual hunger');
    const proof=app.world.verify();
    assert.equal(proof.events,app.world.frame().worldVersion,'Meal and movement must replay from the same journal');
  }finally{await app.stop();}
});

test('autonomous kitchen choice prepares a recipe only when ingredients and reserve exist',()=>{
 const {world,state,layout,actions}=mealWorld({hunger:95,stored:6});state.garden.produce={potato:2,spinach:2,carrot:2};
 dispatchResidentFood(world,layout);assert.deepEqual(actions,[{type:'GARDEN_COOK_EAT',actorId:'lea',recipeId:'spinachPotato'}]);
 assert.deepEqual(state.garden.produce,{potato:1,spinach:1,carrot:2});assert.equal(state.garden.stored,4);assert.equal(lifeHunger(state,'lea'),35);
});
