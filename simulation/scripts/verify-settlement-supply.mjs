#!/usr/bin/env node
/** One local P07 supply trial. Approval is the fixture's only resident input. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {WORLD_ID} from '../sandbox-web/house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from '../sandbox-web/settlement-layout.mjs';
import {WATER_CATCHMENT_SUMMARY} from '../dist/core/domain-water.js';
import {livelihoodCompletionCount} from '../dist/core/domain-livelihood.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {projectSettlementCapacity} from '../sandbox-web/settlement-capacity.mjs';
import {sampleFoodLiveness} from './food-liveness.mjs';

const seed=17;
const day=1440;
const minutes=Number(process.argv[2]??2*day+120);
assert.ok(Number.isSafeInteger(minutes)&&minutes>0&&minutes<=2*day+120,'Expected 1 to 3000 simulation minutes');
const directory=mkdtempSync(join(tmpdir(),'alw-settlement-supply-'));
const options={databaseFile:join(directory,'world.sqlite'),layoutRevision:'P07',port:0,seed,
 scenarioId:'delivery_delay',verificationRun:true,token:'settlement-supply-fixture',
 waterConfig:{...HOUSE_WATER_CONFIG,openingWater:20}};
let app;
let completed=false;

function snapshot(world,since){
 const frame=world.frame(),life=world.lifeState(),water=world.waterState(),care=world.careState();
 const household=world.householdState(),livelihood=world.livelihoodState(),garden=world.gardenState();
 assert.equal(frame.worldId,WORLD_ID);
 assert.equal(frame.residents.length,6);
 assert.equal(household.balanceCents+household.reservedCents+household.spentCents+(water.catchment?.costCents??0),
  household.openingBudgetCents+livelihood.earnedCents);
 assert.equal(water.balance.opening+water.balance.recharged,water.balance.used+water.balance.current);
 for(const food of ['bread','apple']){
  const owned=Object.values(life.residents).reduce((sum,resident)=>sum+resident.inventory[food],0);
  const cart=life.supply.task?.phase==='DELIVER'&&life.supply.task.food===food?life.supply.task.quantity:0;
  assert.equal(life.fridge.stock[food]+life.consumed[food]+owned,life.openingStock[food]+life.supply.delivered[food]);
  assert.equal(life.supply.remaining[food]+life.supply.delivered[food]+cart,life.supply.opening[food]+household.delivered[food]);
  assert.equal(household.marketOpening[food]+(household.marketProduction?.produced[food]??0),
   household.marketAvailable[food]+household.marketReserved[food]+household.delivered[food]);
 }
 const foodStatus=sampleFoodLiveness(world,HOUSE_LAYOUT,frame,life).residents;
 const count=(records,predicate)=>records.filter(record=>record.minute>since&&predicate(record)).length;
 return {minute:frame.simMinute,version:frame.worldVersion,
  food:{fridge:life.fridge.stock,depot:life.supply.remaining,purchased:household.delivered,
   marketCycles:household.marketProduction?.cycles??0,carriedToKitchen:life.supply.delivered,
   consumed:life.consumed,gardenMeals:garden.consumed},
  water:{tank:care.waterRemaining,source:water.waterAvailable,used:care.waterUsed,deposited:water.deposited,
   recharged:water.recharged,cycles:water.history.filter(r=>r.kind==='RECHARGED').map(({minute,quantity})=>({minute,quantity})),
   installedAt:water.catchment?.installedAt??null,block:water.block},
  money:{balanceCents:household.balanceCents,reservedCents:household.reservedCents,foodSpentCents:household.spentCents,
   incomeCents:livelihood.earnedCents,commissionCount:livelihoodCompletionCount(livelihood),recurringDay:livelihood.recurring?.day??null},
  capacity:projectSettlementCapacity({residentCount:frame.residents.length,layout:HOUSE_LAYOUT,household,livelihood,water,care,
   life,garden,simMinute:frame.simMinute}),
  residents:Object.fromEntries(frame.residents.map(({id})=>[id,{...foodStatus[id],...care.needs[id],
   meals:count(life.history,r=>r.actorId===id&&r.kind==='EAT')+count(garden.records,r=>r.actorId===id&&r.type==='ATE'),
   toilet:count(care.history,r=>r.personId===id&&r.result==='COMPLETED'&&r.kind==='TOILET'),
   showers:count(care.history,r=>r.personId===id&&r.result==='COMPLETED'&&r.kind==='SHOWER')}]))};
}

function summarizeWindow(from,to,samples){
 return {from:from.minute,to:to.minute,
  addedToKitchen:Object.fromEntries(Object.entries(to.food.carriedToKitchen).map(([food,amount])=>[food,amount-from.food.carriedToKitchen[food]])),
  deliveredWater:to.water.deposited-from.water.deposited,usedWater:to.water.used-from.water.used,
  foodSpentCents:to.money.foodSpentCents-from.money.foodSpentCents,
  earnedCents:to.money.incomeCents-from.money.incomeCents,
  minimumSampledTank:Math.min(...samples.map(s=>s.water.tank)),
  residents:Object.fromEntries(Object.keys(to.residents).map(id=>{
   const observations=samples.map(s=>s.residents[id]);
   return [id,{
    meals:observations.reduce((sum,r)=>sum+r.meals,0),
    toilet:observations.reduce((sum,r)=>sum+r.toilet,0),
    showers:observations.reduce((sum,r)=>sum+r.showers,0),
    maximumSampledHunger:Math.max(...observations.map(r=>r.hunger)),
    minimumSampledHygiene:Math.min(...observations.map(r=>r.hygiene)),
    maximumSampledBladder:Math.max(...observations.map(r=>r.bladder)),
    accessWhenHungry:[...new Set(observations.filter(r=>r.hunger>=FOOD_POLICY_THRESHOLD_V1).map(r=>r.access))]
   }];
  }))};
}

try{
 app=createSandboxServer(options);
 const world=app.world,port=await app.start();
 const actors=world.frame().residents.map(r=>r.id);
 const proposalId='water-catchment-supply-trial';
 function act(actorId,action,idempotencyKey){
  return world.npc(actorId).submit({expectedVersion:world.frame().worldVersion,idempotencyKey,action:{actorId,...action}});
 }
 act(actors[0],{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:WATER_CATCHMENT_SUMMARY},'supply-trial-water-proposal');
 for(const id of actors)act(id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'},'supply-trial-water-vote-'+id);
 const initial=snapshot(world,world.frame().simMinute);
 const samples=[initial];
 console.error(JSON.stringify({stage:'start',minute:initial.minute,food:initial.food,water:initial.water,money:initial.money}));
 const target=initial.minute+minutes;
 while(samples.at(-1).minute<target){
  const last=samples.at(-1),delta=Math.min(60,target-last.minute);
  const response=await fetch('http://127.0.0.1:'+port+'/api/advance',{method:'POST',
   headers:{Authorization:'Bearer '+options.token,'content-type':'application/json',connection:'close'},
   body:JSON.stringify({minutes:delta,expectedVersion:world.frame().worldVersion})});
  if(!response.ok)throw new Error('Advancement failed at '+last.minute+' '+(await response.text()).slice(0,400));
  await response.arrayBuffer();
  const next=snapshot(world,last.minute);
  assert.equal(next.minute,last.minute+delta);
  samples.push(next);
  if((next.minute-initial.minute)%240===0||next.minute===target)
   console.error(JSON.stringify({stage:'progress',minute:next.minute,target,
    food:next.food,water:next.water,money:next.money,hunger:Object.fromEntries(Object.entries(next.residents).map(([id,r])=>[id,r.hunger]))}));
 }
 const last=samples.at(-1);
 const windows=[];
 for(let i=0;i<samples.length-1;){
  const start=samples[i];
  const end=samples.findIndex(s=>s.minute===start.minute+day);
  if(end<0)break;
  windows.push(summarizeWindow(start,samples[end],samples.slice(i+1,end+1)));
  i=end;
 }
 if(minutes>=2*day){
  assert.equal(windows.length,2);
  assert.ok(last.water.cycles.length>=2,'Expected two actual water supply cycles');
 }
 const proof=world.verify();
 await app.stop();
 // Reopening the persisted world verifies the archive before returning it.
 app=createSandboxServer(options);
 assert.deepEqual(snapshot(app.world,samples.at(-2).minute),last);
 console.log(JSON.stringify({result:minutes>=2*day?'TRIAL_REPLAYED':'SMOKE_REPLAYED',seed,minutes,initial,last,windows,replay:proof}));
 completed=true;
}finally{
 if(app)await app.stop();
 if(completed)rmSync(directory,{recursive:true,force:true});
 else console.error('Trial fixture retained for diagnosis at '+directory);
}
