#!/usr/bin/env node
/** Isolated fixture: explicit journal migration, normal host dispatch, no production save. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createLivingCore} from '../index.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {makeHouseSeed} from '../sandbox-web/house-fixture.mjs';
import {gardenExportedUnits,gardenExportIncome,gardenCrop,gardenCropId,gardenJobs} from '../dist/core/domain-garden.js';
import {livelihoodCompletionCount} from '../dist/core/domain-livelihood.js';
const [seedArg='17',minutesArg='360',profile='v2']=process.argv.slice(2);
const seed=Number(seedArg),minutes=Number(minutesArg);
assert.ok(Number.isSafeInteger(seed)&&seed>=0&&seed<=1000000);
assert.ok(Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=4320);
assert.ok(['legacy','v2'].includes(profile));
const dir=mkdtempSync(join(tmpdir(),'alw-founder-freerun-')),databaseFile=join(dir,'world.sqlite');
const config={databaseFile,port:0,seed,layoutRevision:'P07',enableGovernance:true,autoDevelopment:true,foundingDraw:seed%6,verificationRun:true};
const genesis=makeHouseSeed(seed,'everyday',4,3,'P07');
let app,elapsed=0,stage='bootstrap';const samples=[],reopens=[];const start=performance.now();
// Optional test-only atomic progress artifact. Partial snapshots are never PASS.
const progressFile=process.env.ALW_FREERUN_PROGRESS_FILE;
function report(result='INCOMPLETE',error){
 return {profile,seed,minutes,elapsed,result,stage,seconds:+((performance.now()-start)/1000).toFixed(1),samples,reopens,...(error?{error}:{} )};
}
function progress(result='INCOMPLETE',error){
 if(!progressFile)return;
 const temporary=`${progressFile}.${process.pid}.tmp`;
 writeFileSync(temporary,JSON.stringify(report(result,error))+'\n');renameSync(temporary,progressFile);
}
function sample(w){
 const f=w.frame(),life=w.lifeState(),h=w.householdState(),water=w.waterState(),care=w.careState(),work=w.livelihoodState(),g=w.gardenState(),authority=w.founderAuthorityState();
 assert.equal(f.worldId,genesis.worldId);assert.equal(f.simMinute,480+elapsed);
 if(profile==='v2'){assert.equal(authority.ruleVersion,2);assert.deepEqual(authority.founderIds,genesis.people.map(p=>p.id).sort());}else assert.ok(!authority);
 assert.equal(water.config.openingWater+water.recharged,water.waterAvailable+water.canisterWater+water.deposited);
 for(const [id,n] of Object.entries(life.hunger))assert.ok(n>=0&&n<=100,`invalid hunger ${id}`);
 return {elapsed,simMinute:f.simMinute,version:f.worldVersion,population:f.residents.length,cottage:w.cottageState(),hunger:life.hunger,foodStock:life.fridge.stock,foodConsumed:life.consumed,foodDepot:life.supply.remaining,foodSupply:{delivered:life.supply.delivered,task:life.supply.task},water:{well:water.waterAvailable,tank:care.waterRemaining,deposited:water.deposited,recharged:water.recharged,canister:water.canisterWater,custody:w.propertyState().items['water-canister'].location,task:water.task,block:water.block,candidates:water.candidates,relayCandidates:water.relayCandidates,recent:water.history.slice(-8),catchment:water.catchment??null},money:{balanceCents:h.balanceCents,reservedCents:h.reservedCents,spentCents:h.spentCents,projectReservedCents:h.projectReservedCents??0,projectSpentCents:h.projectSpentCents??0,workIncomeCents:work.earnedCents,exportIncomeCents:gardenExportIncome(g)},work:{completed:livelihoodCompletionCount(work),available:work.availableOffers,recurring:work.recurring??null,active:work.active??null,authorization:work.authorization??null,workerNeeds:work.active?{hunger:life.hunger[work.active.actorId],...care.needs[work.active.actorId]}:null,workerCare:work.active?Object.values(care.rooms??{}).find(r=>r.reservation?.personId===work.active.actorId||r.session?.personId===work.active.actorId)??null:null},garden:{harvested:g.harvested,stored:g.stored,consumed:g.consumed,exported:gardenExportedUnits(g),seeds:g.seeds,plots:g.plots.map(p=>({id:p.id,cropId:gardenCropId(p)??null,plantedAt:p.plantedAt,tendedAt:p.tendedAt,readyAt:p.plantedAt===null?null:p.plantedAt+gardenCrop(p).growth,harvested:p.harvested})),jobs:gardenJobs(g)},mandates:authority?.mandates??{},construction:Object.values(w.constructionState()?.projects??{}).map(p=>({id:p.id,status:p.status})),activities:f.residents.map(r=>({id:r.id,activity:r.activity,tile:r.localTile??null,goal:r.localGoal??null}))};
}
async function reopen(){const before=app.world.verify();await app.stop();app=null;app=createSandboxServer(config);const after=app.world.verify();assert.deepEqual(after,before);reopens.push({elapsed,version:after.version,events:after.events,stateHash:after.stateHash});}
try{
 const core=createLivingCore({databaseFile});try{core.createWorld(genesis);if(profile==='v2'){core.enableFounderAuthority(genesis.worldId);core.upgradeFounderApprovalPolicy(genesis.worldId);}}finally{core.close();}
 app=createSandboxServer(config);samples.push(sample(app.world));progress();if(process.env.ALW_TRACE_SAMPLES==='1')console.error(JSON.stringify(samples.at(-1)));
 const midpoint=Math.ceil(minutes/120)*60;
 while(elapsed<minutes){stage='advance';const n=Math.min(60,minutes-elapsed);app.advance(n);elapsed+=n;stage='sample';samples.push(sample(app.world));progress();if(process.env.ALW_TRACE_SAMPLES==='1')console.error(JSON.stringify(samples.at(-1)));console.error(`[${profile}] seed=${seed} ${elapsed}/${minutes} events=${samples.at(-1).version}`);if(elapsed===midpoint&&elapsed<minutes){stage='midpoint replay';progress();await reopen();progress();}}
 stage='final replay';progress();await reopen();assert.deepEqual(sample(app.world),samples.at(-1));progress('PASS_INTEGRITY');
 console.log(JSON.stringify({profile,seed,minutes,elapsed,result:'PASS_INTEGRITY',seconds:+((performance.now()-start)/1000).toFixed(1),samples,reopens}));
}catch(e){try{progress('FAIL',String(e.stack??e));}catch(reportError){console.error('Progress report write failed:',String(reportError));}console.log(JSON.stringify({profile,seed,minutes,elapsed,result:'FAIL',stage,error:String(e.stack??e),samples,reopens}));process.exitCode=1;}finally{try{if(app)await app.stop();}finally{rmSync(dir,{recursive:true,force:true});}}
