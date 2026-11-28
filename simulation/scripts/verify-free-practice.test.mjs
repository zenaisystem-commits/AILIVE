import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFreePracticeArgs,runFreePractice} from './verify-free-practice.mjs';
test('AP06 audit rejects unknown, duplicate and invalid arguments',()=>{
 assert.deepEqual(parseFreePracticeArgs([]),{minutes:1440,seed:17,mode:'open'});
 assert.deepEqual(parseFreePracticeArgs(['--minutes','4320','--mode','auto-governed','--seed','41']),{minutes:4320,seed:41,mode:'auto-governed'});
 assert.equal(parseFreePracticeArgs(['--mode','open-house']).mode,'open-house');
 for(const args of [['--minutes','0'],['--minutes','10081'],['--minutes','3.5'],['--mode','other'],['--seed','-1'],['--seed'],['--seed','1','--seed','2'],['--world','live'],['seed','17']])assert.throws(()=>parseFreePracticeArgs(args));
});
test('AP06 smoke: all six residents, no commanded practice and strict SQLite reopen', {timeout:30000},async()=>{
 const report=await runFreePractice({minutes:3,seed:17,mode:'open'});
 assert.equal(report.status,'OBSERVED');assert.equal(report.restarted,true);
 assert.equal(report.final.minute-report.initial.minute,3);
 assert.equal(Object.keys(report.initial.actors).length,6);
 assert.equal(report.initial.governance,false);assert.equal(report.final.governance,false);
 assert.equal(report.final.receipts.length,0);assert.equal(report.final.structures.length,0);
 assert.equal(report.diagnostics.requestedMinutes,3);
 assert.equal(report.timeBudget.minutes,3);
 for(const a of Object.values(report.timeBudget.actors))assert.equal(Object.values(a.counts).reduce((x,y)=>x+y,0),3);
 assert.equal(report.studyFailuresDropped,0);
 assert.ok(Object.keys(report.diagnostics.goalPilotDecisions).length>0);
 assert.equal(report.diagnostics.workshopPilotDecisions.NO_WORKSHOP_PLAN,3);
 assert.match(report.proof.stateHash,/^[0-9a-f]{64}$/);
});

test('host diagnostic read/reset is not a world action', {timeout:30000},async()=>{
 const {createSandboxServer}=await import('../sandbox-web/server.mjs');
 const app=createSandboxServer({port:0,databaseFile:':memory:',seed:17,layoutRevision:'P07',memoryRuleVersion:4,goalPilotPersonIds:['nora'],goalPilotGoalId:'OPEN',workshopPilotPersonIds:['nora'],workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2});
 try{
  app.advance(3);const frame=app.world.frame(),proof=app.world.verify();
  const measured=app.performanceDiagnostics();assert.equal(measured.requestedMinutes,3);
  assert.ok(Object.keys(measured.goalPilotDecisions).length>0);
  assert.equal(measured.workshopPilotDecisions.NO_WORKSHOP_PLAN,3);
  const cleared=app.performanceDiagnostics();assert.equal(cleared.requestedMinutes,0);
  assert.deepEqual(cleared.goalPilotDecisions,{});assert.deepEqual(cleared.workshopPilotDecisions,{});
  assert.deepEqual(app.world.frame(),frame);assert.deepEqual(app.world.verify(),proof);
 }finally{await app.stop();}
});

test('AP06.3 curiosity is opt-in, V4-only and can reopen without migration',{timeout:30000},async()=>{
 const {createSandboxServer}=await import('../sandbox-web/server.mjs');
 assert.throws(()=>createSandboxServer({port:0,memoryRuleVersion:3,goalPilotGoalId:'OPEN_CURIOUS'}),/CURIOSITY_V2_REQUIRES_MEMORY_V4/);
 const report=await runFreePractice({minutes:3,seed:41,mode:'open-curious'});
 assert.equal(report.configuration.goalPilotGoalId,'OPEN_CURIOUS');assert.equal(report.configuration.enableHousePractice,true);assert.equal(report.configuration.autoDevelopment,false);
 assert.equal(report.restarted,true);assert.equal(report.final.receipts.length,0);
});

test('AP06.5 coordinated pilot retains a verified journal and trusted movement attribution',{timeout:30000},async()=>{
 const report=await runFreePractice({minutes:12,seed:17,mode:'open-coordinated'});
 assert.equal(report.configuration.coordinateActivities,true);assert.equal(report.restarted,true);
 assert.ok(report.movementAudit.routes.length>0);assert.equal(report.timeBudget.minutes,12);
 for(const row of report.movementAudit.routes)assert.ok(Number.isSafeInteger(row.seq)&&row.commandKey);
});

test('AP06.5b purpose-driven pilot is explicit and preserves canonical reopen',{timeout:30000},async()=>{
 const {createSandboxServer}=await import('../sandbox-web/server.mjs');
 assert.throws(()=>createSandboxServer({purposeDrivenProperty:true}),/PROPERTY_PURPOSE_REQUIRES_COORDINATION/);
 const report=await runFreePractice({minutes:12,seed:17,mode:'open-purpose'});
 assert.equal(report.configuration.purposeDrivenProperty,true);assert.equal(report.restarted,true);
 assert.equal(report.movementAudit.counts.PROPERTY_ERRAND,undefined);
 assert.equal(report.movementAudit.schemaVersion,2);
});

