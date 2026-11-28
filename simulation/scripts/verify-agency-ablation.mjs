#!/usr/bin/env node
/**
 * Readout of three EXISTING decision configurations, not a new agent or world.
 * Isolated disposable journals; no production save is ever opened. No LLM.
 * This can demonstrate consequences of the gates, NOT spontaneous open-ended goals.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {HOUSE_LAYOUT} from '../sandbox-web/settlement-layout.mjs';
import {listActorOpportunities} from '../sandbox-web/cognition-bridge.mjs';

const args=process.argv.slice(2);
function option(name,fallback){const matches=args.filter(x=>x===`--${name}`);
 if(matches.length>1)throw new TypeError('DUPLICATE_AGENCY_ARGUMENT');
 const i=args.indexOf(`--${name}`);
 if(i<0)return fallback;
 if(!args[i+1]||args[i+1].startsWith('--'))throw new TypeError('MISSING_AGENCY_ARGUMENT');
 return args[i+1];
}
export function parseAuditArguments(){
 if(args.some(x=>x.startsWith('--')&&!['--minutes','--seeds'].includes(x))||
    args.some((x,i)=>!x.startsWith('--')&&(i===0||!args[i-1].startsWith('--'))))
    throw new TypeError('UNKNOWN_AGENCY_ARGUMENT');
 const minutes=Number(option('minutes','30'));
 const seeds=option('seeds','17').split(',').map(Number);
 if(!Number.isSafeInteger(minutes)||minutes<1||minutes>180||
    seeds.length<1||seeds.length>3||seeds.some(s=>!Number.isSafeInteger(s)||s<0||s>1000000)||
    new Set(seeds).size!==seeds.length)throw new TypeError('INVALID_AGENCY_AUDIT_LIMITS');
 return {minutes,seeds};
}

const MODES=Object.freeze([
 Object.freeze({id:'CURRENT_AUTO',autoDevelopment:true,enableGovernance:true,goalPilotPersonIds:null}),
 Object.freeze({id:'OPEN_NO_PILOT',autoDevelopment:false,enableGovernance:false,goalPilotPersonIds:null}),
 Object.freeze({id:'OPEN_WITH_EXISTING_PILOT',autoDevelopment:false,enableGovernance:false,
   goalPilotPersonIds:['lea','mia']})
]);

function observe(app){
 const world=app.world,frame=world.frame(),life=world.lifeState();
 const pilot=world.cognitionState()?.intentLedger;
 // A confirmed plan must have an actual recorded meal; never accept only a receipt.
 for(const receipt of (pilot?.recent??[]).filter(x=>x.stage==='CONFIRMED'&&
     x.traceId?.startsWith('goalpilot_')&&['PANTRY','EAT'].includes(x.kind))){
  assert.ok((life?.history??[]).some(meal=>meal.kind==='EAT'&&
    meal.actorId===receipt.personId&&meal.food===receipt.food&&
    meal.minute>=receipt.simMinute),'GOAL_RECEIPT_WITHOUT_REAL_MEAL');
 }
 const personalGoals=Object.fromEntries(frame.residents.map(a=>{
   const offer=listActorOpportunities(world,HOUSE_LAYOUT,a.id);
   assert.equal(offer.personId,a.id);
   assert.equal(offer.worldVersion,frame.worldVersion);
   return [a.id,offer.goalProjection.goals.map(g=>({id:g.goalId,status:g.status,
     availableActions:g.actionIds.length}))];
 }));
 return {simMinute:frame.simMinute,worldVersion:frame.worldVersion,
  residents:frame.residents.map(r=>r.id).sort(),
  governmentEstablished:!!world.governanceState(),
  constructionCount:Object.keys(world.constructionState()?.structures??{}).length,
  pantryStock:{...life.fridge.stock},
  confirmedMeals:(life?.history??[]).filter(x=>x.kind==='EAT').length,
  pilotRegistered:pilot?.counters?.registered??0,
  pilotCompleted:(pilot?.recent??[]).filter(x=>x.stage==='CONFIRMED'&&x.traceId?.startsWith('goalpilot_')).length,
  activePilotIntents:Object.values(pilot?.pending??{}).filter(x=>x.traceId?.startsWith('goalpilot_')).length,
  personalGoals};
}

// Physical SQLite+WAL size (not logical journal bytes). The measurement excludes
// bootstrap, observation, verification and restart; it does not affect the world.
function storageBytes(file){
 return [file,`${file}-wal`].reduce((total,path)=>total+(statSync(path,{throwIfNoEntry:false})?.size??0),0);
}
async function oneArm(seed,minutes,mode){
 const directory=mkdtempSync(join(tmpdir(),`alw-agency-audit-${seed}-`));
 const options={databaseFile:join(directory,'world.sqlite'),seed,port:0,layoutRevision:'P07',
  foundingDraw:0,...mode};
 delete options.id;
 let app;
 try{
  app=createSandboxServer(options);
  const initial=observe(app);
  const storageBefore=storageBytes(options.databaseFile),cpuBefore=process.cpuUsage();
  const start=performance.now();
  for(let elapsed=0;elapsed<minutes;elapsed+=10)
   app.advance(Math.min(10,minutes-elapsed));
  const wallMs=performance.now()-start,cpu=process.cpuUsage(cpuBefore);
  const storageAfter=storageBytes(options.databaseFile),diagnostics=app.performanceDiagnostics();
  const result=observe(app),proof=app.world.verify();
  const measurement={wallMs:Math.round(wallMs),cpuMs:Math.round((cpu.user+cpu.system)/1000),
   cpuMsPerSimMinute:Math.round((cpu.user+cpu.system)/1000/minutes*100)/100,
   storageBeforeBytes:storageBefore,storageAfterBytes:storageAfter,
   storageDeltaBytes:storageAfter-storageBefore,journalEventDelta:result.worldVersion-initial.worldVersion,
   dispatch:diagnostics};
  assert.notEqual(proof.ok,false,'canonical verification failed');
  assert.equal(result.simMinute-initial.simMinute,minutes);
  assert.deepEqual(result.residents,initial.residents,'founder cohort changed');
  assert.equal(result.governmentEstablished,mode.enableGovernance);
  if(!mode.goalPilotPersonIds)assert.equal(result.pilotRegistered,0,'pilot ran without opt-in');
  const frame=app.world.frame();
  await app.stop();app=null;
  app=createSandboxServer(options);
  assert.deepEqual(app.world.frame(),frame,'SQLite reopen changed world state');
  assert.deepEqual(app.world.verify(),proof,'SQLite reopen changed world hash');
  assert.deepEqual(observe(app),result,'SQLite reopen changed goal projections');
  return {mode:mode.id,seed,minutes,initial,result,measurement,
   verified:true,restarted:true,stateHash:proof.stateHash};
 }finally{
  if(app)await app.stop();
  rmSync(directory,{recursive:true,force:true});
 }
}

export async function runAgencyAblation({minutes,seeds}){
 const comparisons=[];
 for(const seed of seeds){
  const arms=[];
  for(const mode of MODES)arms.push(await oneArm(seed,minutes,mode));
  const expected=arms[0].initial.residents;
  assert.ok(arms.every(a=>JSON.stringify(a.initial.residents)===JSON.stringify(expected)));
  comparisons.push({seed,arms});
 }
 return {status:'PASS',kind:'EXISTING_DECISION_GATES_ABLATION',
  limits:'Only the existing NOURISH/CULTIVATE pilot; no new motives, open-ended autonomy or social emergence demonstrated.',
  productionWorldUntouched:true,offline:true,comparisons};
}

if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href){
 const result=await runAgencyAblation(parseAuditArguments());
 console.log(JSON.stringify(result,null,2));
}
