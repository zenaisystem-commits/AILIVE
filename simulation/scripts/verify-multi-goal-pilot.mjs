#!/usr/bin/env node
/**
 * P7: bounded, reproducible comparison of a multiple-resident opt-in pilot
 * against the ordinary offline household. No production game state is opened.
 * All successes are checked against existing canonical world records.
 */
import assert from 'node:assert/strict';
import {createSandboxServer} from '../sandbox-web/server.mjs';

const raw=process.argv.slice(2), flag=(name,fallback)=>{
 const i=raw.indexOf('--'+name);return i<0?fallback:raw[i+1];
};
const minutes=Number(flag('minutes','120'));
const seeds=flag('seeds','17,41,73').split(',').map(Number);
const people=flag('people','lea,mia').split(',');
const goal=flag('goal','NOURISH');
if(!Number.isSafeInteger(minutes)||minutes<1||minutes>720||seeds.length<1||seeds.length>3||
 seeds.some(n=>!Number.isSafeInteger(n)||n<0||n>1e6)||new Set(seeds).size!==seeds.length||
 people.length<1||people.length>6||people.some(id=>!/^[a-z][a-z0-9_-]{0,50}$/.test(id))||
 new Set(people).size!==people.length||!['NOURISH','CULTIVATE','AUTO'].includes(goal)||
 raw.some(x=>x.startsWith('--')&&!['--minutes','--seeds','--people','--goal'].includes(x)))
 throw new TypeError('INVALID_MULTI_GOAL_AUDIT_ARGS');

async function run(seed,pilot){
 const app=createSandboxServer({port:0,seed,layoutRevision:'P07',
  goalPilotPersonIds:pilot?people:null,goalPilotGoalId:goal});
 try{
  const start=app.world.frame().simMinute;
  let maxGardenClaims=0;
  for(let elapsed=0;elapsed<minutes;elapsed+=10){
   app.advance(Math.min(10,minutes-elapsed));
   const pending=Object.values(app.world.cognitionState()?.intentLedger?.pending??{});
   const gardenClaims=pending.filter(x=>x.kind==='GARDEN').length;
   maxGardenClaims=Math.max(maxGardenClaims,gardenClaims);
   assert.ok(gardenClaims<=1,'shared garden must not have competing pending pilot intents');
  }
  const frame=app.world.frame();
  const worldProof=app.world.verify();assert.notEqual(worldProof.ok,false);
  assert.equal(frame.simMinute,start+minutes);
  const ledger=app.world.cognitionState()?.intentLedger;
  const receipts=(ledger?.recent??[]).filter(x=>x.traceId.startsWith('goalpilot_'));
  const life=app.world.lifeState();
  const garden=app.world.gardenState();
  for(const e of receipts.filter(x=>x.stage==='CONFIRMED')){
   if(e.kind==='PANTRY'||e.kind==='EAT')assert.ok(life.history.some(r=>r.kind==='EAT'&&
     r.actorId===e.personId&&r.food===e.food&&r.minute>=e.simMinute),'food result requires a real meal');
   if(e.kind==='GARDEN')assert.ok(garden.records.some(r=>
     r.actorId===e.personId&&r.minute>=e.simMinute&&
     (e.reason==='GARDEN_PLANTED'&&r.type==='PLANTED'||
      e.reason==='GARDEN_TENDED'&&r.type==='TENDED'||
      e.reason==='GARDEN_STORED'&&r.type==='STORED'||
      e.reason==='GARDEN_SEED_SAVED'&&r.type==='SEED_SAVED')),
     'garden goal needs its own recorded physical evidence');
  }
  return {seed,mode:pilot?'MULTI_GOAL_PILOT':'OFFLINE',minutes,
   stateHash:worldProof.stateHash,verified:true,maxGardenClaims,
   verifiedMeals:Object.fromEntries(people.map(id=>[id,
    life.history.filter(e=>e.actorId===id&&e.kind==='EAT').length])),
   confirmedGoalIntents:Object.fromEntries(people.map(id=>[id,
    receipts.filter(e=>e.personId===id&&e.stage==='CONFIRMED').map(e=>({kind:e.kind,reason:e.reason}))])),
   pendingGoalIntents:Object.keys(ledger?.pending??{}).filter(id=>people.includes(id))};
 }finally{await app.stop();}
}

const comparisons=[];
for(const seed of seeds){
 const offline=await run(seed,false),pilot=await run(seed,true);
 assert.equal(offline.maxGardenClaims,0,'offline has no Mind goal reservations');
 assert.deepEqual(offline.confirmedGoalIntents,Object.fromEntries(people.map(id=>[id,[]])));
 comparisons.push({offline,pilot});
}
console.log(JSON.stringify({status:'PASS',model:'P7_MULTI_RESIDENT_GOAL_PILOT',people,goal,
 caveat:'Measures actual verified events, not proof of improved population-level autonomy. Default simulation is unchanged.',
 comparisons},null,2));
