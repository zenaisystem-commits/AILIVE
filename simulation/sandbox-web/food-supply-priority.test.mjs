import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {canVolunteerForFoodSupply,dispatchFoodSupply,FOOD_SUPPLY_HUNGER_CEILING} from './food-supply-policy.mjs';

const TOKEN='supply-priority-regression-2026';

test('alternative depot routes stay within verified pickup tiles and cannot bypass care',()=>{
 const residents=[{id:'jonas',localTile:{x:2,y:2}},{id:'tim',localTile:{x:5,y:2}}];
 const depot={x:5,y:2,contextId:'park'};
 const life={schemaVersion:2,simMinute:500,hunger:{jonas:50},residents:{},
  fridge:{stock:{bread:1,apple:1}},supply:{depot,task:{actorId:'jonas',phase:'COLLECT',startedAt:490}}};
 const layout={width:9,height:5,regions:[{contextId:'park',x:1,y:1,w:5,h:3}],obstacles:[],doors:[]};
 const actions=[];
 let care=null;
 const world={lifeState:()=>life,frame:()=>({residents,worldVersion:1}),careState:()=>care,
  waterState:()=>null,gardenState:()=>null,npc:()=>({submit:cmd=>actions.push(cmd.action)})};
 dispatchFoodSupply(world,layout);
 assert.deepEqual(actions,[],'the default path still waits for the depot center');
 dispatchFoodSupply(world,layout,({routes})=>{
  assert.deepEqual(routes,[{tile:{x:4,y:2},steps:2}]);
  routes[0].tile.x=0;
  return 99;
 });
 assert.deepEqual(actions,[{actorId:'jonas',type:'MOVE_LOCAL',x:4,y:2}]);
 care={needs:{jonas:{bladder:85}}};
 dispatchFoodSupply(world,layout,()=>assert.fail('urgent care must preempt routing'));
 assert.equal(actions.length,1);
});

test('depot routing is restricted to explicit P07 verification mode',()=>{
 assert.throws(()=>createSandboxServer({layoutRevision:'P07',chooseDepotRoute:()=>0}),/DEPOT_ROUTING_REQUIRES/);
 assert.throws(()=>createSandboxServer({layoutRevision:'P06',verificationRun:true,chooseDepotRoute:()=>0}),/DEPOT_ROUTING_REQUIRES/);
});

// New assignments only: ongoing collected cargo has its own canonical rules.
test('restock volunteers keep a basic-needs reserve while kitchen food exists',()=>{
 assert.equal(FOOD_SUPPLY_HUNGER_CEILING,70);
 assert.equal(canVolunteerForFoodSupply({hunger:70,bladder:72,hygiene:55,kitchenFood:true}),true);
 assert.equal(canVolunteerForFoodSupply({hunger:71,bladder:72,hygiene:55,kitchenFood:true}),false);
 assert.equal(canVolunteerForFoodSupply({hunger:80,bladder:4,hygiene:55,kitchenFood:true}),false);
 assert.equal(canVolunteerForFoodSupply({hunger:45,bladder:73,hygiene:55,kitchenFood:true}),false);
 assert.equal(canVolunteerForFoodSupply({hunger:35,bladder:5,hygiene:43,kitchenFood:true}),false);
 // With no edible food left, hunger cannot permanently veto a supply trip.
 assert.equal(canVolunteerForFoodSupply({hunger:95,bladder:4,hygiene:60,kitchenFood:false}),true);
 assert.equal(canVolunteerForFoodSupply({hunger:95,bladder:95,hygiene:60,kitchenFood:false}),false);
});

async function advance(app,port,minutes){
 const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
  method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json',Connection:'close'},
  body:JSON.stringify({minutes,expectedVersion:app.world.frame().worldVersion})
 });
 assert.equal(response.status,200,await response.text());
}

test('P07 host lets hungry residents eat before assigning a new depot run; reopen preserves receipts',{timeout:65_000},async()=>{
 const folder=mkdtempSync(join(tmpdir(),'alw-restock-priority-'));
 const databaseFile=join(folder,'main.sqlite');
 let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17,layoutRevision:'P07'});
  const port=await app.start();
  await advance(app,port,60); // 480 -> 540: the former path assigned hungry Jonas at 537.
  assert.equal(app.world.lifeState().supply.task,null,
   'Do not send a hungry resident for depot stock while meals exist in the kitchen');
  const life=app.world.lifeState();
  assert.ok(life.fridge.stock.bread+life.fridge.stock.apple>0);
  // The resident may legitimately attend to urgent sanitation before eating.
  // The old fixed meal deadline predates the corrected care reservations.
  assert.ok(life.hunger.jonas>FOOD_SUPPLY_HUNGER_CEILING);
  assert.ok(app.world.careState().needs.jonas.bladder>72);
  await advance(app,port,60); // an available, fed volunteer can still restock.
  const after=app.world.lifeState();
  const supply=after.supply;
  assert.ok(after.history.some(e=>e.kind==='EAT'&&e.actorId==='jonas'&&e.minute<=after.simMinute),
   'Jonas must actually eat after his sanitation break');
  assert.ok(app.world.careState().needs.jonas.bladder<10);
  assert.ok(after.hunger.jonas<FOOD_SUPPLY_HUNGER_CEILING);
  assert.ok(after.history.some(e=>e.kind==='EAT'&&e.actorId===supply.task?.actorId&&e.minute<=supply.task.startedAt),
   'The actual restock volunteer must have eaten before the assignment in this scenario');
  assert.ok(supply.task,'A useful supply task must not be permanently disabled');
  assert.ok(supply.task.startedAt>540);
  const proof=app.world.verify();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token:TOKEN,seed:17});
  assert.equal(app.world.lifeState().supply.task?.startedAt,supply.task.startedAt);
  assert.deepEqual(app.world.verify(),proof,'Existing receipts must replay unchanged after cold reopen');
 }finally{if(app)await app.stop();rmSync(folder,{recursive:true,force:true});}
});


test('a short elective activity may delay precautionary restocking but never emergency supply',()=>{
 assert.equal(canVolunteerForFoodSupply({hunger:45,bladder:20,hygiene:80,kitchenFood:true,reservedForElective:true}),false);
 assert.equal(canVolunteerForFoodSupply({hunger:45,bladder:20,hygiene:80,kitchenFood:false,reservedForElective:true}),true);
 assert.equal(canVolunteerForFoodSupply({hunger:45,bladder:90,hygiene:80,kitchenFood:false,reservedForElective:true}),false);
});
