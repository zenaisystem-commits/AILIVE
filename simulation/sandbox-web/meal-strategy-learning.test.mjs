import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateMealStrategy} from './meal-strategy-learning.mjs';
import {projectResidentMeal,observeMeals,submitMealAction} from './resident-food-policy.mjs';
import {houseLayout} from './layout-registry.mjs';
import {prepareLifeAction,applyLifeEvent,lifeHunger} from '../dist/core/domain-life.js';

const base={personId:'lea',simMinute:650,hunger:80,baseline:'bread',available:['bread','apple']};
const meal=(id,minute,hungerAfter=55,actorId='lea',food='apple')=>
 ({id,kind:'EAT',actorId,food,minute,hungerAfter});
const history=[meal('food-a-one',500),meal('food-a-two',620)];
const choose=options=>evaluateMealStrategy({...base,history,...options});

test('A5: paired own, completed meals change food strategy; ablation removes the effect',()=>{
 assert.equal(choose({history:[]}),null);
 assert.equal(choose({history:history.slice(0,1)}),null);
 assert.equal(choose({history:[history[0],{...history[1],actorId:'mia'}]}),null);
 const learned=choose({});
 assert.equal(learned?.food,'apple');
 assert.equal(learned?.objective,'CONSERVE_STRONGER_FOOD');
 assert.deepEqual(learned?.receipts.map(r=>r.id),['food-a-two','food-a-one']);
 assert.equal(choose({history:[history[0],history[0]]}),null);
 assert.equal(choose({history:[history[0],{...history[1],minute:500}]}),null);
 assert.equal(choose({history:[history[0],{...history[1],kind:'TAKE'}]}),null);
 assert.equal(choose({history:[history[0],{...history[1],minute:651}]}),null);
 assert.equal(choose({history:[meal('food-old',10),history[1]],simMinute:3100}),null);
});

test('A5: contrary meal outcome invalidates earlier experience, later evidence can recover',()=>{
 const bad=meal('food-bad',630,78);
 assert.equal(choose({history:[...history,bad]}),null);
 const revised=choose({history:[...history,bad,meal('food-new-a',635),meal('food-new-b',640)]});
 assert.deepEqual(revised?.receipts.map(r=>r.id),['food-new-b','food-new-a']);
 assert.equal(choose({history:[...history,bad],available:['bread']}),null);
 assert.equal(choose({history,simMinute:650,hunger:100}),null,
  'The weaker food must not leave an urgent person hungry');
});

test('A5: the same contract requires a genuine lower purchase price at market',()=>{
 const pricesCents={bread:210,apple:120};
 assert.equal(choose({objective:'LOWER_PURCHASE_PRICE',pricesCents})?.food,'apple');
 assert.equal(choose({objective:'LOWER_PURCHASE_PRICE',pricesCents:{bread:90,apple:120}}),null);
 assert.equal(choose({objective:'LOWER_PURCHASE_PRICE',pricesCents,available:['bread']}),null);
});

test('A5: invalid contexts and unoffered strategies fail closed; input remains immutable',()=>{
 const frozen=structuredClone(history);
 assert.throws(()=>choose({personId:null}),/INVALID_MEAL_STRATEGY_CONTEXT/);
 assert.throws(()=>choose({available:['bread','bread']}),/INVALID_MEAL_STRATEGY_CONTEXT/);
 assert.throws(()=>choose({available:['bread','fantasy-food']}),/INVALID_MEAL_STRATEGY_CONTEXT/);
 assert.throws(()=>choose({objective:'WRITE_NEW_RECIPE'}),/INVALID_MEAL_STRATEGY_CONTEXT/);
 assert.throws(()=>choose({hunger:NaN}),/INVALID_MEAL_STRATEGY_CONTEXT/);
 assert.deepEqual(history,frozen);
});

