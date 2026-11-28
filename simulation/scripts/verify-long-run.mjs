#!/usr/bin/env node
/**
 * Opt-in, deterministic test of the canonical AI-Living-World-Main world over HTTP.
 * Every seed uses its own *test fixture* SQLite journal, never production data.
 *
 * One-shot: node scripts/verify-long-run.mjs --layout P07 --minutes 90 --seeds 73
 * Resumable: add --state-dir <new absolute path under the OS temp directory> --max-steps 1.
 * To continue, repeat the command with --resume.
 *
 * The journal, not the manifest, is the authority on elapsed simulation time.
 * A partial run prints PARTIAL, never PASS. Tests cannot run against package data/.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {HOUSE_LAYOUTS} from '../sandbox-web/layout-registry.mjs';
import {sampleFoodLiveness} from './food-liveness.mjs';
import {projectGardenCycleEvidence} from '../sandbox-web/garden-cycle-evidence.mjs';

const token='long-run-test-token-123456789';
const markerName='alw-longrun-fixture-v1.json';
const format='alw-longrun-fixture-v1';
// A resumable fixture is a deterministic test trace, not a live game save. Mixing
// runtime versions can silently invalidate comparisons. Include every runtime
// JS module in the simulation engine; deliberately ignore test-only files.
const simulationRoot=resolve(fileURLToPath(new URL('..',import.meta.url)));
function fingerprintRuntime(){
  const hash=createHash('sha256');
  const roots=['adapters','dist','sandbox-web'].map(dir=>join(simulationRoot,dir));
  const files=[join(simulationRoot,'index.mjs'),fileURLToPath(import.meta.url),
    fileURLToPath(new URL('./food-liveness.mjs',import.meta.url))];
  function walk(folder){
    for(const item of readdirSync(folder,{withFileTypes:true})){
      const path=join(folder,item.name);
      if(item.isDirectory())walk(path);
      else if(item.isFile()&&/\.(js|mjs)$/.test(item.name)&&!item.name.endsWith('.test.mjs'))files.push(path);
      else if(item.isSymbolicLink())throw new Error(`Unexpected symlink in runtime tree: ${path}`);
    }
  }
  for(const root of roots)walk(root);
  for(const file of files.sort()){
    hash.update(relative(simulationRoot,file));hash.update('\0');
    hash.update(readFileSync(file));hash.update('\0');
  }
  return hash.digest('hex');
}
const codeFingerprint=fingerprintRuntime();
function option(name, fallback) {
  const idx=process.argv.indexOf(`--${name}`);
  if(idx<0)return fallback;
  if(idx+1>=process.argv.length)throw new Error(`Missing value for --${name}`);
  return process.argv[idx+1];
}
const has=name=>process.argv.includes(`--${name}`);
const minutes=Number(option('minutes','60'));
const seeds=option('seeds','17,41').split(',').map(Number);
const layoutRevision=option('layout','P06');
const chunkMinutes=Number(option('chunk-minutes','60'));
const maxSteps=Number(option('max-steps',has('verify-only')?'0':String(Number.MAX_SAFE_INTEGER)));
const stateDirOption=option('state-dir',null);
const resume=has('resume');
const verifyOnly=has('verify-only');
// Optional multi-resident garden experiment. Defaults are unchanged.
const goalPilotPeopleText=option('goal-pilot-people',null);
const goalPilotPeople=goalPilotPeopleText===null?null:goalPilotPeopleText.split(',');
const goalPilotGoal=option('goal-pilot-goal','AUTO');
const requireGardenCycle=has('require-garden-cycle');
if(goalPilotPeople!==null&&(goalPilotPeople.length<1||goalPilotPeople.length>8||
   new Set(goalPilotPeople).size!==goalPilotPeople.length||
   goalPilotPeople.some(x=>!/^[a-z][a-z0-9_-]{0,50}$/.test(x)))||
  !['AUTO','NOURISH','CULTIVATE'].includes(goalPilotGoal)||
  (requireGardenCycle&&(layoutRevision!=='P07'||minutes<2880||!goalPilotPeople))||
  (!goalPilotPeople&&(has('goal-pilot-goal')||requireGardenCycle)))
 throw new Error('Invalid garden pilot options or garden cycle horizon');
if(!Number.isSafeInteger(minutes)||minutes<1||minutes>20160||
 !seeds.length||seeds.length>10||seeds.some(x=>!Number.isSafeInteger(x)||x<0||x>1_000_000)||
 new Set(seeds).size!==seeds.length||!Object.hasOwn(HOUSE_LAYOUTS,layoutRevision)||
 !Number.isSafeInteger(chunkMinutes)||chunkMinutes<1||chunkMinutes>60||
 (!Number.isSafeInteger(maxSteps)||maxSteps<(verifyOnly?0:1))||
 (verifyOnly&&(!resume||!stateDirOption))||
 (resume&&!stateDirOption)||(!stateDirOption&&has('max-steps')))
  throw new Error('Invalid --layout, --minutes, --seeds, --chunk-minutes or --max-steps / --resume requires --state-dir');

// Strong guardrail: persistent test fixtures must be *new* paths inside OS temp.
// Accept the OS temp directory alias (macOS: /var -> /private/var).
// Never follow a user-created symlink inside the temp directory.
let stateDir=null, manifest=null, manifestPath=null;
if(stateDirOption){
  if(!isAbsolute(stateDirOption))throw new Error('--state-dir must be absolute');
  const requested=resolve(stateDirOption);
  const tempRoot=resolve(tmpdir());
  const base=realpathSync(tempRoot);
  stateDir=requested.startsWith(tempRoot+sep)?join(base,relative(tempRoot,requested)):requested;
  const parent=dirname(stateDir);
  if(!stateDir.startsWith(base+sep)||realpathSync(parent)!==parent)
    throw new Error('--state-dir must be a direct or nested location under OS temp');
  manifestPath=join(stateDir,markerName);
  if(resume){
    if(!existsSync(stateDir)||lstatSync(stateDir).isSymbolicLink()||realpathSync(stateDir)!==stateDir||!existsSync(manifestPath))
      throw new Error('Cannot resume: missing or unsafe long-run fixture directory/marker');
    manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
    assert.equal(manifest.format,format,'Fixture marker format mismatch');
    assert.equal(manifest.minutes,minutes,'Target duration mismatch');
    assert.deepEqual(manifest.seeds,seeds,'Seed list/order mismatch');
    assert.equal(manifest.codeFingerprint,codeFingerprint,'Runtime changed since fixture creation; restart test with a fresh fixture');
    assert.equal(manifest.layoutRevision,layoutRevision,'Layout mismatch');
    assert.deepEqual(manifest.goalPilotPeople??null,goalPilotPeople,'Garden pilot cohort mismatch');
    assert.equal(manifest.goalPilotGoal??'AUTO',goalPilotGoal,'Garden pilot goal mismatch');
    assert.equal(manifest.requireGardenCycle??false,requireGardenCycle,'Garden cycle requirement mismatch');
    // Reject malformed checkpoint metadata before opening any persisted journal.
    for(const [seed,checkpoint] of Object.entries(manifest.checkpoints??{})){
      assert.ok(seeds.includes(Number(seed))&&String(Number(seed))===seed,`Unknown checkpoint seed: ${seed}`);
      assert.ok(Number.isSafeInteger(checkpoint.elapsed)&&checkpoint.elapsed>=0&&checkpoint.elapsed<=minutes,`Invalid elapsed checkpoint for seed=${seed}`);
      assert.match(checkpoint.stateHash,/^[a-f0-9]{64}$/,`Invalid checkpoint hash for seed=${seed}`);
      assert.ok(Number.isSafeInteger(checkpoint.version)&&checkpoint.version>=0,`Invalid checkpoint version for seed=${seed}`);
    }
  }else{
    if(existsSync(stateDir))throw new Error('Refusing to overwrite existing fixture directory; use --resume');
    mkdirSync(stateDir,{mode:0o700});
    manifest={format,minutes,seeds,layoutRevision,goalPilotPeople,goalPilotGoal,requireGardenCycle,codeFingerprint,checkpoints:{}};
    saveManifest();
  }
}
function saveManifest(){
  if(!manifestPath)return;
  const tmp=manifestPath+'.new';
  writeFileSync(tmp,JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
  renameSync(tmp,manifestPath);
}
function assertFixtureFile(file){
  const entry=lstatSync(file,{throwIfNoEntry:false});
  if(entry&&!entry.isFile())
    throw new Error('Unsafe test database path');
}
const check=(w,seed,minute,{verifiedAudit=null,includeFoodLiveness=false}={})=>{
  const tag=`seed=${seed} minute=${minute}`;
  const snap=w.frame();
  assert.equal(snap.worldId,'ai-living-world-main',tag);
  assert.equal(snap.residents.length,6,tag);
  assert.equal(snap.simMinute,480+minute,tag);
  const life=w.lifeState(),h=w.householdState(),water=w.waterState(),work=w.livelihoodState();
  assert.ok(life&&h&&water&&work,tag);
  for(const food of ['bread','apple']){
    const inv=Object.values(life.residents).reduce((total,r)=>total+r.inventory[food],0);
    assert.equal(life.fridge.stock[food]+life.consumed[food]+inv,
      life.openingStock[food]+life.supply.delivered[food],`${tag} life ${food}`);
    const onRoute=life.supply.task?.phase==='DELIVER'&&life.supply.task.food===food?
      life.supply.task.quantity:0;
    assert.equal(life.supply.remaining[food]+life.supply.delivered[food]+onRoute,
      life.supply.opening[food]+h.delivered[food],`${tag} supply ${food}`);
    assert.equal(h.marketAvailable[food]+h.marketReserved[food]+h.delivered[food],
      h.marketOpening[food]+(h.marketProduction?.produced[food]??0),`${tag} market ${food}`);
    assert.ok(life.fridge.stock[food]>=0&&life.supply.remaining[food]>=0,tag);
  }
  assert.equal(h.balanceCents+h.reservedCents+h.spentCents+(water.catchment?.costCents??0),
    h.openingBudgetCents+work.earnedCents,`${tag} household currency`);
  assert.equal(water.config.openingWater+water.recharged,
    water.waterAvailable+water.canisterWater+water.deposited,`${tag} water conservation`);
  for(const [id,hunger] of Object.entries(life.hunger))
    assert.ok(hunger>=0&&hunger<=100,`${tag} hunger ${id}=${hunger}`);
  // verify() replays and checks the entire SQLite event journal. Keep the
  // canonical proof and reuse it for the manifest; replaying a second time
  // after every segment becomes increasingly expensive as history grows.
  // Only reuse a proof produced by this runner for this exact, unchanged
  // journal checkpoint (e.g. immediately after a cold-reopen verify).
  const auditStart=performance.now();
  const audit=verifiedAudit??w.verify();
  const auditSeconds=verifiedAudit===null?(performance.now()-auditStart)/1000:0;
  assert.ok(audit.stateHash,`${tag} world verification`);
  return {status:{version:snap.worldVersion,simMinute:snap.simMinute,consumed:life.consumed,
    foodStock:life.fridge.stock,waterRemaining:water.waterAvailable,
    marketProduction:h.marketProduction??null,accountBalanceCents:h.balanceCents,workIncomeCents:work.earnedCents,
    ...(includeFoodLiveness?{foodLiveness:sampleFoodLiveness(w,HOUSE_LAYOUTS[layoutRevision].HOUSE_LAYOUT,snap,life)}:{}),
    ...(goalPilotPeople?{gardenCycle:projectGardenCycleEvidence(w.gardenState(),snap.simMinute)}:{})},audit,auditSeconds};
};
async function advance(port,w,n){
  const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
    method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({minutes:n,expectedVersion:w.frame().worldVersion})});
  if(response.status!==200)throw new Error(`advance HTTP ${response.status}: ${(await response.text()).slice(0,500)}`);
  await response.arrayBuffer();
}
let steps=0;
async function runSeed(seed,stepAllowance=Number.MAX_SAFE_INTEGER){
  const tmp=stateDir??mkdtempSync(join(tmpdir(),`alw-longrun-${seed}-`));
  const db=join(tmp,stateDir?`seed-${seed}.sqlite`:'world.sqlite');
  assertFixtureFile(db);
  let app,elapsed=0,completed=false;
  const totals={httpAdvanceSeconds:0,auditSeconds:0,coldReopenSeconds:0};
  const start=performance.now();
  try{
    app=createSandboxServer({port:0,seed,databaseFile:db,token,layoutRevision,
      ...(goalPilotPeople?{goalPilotPersonIds:goalPilotPeople,goalPilotGoalId:goalPilotGoal}:{})});
    let port=await app.start();
    elapsed=app.world.frame().simMinute-480;
    assert.ok(Number.isSafeInteger(elapsed)&&elapsed>=0&&elapsed<=minutes,`Unexpected persisted elapsed time for seed=${seed}`);
    // One complete validation suffices for both the crash-resume manifest
    // comparison and this checkpoint's conservation invariants.
    const initialProof=check(app.world,seed,elapsed);
    let latestProof=initialProof.audit;
    totals.auditSeconds+=initialProof.auditSeconds;
    const previous=manifest?.checkpoints[String(seed)];
    if(previous){
      assert.ok(elapsed>=previous.elapsed,`Journal rolled back compared with marker for seed=${seed}`);
      if(elapsed===previous.elapsed)
        assert.equal(latestProof.stateHash,previous.stateHash,`Fixture digest mismatch for seed=${seed}`);
      if(elapsed>previous.elapsed)
        console.error(`[longrun] RECOVERED_UNRECORDED_PROGRESS seed=${seed}: marker=${previous.elapsed} journal=${elapsed}`);
    }
    // A bounded single invocation may revisit a seed on the second sweep. Only
    // the seed's FIRST open is fresh; later opens have verified checkpoints.
    if(!resume&&stateDir&&!previous)assert.equal(elapsed,0,'Fresh fixture must not contain simulated history');
    const restartAfter=Math.ceil(minutes/120)*60;
    let seedSteps=0;
    while(elapsed<minutes&&steps<maxSteps&&seedSteps<stepAllowance){
      const delta=Math.min(chunkMinutes,minutes-elapsed);
      const batchStart=performance.now();
      const advanceStart=performance.now();
      await advance(port,app.world,delta);
      const httpAdvanceSeconds=(performance.now()-advanceStart)/1000;
      totals.httpAdvanceSeconds+=httpAdvanceSeconds;
      elapsed+=delta;steps++;seedSteps++;
      // The state invariants and full audit must describe the same checkpoint.
      // No duplicate whole-journal replay here.
      const {status,audit,auditSeconds}=check(app.world,seed,elapsed,{includeFoodLiveness:true});
      latestProof=audit;
      totals.auditSeconds+=auditSeconds;
      if(manifest){
        manifest.checkpoints[String(seed)]={elapsed,stateHash:audit.stateHash,version:audit.version,
          foodLiveness:status.foodLiveness,
          ...(status.gardenCycle?{gardenCycle:status.gardenCycle}:{})};
        saveManifest();
      }
      console.error(`[longrun] seed=${seed} minute=${elapsed}/${minutes} events=${status.version} advanceSeconds=${httpAdvanceSeconds.toFixed(2)} auditSeconds=${auditSeconds.toFixed(2)} segmentSeconds=${((performance.now()-batchStart)/1000).toFixed(2)}`);
      if(status.gardenCycle)console.error(`[garden] seed=${seed} elapsed=${elapsed} completedCycles=${status.gardenCycle.completedCycles} stages=${status.gardenCycle.live.map(x=>x.plotId+':'+x.state).join(',')}`);
      const hungry=Object.entries(status.foodLiveness.residents).filter(([,r])=>r.hunger>=status.foodLiveness.hungerThreshold);
      if(hungry.length)console.error(`[food] seed=${seed} minute=${status.simMinute} ${JSON.stringify(Object.fromEntries(hungry))}`);
      if(!stateDir&&elapsed===restartAfter&&elapsed<minutes){
        const before=audit;
        console.error(`[longrun] seed=${seed} beginning midpoint restart at minute=${elapsed}`);
        const reopenStart=performance.now();
        await app.stop();app=null;
        app=createSandboxServer({port:0,seed,databaseFile:db,token,layoutRevision,
      ...(goalPilotPeople?{goalPilotPersonIds:goalPilotPeople,goalPilotGoalId:goalPilotGoal}:{})});port=await app.start();
        totals.coldReopenSeconds+=(performance.now()-reopenStart)/1000;
        const restartAuditStart=performance.now();
        const reopenedProof=app.world.verify();
        assert.deepEqual(reopenedProof,before,`seed=${seed} restart must preserve canonical digest`);
        totals.auditSeconds+=(performance.now()-restartAuditStart)/1000;
        latestProof=reopenedProof;
        // The reopened journal was just fully verified; do not replay it again
        // when checking the very same checkpoint's resource invariants.
        check(app.world,seed,elapsed,{verifiedAudit:reopenedProof});
        console.error(`[longrun] seed=${seed} midpoint successfully reopened`);
      }
    }
    completed=elapsed===minutes;
    if(completed){
      // The final segment (or startup checkpoint on a completed resume) has
      // already passed a whole-journal replay. No state changed since then.
      const before=latestProof;
      const reopenStart=performance.now();
      await app.stop();app=null;
      app=createSandboxServer({port:0,seed,databaseFile:db,token,layoutRevision,
      ...(goalPilotPeople?{goalPilotPersonIds:goalPilotPeople,goalPilotGoalId:goalPilotGoal}:{})});await app.start();
      totals.coldReopenSeconds+=(performance.now()-reopenStart)/1000;
      const reopenAuditStart=performance.now();
      const reopenedProof=app.world.verify();
      assert.deepEqual(reopenedProof,before,`seed=${seed} final cold reopen`);
      totals.auditSeconds+=(performance.now()-reopenAuditStart)/1000;
      const {status}=check(app.world,seed,elapsed,{verifiedAudit:reopenedProof,includeFoodLiveness:true});
      if(requireGardenCycle){
        // A full four-receipt cycle in the retained history is conclusive even
        // when *older, unrelated* garden records have been archived. Only the
        // reconstruction of earlier cycles becomes incomplete after archival.
        // Never infer completion from archive counters or a mature plot alone.
        assert.ok(status.gardenCycle?.completedCycles>=1,
          `No complete PLANTED/TENDED/PICKED/STORED cycle in retained canonical receipts: seed=${seed}, elapsed=${elapsed}, archivedRecords=${status.gardenCycle?.archivedRecords??'unknown'}`);
      }
      const timing=Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,+v.toFixed(2)]));
      console.log(JSON.stringify({seed,layoutRevision,minutes,elapsedSeconds:+((performance.now()-start)/1000).toFixed(1),
        worldHash:before.stateHash,events:before.events,status,timing}));
    }
    if(verifyOnly)console.log(`VERIFIED: seed=${seed} journal minute=${elapsed}/${minutes}; no advancement`);
    return completed;
  }finally{
    if(app)await app.stop();
    if(!stateDir)rmSync(tmp,{recursive:true,force:true});
  }
}
// Prioritize the least advanced journal when a run is bounded. Without this,
// --max-steps 1 always advances the first seed and can starve every other seed
// for the entire 72h test. The journal is authoritative; checkpoints are only
// scheduling hints and are validated against SQLite by runSeed before advance.
const scheduledSeeds=stateDir&&maxSteps<Number.MAX_SAFE_INTEGER
  ? [...seeds].sort((a,b)=>(manifest?.checkpoints?.[String(a)]?.elapsed??0)
    -(manifest?.checkpoints?.[String(b)]?.elapsed??0))
  : seeds;
let completed=0;
// A bounded multi-seed run advances at most one segment per seed per sweep.
// Do not cold-open a seed after the global step budget has been exhausted.
// Unlimited and verify-only runs retain the original one-open-per-seed behavior.
if(!verifyOnly&&stateDir&&maxSteps<Number.MAX_SAFE_INTEGER&&seeds.length>1){
  const finished=new Set();
  while(steps<maxSteps&&finished.size<seeds.length){
    let advancedThisSweep=false;
    for(const seed of scheduledSeeds){
      if(steps>=maxSteps)break;
      if(finished.has(seed))continue;
      const before=steps;
      if(await runSeed(seed,1)){finished.add(seed);completed++;}
      if(steps>before)advancedThisSweep=true;
    }
    if(!advancedThisSweep)break;
  }
}else{
  for(const seed of scheduledSeeds){
    if(!verifyOnly&&steps>=maxSteps)break;
    if(await runSeed(seed))completed++;
  }
}
if(verifyOnly)console.log(`VERIFY_ONLY: ${seeds.length} journals opened and checked without advancing; full-duration result remains ${completed===seeds.length?'PASS':'PARTIAL'}.`);
else if(completed===seeds.length)
  console.log(`PASS: ${seeds.length} test seeds x ${minutes} simulation minutes; no production database accessed.`);
else
  console.log(`PARTIAL: ${completed}/${seeds.length} seed targets complete; ${steps} verified segment(s) this invocation; resume using --state-dir ... --resume. NO full-duration PASS claimed.`);