test('AP06.9 separates simulation and repeatable strict audit without changing the world', {timeout:60000},async()=>{
 const {auditPreparedFreePractice}=await import('./verify-free-practice.mjs');
 const {readFileSync,writeFileSync,rmSync}=await import('node:fs');
 const {join}=await import('node:path');
 const options={minutes:12,seed:17,mode:'open-interests'};
 const direct=await runFreePractice(options);
 const partial=await runFreePractice(options,{prepareOnly:true});
 const marker=join(partial.fixtureDir,'alw-free-practice-audit-v1.json');
 try{
  assert.equal(partial.status,'PARTIAL');assert.equal(partial.stage,'SIMULATION_COMPLETE_AUDIT_PENDING');
  assert.equal(partial.measurement.phases.strictVerifyBeforeClose,undefined);
  const original=readFileSync(marker,'utf8');
  const bad=JSON.parse(original);bad.fingerprint='changed';writeFileSync(marker,JSON.stringify(bad));
  await assert.rejects(auditPreparedFreePractice(partial.fixtureDir),/FIXTURE_RUNTIME_MISMATCH/);
  writeFileSync(marker,original);
  const changed=JSON.parse(original);changed.frame.simMinute++;writeFileSync(marker,JSON.stringify(changed));
  await assert.rejects(auditPreparedFreePractice(partial.fixtureDir));
  writeFileSync(marker,original);
  const audited=await auditPreparedFreePractice(partial.fixtureDir);
  assert.equal(audited.status,'OBSERVED');assert.equal(audited.restarted,true);
  for(const key of ['proof','final','timeBudget','outcomes','interests','memories','movementAudit'])assert.deepEqual(audited[key],direct[key],key);
  assert.ok(audited.measurement.phases.strictVerify.cpuMs>=0);
  const again=await auditPreparedFreePractice(partial.fixtureDir);assert.deepEqual(again.proof,audited.proof);
 }finally{rmSync(partial.fixtureDir,{recursive:true,force:true});}
});

test('AP06.9 rejects paths outside generated fixture folders',async()=>{
 const {auditPreparedFreePractice}=await import('./verify-free-practice.mjs');
 await assert.rejects(auditPreparedFreePractice(process.cwd()),/UNSAFE_FIXTURE_DIR/);
});

test('AP06.9b resumes separate closed segments with identical evidence and rejects modified checkpoints',{timeout:60000},async()=>{
 const {auditPreparedFreePractice}=await import('./verify-free-practice.mjs');
 const {readFileSync,writeFileSync,rmSync,mkdirSync,rmdirSync}=await import('node:fs');
 const {join}=await import('node:path');
 const opts={minutes:12,seed:17,mode:'open-interests'};
 const first=await runFreePractice(opts,{segmentMinutes:5});const dir=first.fixtureDir;
 const marker=join(dir,'alw-free-practice-resume-v1.json');
 try{
  assert.equal(first.status,'PARTIAL');assert.equal(first.completed,5);
  const original=readFileSync(marker,'utf8'),changed=JSON.parse(original);changed.saved.completed=6;
  writeFileSync(marker,JSON.stringify(changed));await assert.rejects(runFreePractice(opts,{resumeDir:dir,segmentMinutes:4}),/FIXTURE_CHECKPOINT_DIGEST_MISMATCH/);writeFileSync(marker,original);
  const db=join(dir,changed.saved.db),bytes=readFileSync(db);writeFileSync(db,Buffer.concat([bytes,Buffer.from('changed')]));
  await assert.rejects(runFreePractice(opts,{resumeDir:dir,segmentMinutes:4}),/FIXTURE_DATABASE_DIGEST_MISMATCH/);writeFileSync(db,bytes);
  mkdirSync(join(dir,'segment.lock'));await assert.rejects(runFreePractice(opts,{resumeDir:dir,segmentMinutes:4}),/EEXIST/);rmdirSync(join(dir,'segment.lock'));
  const second=await runFreePractice(opts,{resumeDir:dir,segmentMinutes:4});assert.equal(second.completed,9);
  const final=await runFreePractice(opts,{resumeDir:dir,segmentMinutes:3});assert.equal(final.stage,'SIMULATION_COMPLETE_AUDIT_PENDING');
  const actual=await auditPreparedFreePractice(dir),expected=await runFreePractice(opts);
  const json=x=>JSON.parse(JSON.stringify(x));
  for(const key of ['proof','initial','final','samples','timeBudget','outcomes','interests','memories','movementAudit','studyFailures','leisureEvidence'])assert.deepEqual(json(actual[key]),json(expected[key]),key);
  for(const key of ['advanceCalls','requestedMinutes','optionalTaskSelections','goalPilotDecisions','workshopPilotDecisions'])assert.deepEqual(actual.diagnostics[key],expected.diagnostics[key],key);
  assert.deepEqual(actual.measurement.segments.map(s=>s.completed),[5,9,12]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