// Uses the existing physical pantry and real domain's prepared and applied
// LIFE_TAKE/LIFE_EAT events. The resident is placed at a legal standing tile;
// no mock successfully-eaten meal or imaginary food is inserted into history.
function physicalPantry(){
 const {HOUSE_LAYOUT:layout,makeHouseLocalSpaceConfig}=houseLayout('P07');
 const config=makeHouseLocalSpaceConfig();
 const pantry=config.autonomy.landmarks.find(p=>p.id==='house-pantry');
 const state={version:40,simMinute:100,people:{lea:{id:'lea',kind:'NPC',contextId:pantry.contextId}},
  scheduler:{enabled:true,agents:{lea:{transit:null,contextId:pantry.contextId}}},
  localSpace:{config,positions:{lea:{tile:{x:pantry.x,y:pantry.y},goal:null,contextId:pantry.contextId}}},
  life:{schemaVersion:2,fridge:{...pantry,stock:{bread:4,apple:4}},history:[],consumed:{bread:0,apple:0},
   residents:{lea:{hungerBase:90,atMinute:100,inventory:{bread:0,apple:0}}}}};
 const eventLog=[];
 const submit=action=>{
  const event=prepareLifeAction(state,action);
  applyLifeEvent(state,event.type,event.payload);
  eventLog.push(structuredClone(event));state.version++;
 };
 const world={
  frame:()=>({simMinute:state.simMinute,worldVersion:state.version,residents:[]}),
  lifeState:()=>({...structuredClone(state.life),hunger:{lea:lifeHunger(state,'lea')}}),
  gardenState:()=>({stored:0,job:null}),careState:()=>({needs:{lea:{bladder:10,hygiene:90}}}),
  waterState:()=>({task:null}),livelihoodState:()=>({active:null}),
  npc:()=>({submit:({action})=>{submit(action);return {ok:true};}})
 };
 const actor={id:'lea',activity:'WAIT',contextId:pantry.contextId,
  localTile:{x:pantry.x,y:pantry.y},localGoal:null,transit:null};
 const consume=(minute,food='apple')=>{
  state.simMinute=minute;
  submit({type:'LIFE_TAKE',actorId:'lea',food,receiptId:`food-domain-take-${minute}`});
  submit({type:'LIFE_EAT',actorId:'lea',food,receiptId:`food-domain-eat-${minute}`});
 };
 const project=enabled=>projectResidentMeal(world,layout,actor,observeMeals(world),{experienceLearning:enabled});
 return {state,world,actor,layout,eventLog,consume,project};
}

test('A5 physical chain: genuine consumption leads to a different legal TAKE and correct resource balance',()=>{
 const f=physicalPantry();
 f.consume(100);f.consume(800);
 f.state.simMinute=1500;
 const snapshot=structuredClone(f.state.life);
 const baseline=f.project(false),learned=f.project(true);
 assert.equal(baseline.action.food,'bread');
 assert.equal(learned.action.food,'apple');
 assert.equal(learned.strategyEvidence.receipts.length,2);
 assert.deepEqual(f.state.life,snapshot,'strategy must be a pure read');
 const before=f.state.life.fridge.stock.apple;
 const receipt=submitMealAction(f.world,'lea',learned.action);
 assert.ok(receipt);
 assert.equal(f.state.life.fridge.stock.apple,before-1);
 assert.equal(f.state.life.residents.lea.inventory.apple,1);
 assert.equal(f.state.life.fridge.stock.bread,4);
 assert.equal(f.eventLog.at(-1).type,'LifeFoodChangedV1');
});

test('A5 physical counterevidence makes a resident revert to conservative pantry food',()=>{
 const f=physicalPantry();f.consume(100);f.consume(800);
 f.state.simMinute=1500;
 assert.equal(f.project(true).action.food,'apple');
 f.consume(2100); // Hunger reaches 100, apple leaves hunger=78 (unmet threshold).
 f.state.simMinute=2110;
 assert.equal(f.state.life.history.at(-1).hungerAfter,78);
 assert.equal(f.project(true).action.food,'bread');
 assert.equal(f.project(false).action.food,'bread');
});

test('A5 host stays fail-closed on invalid learning mode',async()=>{
 const {createSandboxServer}=await import('./server.mjs');
 assert.throws(()=>createSandboxServer({port:0,enableMealLearning:'yes'}),/INVALID_MEAL_LEARNING_MODE/);
});

test('DEV68e2 autonomous food projection falls back to raw produce or cold recipes when the stove is down',()=>{
 const f=physicalPantry();const equipment={condition:{workbench:120,stove:0},job:null};f.world.propertyState=()=>({maintenance:{infrastructure:{equipment}}});
 f.world.gardenState=()=>({stored:6,produce:{potato:3,spinach:3},records:[],cooking:{session:null}});assert.equal(f.project(false).action.type,'GARDEN_EAT');
 f.world.gardenState=()=>({stored:8,produce:{lettuce:2,tomato:2,cucumber:2,radish:2},records:[],cooking:{session:null}});const plan=f.project(false).action;assert.equal(plan.type,'GARDEN_COOK_START');
 equipment.job={actorId:'tim',equipment:'stove'};assert.equal(f.project(false).action.type,'GARDEN_EAT');
});
