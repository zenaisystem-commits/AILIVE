#!/usr/bin/env node
/**
 * Controlled P07 evaluation of the OPTIONAL single-resident cultivation pilot.
 * Never touches a saved user world. Both variants use identical fixture seeds,
 * but different canonical journals once their actions diverge.
 */
import assert from 'node:assert/strict';
import {createSandboxServer} from '../sandbox-web/server.mjs';

const args=process.argv.slice(2);
function flag(key,otherwise){
 const i=args.indexOf('--'+key);
 return i<0?otherwise:args[i+1];
}
const minutes=Number(flag('minutes','260'));
const seeds=flag('seeds','17').split(',').map(Number);
if(!Number.isSafeInteger(minutes)||minutes<240||minutes>720||seeds.length<1||seeds.length>3||
 seeds.some(n=>!Number.isSafeInteger(n)||n<0||n>1_000_000)||new Set(seeds).size!==seeds.length||
 args.some(x=>x.startsWith('--')&&!['--minutes','--seeds'].includes(x)))
 throw new TypeError('INVALID_GARDEN_GOAL_AUDIT_ARGS');

async function run(seed,pilot){
 const app=createSandboxServer({port:0,seed,layoutRevision:'P07',
  goalPilotPersonId:pilot?'mia':null,goalPilotGoalId:pilot?'CULTIVATE':'NOURISH'});
 try{
  const start=app.world.frame().simMinute;
  const seedBefore=app.world.gardenState().seeds;
  let firstVerifiedPlantAt=null,firstPilotConfirmationAt=null;
  for(let elapsed=1;elapsed<=minutes;elapsed++){
   app.advance(1);
   const records=app.world.gardenState().records;
   if(firstVerifiedPlantAt===null&&records.some(e=>e.actorId==='mia'&&e.type==='PLANTED'))
    firstVerifiedPlantAt=elapsed;
   if(firstPilotConfirmationAt===null&&(app.world.cognitionState()?.intentLedger?.recent??[]).some(e=>
    e.personId==='mia'&&e.kind==='GARDEN'&&e.stage==='CONFIRMED'&&e.traceId.startsWith('goalpilot_')))
    firstPilotConfirmationAt=elapsed;
  }
  const garden=app.world.gardenState(),frame=app.world.frame(),proof=app.world.verify();
  const records=garden.records.filter(e=>e.actorId==='mia');
  return {seed,mode:pilot?'CULTIVATE_PILOT':'OFFLINE',layout:'P07',minutes,
   finalMinute:frame.simMinute,verified:proof.ok!==false,stateHash:proof.stateHash,
   firstVerifiedPlantAt,firstPilotConfirmationAt,
   workedMinutes:records.filter(e=>e.type==='WORKED').length,
   planted:records.filter(e=>e.type==='PLANTED').length,
   consumedSeeds:seedBefore-garden.seeds,
   completedPilotIntents:(app.world.cognitionState()?.intentLedger?.recent??[]).filter(e=>
    e.personId==='mia'&&e.kind==='GARDEN'&&e.stage==='CONFIRMED'&&e.traceId.startsWith('goalpilot_')).length};
 }finally{await app.stop();}
}

const comparisons=[];
for(const seed of seeds){
 const baseline=await run(seed,false),pilot=await run(seed,true);
 assert.equal(baseline.finalMinute,pilot.finalMinute);
 assert.equal(pilot.finalMinute,480+minutes);
 assert.ok(baseline.verified&&pilot.verified);
 assert.ok(pilot.firstVerifiedPlantAt!==null,'pilot must produce a physical PLANTED event');
 assert.ok(pilot.firstPilotConfirmationAt>=pilot.firstVerifiedPlantAt,
  'a goal cannot be confirmed before its world evidence');
 assert.ok(pilot.workedMinutes>=10,'garden requires at least 10 physically observed work minutes');
 assert.ok(pilot.planted>=1&&pilot.consumedSeeds>=1,'planting must debit real seed stock');
 assert.ok(pilot.completedPilotIntents>=1);
 assert.equal(baseline.completedPilotIntents,0);
 comparisons.push({baseline,pilot});
}
console.log(JSON.stringify({status:'PASS',model:'P6_SINGLE_RESIDENT_CULTIVATION_PILOT',
 caveat:'A bounded opt-in experiment, not proof of population-wide improvement. Default game is untouched.',
 comparisons},null,2));
