import {createResidentMealPort} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed,WORLD_ID} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {observeMeals,projectResidentMeal,dispatchResidentFood} from './resident-food-policy.mjs';
const person='nora';
const resident=w=>w.frame().residents.find(a=>a.id===person);
function submit(w,action){const {worldVersion}=w.frame();return w.npc(person).submit({expectedVersion:worldVersion,idempotencyKey:`meal-e2e-${worldVersion}`,action:{actorId:person,...action}});}
function advance(w,minutes){const {worldVersion}=w.frame();w.advance({expectedVersion:worldVersion,minutes,idempotencyKey:`meal-clock-${worldVersion}`},{includeSnapshot:false});}
function atPantry(w){const a=resident(w),f=w.lifeState().fridge;return !a.localGoal&&!a.transit&&a.contextId===f.contextId&&a.localTile&&Math.max(Math.abs(a.localTile.x-f.x),Math.abs(a.localTile.y-f.y))<=1;}
function place(w){
 for(let i=0;i<120;i++){
  if(atPantry(w))return;
  const a=resident(w),f=w.lifeState().fridge;
  if(!a.localGoal&&!a.transit)submit(w,{type:'MOVE_LOCAL',x:f.x,y:f.y});
  advance(w,1);
 }
 assert.fail('pantry not reached');
}
function eatApple(w,label){place(w);submit(w,{type:'LIFE_TAKE',food:'apple',receiptId:`food-train-take-${label}`});submit(w,{type:'LIFE_EAT',food:'apple',receiptId:`food-train-eat-${label}`});}
function ready(w){place(w);const h=w.lifeState().hunger[person];if(h<78)advance(w,(78-h)*30);place(w);assert.ok(w.lifeState().hunger[person]>=78&&w.lifeState().hunger[person]<100);}
function projection(w,enabled){return projectResidentMeal(w,HOUSE_LAYOUT,resident(w),observeMeals(w),{experienceLearning:enabled});}
test('A5 canonical journal: own meals change a later dispatched choice, both branches cold-replay', {timeout:120_000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-meal-experience-'));let core;
 const source=join(dir,'training.sqlite');
 try{
  core=createLivingCore({databaseFile:source});
  const fixture=makeHouseSeed(17,'everyday',4,3,'P07');
  // Controlled training; no host dispatcher during setup. Never inject history, stock or hunger.
  fixture.localSpace.autonomy.intervalMinutes=1440;
  let w=core.createWorld(fixture);
  w.openLife({idempotencyKey:'life-open-meal-training',expectedVersion:w.frame().worldVersion});
  place(w);assert.equal(projection(w,true)?.action?.food,'bread');
  eatApple(w,'first');ready(w);
  assert.equal(projection(w,true)?.action?.food,'bread','one outcome is insufficient');
  eatApple(w,'second');ready(w);
  const history=w.lifeState().history.filter(x=>x.actorId===person&&x.kind==='EAT');
  assert.equal(history.length,2);assert.ok(history.every(x=>x.food==='apple'&&x.hungerAfter<78));
  assert.ok(history[0].minute<history[1].minute);
  const proof=w.verify(),frame=w.frame(),life=w.lifeState();
  assert.equal(projection(w,false).action.food,'bread');
  const learned=projection(w,true);assert.equal(learned.action.food,'apple');
  assert.deepEqual(learned.strategyEvidence.receipts.map(x=>x.id),history.map(x=>x.id).reverse());
  core.close();core=null;
  for(const enabled of [false,true]){
   const db=join(dir,`${enabled}.sqlite`);copyFileSync(source,db);
   core=createLivingCore({databaseFile:db});w=core.world(WORLD_ID,{domainContractVersion:2});
   assert.deepEqual(w.verify(),proof);assert.deepEqual(w.frame(),frame);assert.deepEqual(w.lifeState(),life);
   const food=enabled?'apple':'bread';
   assert.equal(projection(w,enabled).action.food,food);
   dispatchResidentFood(createResidentMealPort(w),HOUSE_LAYOUT,{experienceLearning:enabled});
   const held=w.lifeState();assert.equal(held.residents[person].inventory[food],1);
   assert.ok(held.history.some(x=>x.actorId===person&&x.kind==='TAKE'&&x.food===food&&x.id.startsWith('food-auto-')));
   advance(w,1);dispatchResidentFood(createResidentMealPort(w),HOUSE_LAYOUT,{experienceLearning:enabled});
   const after=w.lifeState(),meal=after.history.findLast(x=>x.actorId===person&&x.kind==='EAT');
   assert.equal(meal.food,food);assert.ok(meal.id.startsWith('food-auto-'));assert.equal(after.residents[person].inventory[food],0);
   const taken=after.history.slice(life.history.length).filter(x=>x.kind==='TAKE'&&x.food===food).length;
   const eaten=after.history.slice(life.history.length).filter(x=>x.kind==='EAT'&&x.food===food).length;
   assert.equal(after.fridge.stock[food],life.fridge.stock[food]-taken);
   assert.equal(after.consumed[food],life.consumed[food]+eaten);
   const final=w.verify();const finalFrame=w.frame();core.close();core=null;
   core=createLivingCore({databaseFile:db});w=core.world(WORLD_ID,{domainContractVersion:2});
   assert.deepEqual(w.verify(),final);assert.deepEqual(w.lifeState(),after);assert.deepEqual(w.frame(),finalFrame);
   console.log(JSON.stringify({learning:enabled,training:history,decisionMinute:frame.simMinute,chosenFood:food,meal,verified:true,restarted:true}));
   core.close();core=null;
  }
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});
