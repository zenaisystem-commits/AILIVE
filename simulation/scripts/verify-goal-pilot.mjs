#!/usr/bin/env node
/**
 * One-seed, controlled measurement of the first optional goal controller.
 * Both cases use a disposable P07 world and EXACTLY the same start seed.
 * This is a comparison, not a claim of general intelligence improvement.
 */
import assert from 'node:assert/strict';
import {createSandboxServer} from '../sandbox-web/server.mjs';
const STEP_LIMIT=100;
const SEED=17;
async function run(goalPilotPersonId){
 const app=createSandboxServer({port:0,seed:SEED,layoutRevision:'P07',goalPilotPersonId});
 try{
  const startFood=app.world.lifeState().fridge.stock.bread;
  const initial=app.world.frame().simMinute;
  let firstMealAfterMinutes=null;
  for(let elapsed=1;elapsed<=STEP_LIMIT;elapsed++){
   app.advance(1);
   if(firstMealAfterMinutes===null&&app.world.lifeState().history.some(e=>e.actorId==='lea'&&e.kind==='EAT'))
    firstMealAfterMinutes=elapsed;
  }
  const frame=app.world.frame(),life=app.world.lifeState(),proof=app.world.verify();
  const recent=app.world.cognitionState()?.intentLedger?.recent??[];
  return {pilotEnabled:goalPilotPersonId!==null,seed:SEED,layout:'P07',minutes:STEP_LIMIT,
   firstMealAfterMinutes,finalHunger:life.hunger.lea,meals:life.history.filter(e=>e.actorId==='lea'&&e.kind==='EAT').length,
   realFoodTaken:life.history.filter(e=>e.actorId==='lea'&&e.kind==='TAKE').length,
   breadStockChange:startFood-life.fridge.stock.bread,
   confirmedPilotIntents:recent.filter(e=>e.personId==='lea'&&e.stage==='CONFIRMED'&&e.traceId.startsWith('goalpilot_')).length,
   worldVersion:frame.worldVersion,finalMinute:frame.simMinute,verified:proof.ok!==false,
   stateHash:proof.stateHash};
 }finally{await app.stop();}
}
const [baseline,pilot]=await Promise.all([run(null),run('lea')]);
assert.equal(baseline.finalMinute,pilot.finalMinute);
assert.equal(baseline.finalMinute,480+STEP_LIMIT);
assert.ok(baseline.verified&&pilot.verified);
assert.ok(pilot.firstMealAfterMinutes!==null,'pilot must reach a real, confirmed meal');
assert.ok(pilot.realFoodTaken>=1&&pilot.meals>=1);
assert.ok(pilot.breadStockChange>=1);
assert.ok(pilot.confirmedPilotIntents>=1);
console.log(JSON.stringify({status:'PASS',model:'P5_SINGLE_RESIDENT_FOOD_GOAL_PILOT',
 caveat:'One seed and one resident only; the default game logic is unchanged.',baseline,pilot}));
