#!/usr/bin/env node
/** Isolated Alpha-profile free run. No actor commands or injected resources. */
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,renameSync,rmSync,mkdirSync,readFileSync,realpathSync,lstatSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename,relative} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,ALPHA_HOME_ID,BASKET_RESEARCH_ID,validBasketResearch} from '../sandbox-web/alpha-home-profile.mjs';
import {prepareAlphaSave,prepareBasketResearchSave} from '../sandbox-web/alpha-home-save.mjs';
import {projectResourceAwareness} from '../sandbox-web/resource-awareness.mjs';
import {projectFinancialPressure} from '../sandbox-web/financial-reaction-policy.mjs';
import {createCashflowEvidence,readCashflowSnapshot} from './cashflow-evidence.mjs';
import {previewHouseholdFinances} from '../sandbox-web/financial-foresight.mjs';
import {createSupplyRouteEvidence,readIntervalEvents,readRoutePreview} from './supply-route-evidence.mjs';
import {createSupplyTransportEvidence} from './supply-transport-evidence.mjs';
import {createBasketWelfareEvidence,readBasketWelfare} from './basket-welfare-evidence.mjs';
import {createCollectionForecastEvidence} from './task-feasibility-evidence.mjs';
import {createPersonalSupplyEvidence,readStudyOutcomes} from './personal-supply-evidence.mjs';
import {createIntegratedLifeEvidence} from './integrated-life-evidence.mjs';
import {createActivityRecoveryEvidence} from './activity-recovery-evidence.mjs';
import {createSupplySelectionEvidence} from './supply-selection-evidence.mjs';
import {taskInterruption} from '../sandbox-web/task-interruption.mjs';
import {reflectPracticeExperience} from '../sandbox-web/practice-reflection.mjs';
import {reflectSocialExperience} from '../sandbox-web/contextual-social-reflection.mjs';
import {projectSocialClaimCredibility} from '../sandbox-web/social-claim-credibility.mjs';
import {projectSocialBeliefCorrection} from '../sandbox-web/social-belief-correction.mjs';
import {projectSocialExperience} from '../sandbox-web/social-experience-evidence.mjs';
import {projectIndividualExperience} from '../sandbox-web/individual-experience-evidence.mjs';
import {readPracticeLongitudinalSnapshot,summarizePracticeTimeline} from './practice-longitudinal-evidence.mjs';
import {projectGardenLiveness} from '../sandbox-web/task-liveness.mjs';
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
const target=Number(arg('--minutes','1440'));
const stateOption=arg('--state-dir',null),resume=process.argv.includes('--resume');
const segment=Number(arg('--segment-minutes',String(target)));
assert.ok(Number.isSafeInteger(segment)&&segment>0&&(segment%15===0||segment===target),'Invalid segment');
assert.ok(stateOption||!process.argv.includes('--segment-minutes'),'Segments require --state-dir');
assert.ok(!resume||stateOption,'Resume requires --state-dir');
const tempRoot=realpathSync(tmpdir());
const stateDir=stateOption?join(tempRoot,basename(stateOption)):null;
if(stateDir){assert.ok(resolve(stateOption)===join(resolve(tmpdir()),basename(stateOption))||resolve(stateOption)===stateDir,'Test directory must be a direct child of OS temp');assert.match(basename(stateDir),/^alw-alpha-week-[a-zA-Z0-9_-]+$/);assert.ok(!process.argv.includes('--report'),'Persistent report is stored inside test directory');}
const out=stateDir?join(stateDir,'progress.json'):resolve(arg('--report','alpha-maintenance-freerun.json'));
const maxSeconds=Number(arg('--max-seconds','3600'));
assert.ok(Number.isSafeInteger(target)&&target>=1&&target<=43200&&Number.isFinite(maxSeconds)&&maxSeconds>0,'Invalid horizon');
const research=arg('--basket-research',null),seed=Number(arg('--seed','17'));
assert.ok(research===null?seed===17:validBasketResearch(seed,research),'Invalid research mode or seed');
const cashflowEnabled=process.argv.includes('--cashflow-trace');
assert.ok(!cashflowEnabled||research,'Cashflow trace requires isolated research profile');
let cashflow=null,cashflowLast=null;
const financeEnabled=process.argv.includes('--financial-foresight-trace');
assert.ok(!financeEnabled||research,'Financial foresight trace requires isolated research profile');
const timing=process.argv.includes('--daily-planning-trace');
const feasibility=process.argv.includes('--feasibility-trace')||timing?createCollectionForecastEvidence({includeTiming:timing}):null;
assert.ok(!feasibility||research,'Feasibility trace requires isolated research profile');
const selection=process.argv.includes('--selection-trace')?createSupplySelectionEvidence():null;
assert.ok(!selection||research,'Selection trace requires isolated research profile');
const recoveryEnabled=process.argv.includes('--recovery-trace');
assert.ok(!recoveryEnabled||research,'Recovery trace requires isolated research profile');
let recovery=null;
const integratedEnabled=process.argv.includes('--integrated-life-trace');
assert.ok(!integratedEnabled||research,'Integrated life trace requires isolated research profile');
let integrated=null;
const personalSupplyEnabled=process.argv.includes('--personal-supply-trace');
assert.ok(!personalSupplyEnabled||research,'Personal supply trace requires isolated research profile');
let personalSupply=null;
const longitudinal=process.argv.includes('--longitudinal-practice-trace');
assert.ok(!longitudinal||research,'Longitudinal trace requires isolated research profile');
const reflectionEnabled=process.argv.includes('--practice-reflection-trace');
const experienceEnabled=process.argv.includes('--individual-experience-trace')||reflectionEnabled;
assert.ok(!experienceEnabled||research,'Individual experience trace requires isolated research profile');
function experienceSample(w){const f=w.frame();return {minute:f.simMinute,residents:f.residents.map(r=>projectIndividualExperience({npc:w.npc(r.id),personId:r.id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}))};}
function reflectionSample(sample){return {minute:sample.minute,residents:sample.residents.map(reflectPracticeExperience)};}
const beliefCorrectionEnabled=process.argv.includes('--social-belief-correction-trace');
assert.ok(!beliefCorrectionEnabled||research,'Belief correction trace requires isolated research profile');
function beliefCorrectionSample(w){const f=w.frame();return {minute:f.simMinute,residents:f.residents.map(r=>projectSocialBeliefCorrection({npc:w.npc(r.id),personId:r.id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}))};}
const claimCredibilityEnabled=process.argv.includes('--social-claim-credibility-trace');
assert.ok(!claimCredibilityEnabled||research,'Claim credibility trace requires isolated research profile');
function claimCredibilitySample(w){const f=w.frame();return {minute:f.simMinute,residents:f.residents.map(r=>projectSocialClaimCredibility({npc:w.npc(r.id),personId:r.id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}))};}
const socialReflectionEnabled=process.argv.includes('--social-reflection-trace');
const socialEnabled=process.argv.includes('--social-experience-trace')||socialReflectionEnabled;
assert.ok(!socialEnabled||research,'Social experience trace requires isolated research profile');
function socialSample(w){const f=w.frame();return {minute:f.simMinute,residents:f.residents.map(r=>projectSocialExperience({npc:w.npc(r.id),personId:r.id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}))};}
function socialReflectionSample(sample){return {minute:sample.minute,residents:sample.residents.map(reflectSocialExperience)};}
function recordExperience(w){if(beliefCorrectionEnabled)(report.socialBeliefCorrectionSamples??=[]).push(beliefCorrectionSample(w));if(claimCredibilityEnabled)(report.socialClaimCredibilitySamples??=[]).push(claimCredibilitySample(w));if(socialEnabled){const sample=socialSample(w);(report.socialExperienceSamples??=[]).push(sample);if(socialReflectionEnabled)(report.socialReflectionSamples??=[]).push(socialReflectionSample(sample));}if(longitudinal){(report.longitudinalPracticeSamples??=[]).push(readPracticeLongitudinalSnapshot(w));report.longitudinalPractice=summarizePracticeTimeline(report.longitudinalPracticeSamples);}if(experienceEnabled){const sample=experienceSample(w);(report.individualExperienceSamples??=[]).push(sample);if(reflectionEnabled)(report.practiceReflectionSamples??=[]).push(reflectionSample(sample));}}
const welfareEnabled=process.argv.includes('--welfare-trace');
assert.ok(!welfareEnabled||research,'Welfare trace requires isolated research profile');
// Persistent mode is intentionally limited to the plain offline Alpha Home profile.
const allowedPersistent=new Set(['--state-dir','--resume','--minutes','--max-seconds','--segment-minutes','--seed']);
if(stateDir)for(const x of process.argv.slice(2))if(x.startsWith('--'))assert.ok(allowedPersistent.has(x),'Unsupported persistent option: '+x);
function fingerprint(){const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));const hash=createHash('sha256');function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const p=join(dir,e.name);if(e.isDirectory()&&!['data','node_modules','__pycache__'].includes(e.name))walk(p);else if(e.isFile()&&/\.(js|mjs|json)$/.test(e.name)&&!e.name.endsWith('.test.mjs')){hash.update(relative(root,p));hash.update('\0');hash.update(readFileSync(p));hash.update('\0');}}}for(const d of ['simulation/adapters','simulation/dist','simulation/sandbox-web','simulation/scripts','mind','memory'])walk(join(root,d));for(const f of ['simulation/index.mjs','tools/world-checkpoint-key.mjs'])hash.update(readFileSync(join(root,f)));return hash.digest('hex');}
const safeFile=p=>{const st=lstatSync(p);assert.ok(st.isFile()&&st.nlink===1,'Unsafe test file');};
const dir=stateDir??mkdtempSync(join(tmpdir(),'alw-alpha-maintenance-run-'));
const lock=stateDir?join(dir,'.run-lock'):null;
let report={profile:research?BASKET_RESEARCH_ID:ALPHA_HOME_ID,seed,...(research?{researchMode:research}:{}),requestedMinutes:target,status:'PARTIAL',samples:[],verifiedCheckpoints:[],elapsedMinutes:0,mode:'offline autonomous engine dispatch; no external mind or manual actor commands'};
let db;
if(stateDir){
 if(!resume)mkdirSync(dir,{mode:0o700});
 assert.equal(realpathSync(dir),dir,'Unsafe fixture directory');const st=lstatSync(dir);assert.ok(st.isDirectory()&&(st.mode&0o077)===0,'Fixture directory must be private');mkdirSync(lock,{mode:0o700});
 try{
  const fp=fingerprint();
  if(resume){safeFile(out);report=JSON.parse(readFileSync(out,'utf8'));assert.equal(report.fixtureFormat,'alpha-home-week-v1');assert.equal(report.codeFingerprint,fp,'Runtime changed');assert.equal(report.profile,ALPHA_HOME_ID);assert.equal(report.seed,17);assert.equal(report.requestedMinutes,target,'Target changed');assert.equal(report.status,'PARTIAL_TIME_BUDGET','Only a clean paused run can resume');assert.ok(report.elapsedMinutes>0&&report.elapsedMinutes<target&&report.elapsedMinutes%15===0);const c=report.verifiedCheckpoints.at(-1);assert.equal(c?.elapsedMinutes,report.elapsedMinutes);assert.equal(c.coldReopen,true);assert.equal(report.samples.at(-1).minute,report.initialMinute+report.elapsedMinutes);}
  else {report.fixtureFormat='alpha-home-week-v1';report.codeFingerprint=fp;}
  if(resume){const d=join(dir,'simulation','data','alpha-home-v1');assert.equal(realpathSync(d),d);for(const name of readdirSync(d))safeFile(join(d,name));safeFile(join(d,'world.sqlite'));}
  ({db}=prepareAlphaSave(dir));
 }catch(e){rmSync(lock,{recursive:true});throw e;}
}else ({db}=research?prepareBasketResearchSave(dir,seed,research):prepareAlphaSave(dir));
const segmentEnd=Math.min(target,report.elapsedMinutes+segment);
const routeTrace=process.argv.includes('--route-trace')?createSupplyRouteEvidence():null;
const traceEnabled=process.argv.includes('--transport-trace')||!!routeTrace;
const trace=traceEnabled?createSupplyTransportEvidence():null;
let previousCarrier=null, routePrevious=null;
let welfare=null;
function observeTransport(w){
 if(!trace)return;
 const f=w.frame(),life=w.lifeState(),task=life.supply.task;
 const id=previousCarrier??task?.actorId;
 const actor=f.residents.find(r=>r.id===id);
 // Use the previous carrier for the ending interval, even on delivery/release.
 const current=f.residents.find(r=>r.id===task?.actorId);
 const interruption=task?taskInterruption(w,task.actorId):null;
 trace.observe({minute:f.simMinute,task,actor,endActor:actor,startActor:current,history:life.supply.history,signals:{care:interruption==='CARE',food:interruption==='FOOD',recovery:!!w.activityAuditState().actors[task?.actorId]?.recoveryRequired,route:!!current?.localGoal}});
 if(routeTrace){
  const key=task?JSON.stringify([task.actorId,task.food,task.startedAt,task.marketId??null,task.phase]):null;
  const events=routePrevious?readIntervalEvents(w,routePrevious.version,f.worldVersion):[];
  routeTrace.observe({minute:f.simMinute,version:f.worldVersion,task,actors:f.residents,events,history:life.supply.history,
   preview:task&&key!==routePrevious?.key?readRoutePreview(w,f,life,task):null});
  routePrevious={key,version:f.worldVersion};report.routeEvidence=routeTrace.report();
 }
 previousCarrier=task?.actorId??null;report.transportEvidence=trace.report();
}
let app;const start=performance.now();const previousWall=resume?(report.wallSeconds??0):0;let verifiedResume=!resume;
function save(){if(personalSupply)report.personalSupply=personalSupply.report();if((longitudinal||integrated)&&app){const d=app.performanceDiagnostics();if(longitudinal){const total=report.workshopDispatcherCounts??={};for(const [k,v] of Object.entries(d.workshopPilotDecisions))total[k]=(total[k]??0)+v;}if(integrated){integrated.drain(d);report.integratedLife=integrated.report();const counts=report.workshopReadiness??={};for(const [k,v] of Object.entries(d.workshopReadiness??{}))counts[k]=(counts[k]??0)+v;const failures=app.intents.drainStudyFailures();(report.studyFailures??=[]).push(...failures.records);report.studyFailuresDropped=(report.studyFailuresDropped??0)+failures.dropped;}}if(recovery)report.recoveryEvidence=recovery.report();if(selection)report.selectionEvidence=selection.report();report.wallSeconds=Math.round((previousWall+(performance.now()-start)/1000)*100)/100;writeFileSync(out+'.tmp',JSON.stringify(report,null,2)+'\n');renameSync(out+'.tmp',out);}
function open(){return createSandboxServer({databaseFile:db,port:0,seed,alphaHomeProfile:research?BASKET_RESEARCH_ID:ALPHA_HOME_ID,...(research?{basketResearchMode:research}:{}),...(selection?{supplySelectionObserver:row=>selection.observe(row)}:{}),...(personalSupplyEnabled?{basketReturnObserver:row=>personalSupply?.returnDecision(row)}:{}),...alphaHomeOptions()});}
function financeSample(w){const f=w.frame();return {minute:f.simMinute,preview:previewHouseholdFinances({life:w.lifeState(),household:w.householdState(),people:f.residents,cottage:w.cottageState?.(),minute:f.simMinute})};}
function recordCashflow(w){if(!cashflowEnabled)return;const next=readCashflowSnapshot(w);if(cashflow)cashflow.observe(next);else cashflow=createCashflowEvidence(next);cashflowLast=next;report.cashflowEvidence=cashflow.report();}
function recordFinance(w){if(financeEnabled){const row=financeSample(w);assert.equal(row.preview.status,'SCENARIOS_ONLY');(report.financialForesightSamples??=[]).push(row);}}
function sample(w){
 const f=w.frame(),l=w.lifeState(),h=w.householdState(),p=w.propertyState(),g=w.gardenState(),water=w.waterState(),work=w.livelihoodState(),m=p.maintenance,e=m.infrastructure.equipment;
 for(const food of ['bread','apple']){
  const inv=Object.values(l.residents).reduce((n,r)=>n+r.inventory[food],0);
  assert.equal(l.fridge.stock[food]+l.consumed[food]+inv,l.openingStock[food]+l.supply.delivered[food],`food conservation ${food}`);
  const transit=l.supply.task?.phase==='DELIVER'&&l.supply.task.food===food?l.supply.task.quantity:0;
  assert.equal(l.supply.remaining[food]+l.supply.delivered[food]+transit,l.supply.opening[food]+h.delivered[food],`supply conservation ${food}`);
 }
 assert.equal(water.config.openingWater+water.recharged,water.waterAvailable+water.canisterWater+water.deposited,'water conservation');
 assert.ok(h.balanceCents>=0&&h.reservedCents>=0,'nonnegative household funds'); // Complete ledger verified by canonical replay.
 for(const v of Object.values(l.hunger))assert.ok(v>=0&&v<=100);
 const audit=w.activityAuditState().actors,care=w.careState();
 const actors=f.residents.map(r=>({id:r.id,hunger:l.hunger[r.id],tile:r.localTile,goal:r.localGoal,
  energy:audit[r.id]?.energy??null,stress:audit[r.id]?.stress??null,recoveryRequired:audit[r.id]?.recoveryRequired??null,rest:audit[r.id]?.rest??null,
  activity:audit[r.id]?.activity??null,bladder:care.needs?.[r.id]?.bladder??null,hygiene:care.needs?.[r.id]?.hygiene??null}));
 for(const a of actors){assert.ok(Number.isFinite(a.energy)&&a.energy>=0&&a.energy<=100,'canonical energy missing');assert.ok(Number.isFinite(a.stress)&&a.stress>=0&&a.stress<=100,'canonical stress missing');}
 return {minute:f.simMinute,events:f.worldVersion,actors,food:l.fridge.stock,foodSupply:{task:l.supply.task,history:l.supply.history?.slice(-12)??[],remaining:l.supply.remaining,delivered:l.supply.delivered},consumed:l.consumed,produce:g.produce,water:{source:water.waterAvailable,canister:water.canisterWater,tank:w.careState().waterRemaining,task:water.task},cashCents:h.balanceCents,resourceAwareness:projectResourceAwareness(l,h,f.residents,w.cottageState?.(),f.simMinute),financialPressure:projectFinancialPressure(h.balanceCents,f.residents.length-(w.cottageState?.()?.residentId?1:0),h.pricesCents),earnedCents:work.earnedCents,condition:e.condition,toolDurability:m.durability,...(research?{basketCustody:Object.values(p.items).filter(i=>i.kind==='basket').map(i=>({id:i.id,location:i.location,condition:i.condition})),basketReceipts:p.history.filter(r=>/^prop-basket-supply-(take|return)-/.test(r.id)),basketLoads:l.supply.history.filter(r=>r.basketId!==undefined)}:{}),equipmentJob:e.job,toolJob:m.job,orders:m.orders.length,services:m.services.contracts.length,trade:m.trade.contracts.length,proposals:Object.keys(w.communityConsentState()?.proposals??{}).length,gardenJobs:g.advanced.jobs,gardenLiveness:projectGardenLiveness(w,f),plots:g.plots.map(x=>({id:x.id,crop:x.selectedCrop,plantedAt:x.plantedAt,tendedAt:x.tendedAt}))};
}
async function checkpoint(s){if(longitudinal||integrated)save();const studyBoundary=personalSupply?readStudyOutcomes(app.world):null;const proof=app.world.verify();assert.ok(proof.stateHash);report.verifiedCheckpoints.push({elapsedMinutes:report.elapsedMinutes,proof});await app.stop();app=open();assert.deepEqual(app.world.verify(),proof);assert.deepEqual(sample(app.world),s);if(personalSupply)assert.deepEqual(readStudyOutcomes(app.world),studyBoundary);if(integrated)assert.deepEqual(app.world.activityAuditState(),integrated.boundary());if(beliefCorrectionEnabled)assert.deepEqual(beliefCorrectionSample(app.world),report.socialBeliefCorrectionSamples.at(-1));if(claimCredibilityEnabled)assert.deepEqual(claimCredibilitySample(app.world),report.socialClaimCredibilitySamples.at(-1));if(socialEnabled)assert.deepEqual(socialSample(app.world),report.socialExperienceSamples.at(-1));if(socialReflectionEnabled)assert.deepEqual(socialReflectionSample(socialSample(app.world)),report.socialReflectionSamples.at(-1));if(longitudinal)assert.deepEqual(readPracticeLongitudinalSnapshot(app.world),report.longitudinalPracticeSamples.at(-1));if(experienceEnabled){const sample=experienceSample(app.world);assert.deepEqual(sample,report.individualExperienceSamples.at(-1));if(reflectionEnabled)assert.deepEqual(reflectionSample(sample),report.practiceReflectionSamples.at(-1));}if(financeEnabled)assert.deepEqual(financeSample(app.world),report.financialForesightSamples.at(-1));if(cashflowEnabled)assert.deepEqual(readCashflowSnapshot(app.world),cashflowLast);report.verifiedCheckpoints.at(-1).coldReopen=true;console.error(`minute=${report.elapsedMinutes}/${target} events=${s.events} food=${JSON.stringify(s.food)} hunger=${s.actors.map(a=>a.hunger).join(',')} elapsed=${Math.round((performance.now()-start)/1000)}s`);save();}
try{
 app=open();const initial=resume?report.initialMinute:app.world.frame().simMinute;if(resume){assert.deepEqual(app.world.verify(),report.verifiedCheckpoints.at(-1).proof,'Resume proof mismatch');assert.deepEqual(JSON.parse(JSON.stringify(sample(app.world))),report.samples.at(-1),'Resume sample mismatch');verifiedResume=true;report.status='PARTIAL';}else {report.initialMinute=initial;if(personalSupplyEnabled)personalSupply=createPersonalSupplyEvidence(initial);if(integratedEnabled)integrated=createIntegratedLifeEvidence(app.world.activityAuditState());if(recoveryEnabled)recovery=createActivityRecoveryEvidence(app.world.activityAuditState());if(welfareEnabled){welfare=createBasketWelfareEvidence(initial);report.welfareEvidence=welfare.report();report.welfareSamples=[report.welfareEvidence];}report.samples.push(sample(app.world));recordFinance(app.world);recordCashflow(app.world);recordExperience(app.world);observeTransport(app.world);if(feasibility){feasibility.observe(app.world);report.feasibilityEvidence=feasibility.report();}}save();
 while(report.elapsedMinutes<segmentEnd&&(performance.now()-start)/1000<maxSeconds){
  const n=Math.min(15,segmentEnd-report.elapsedMinutes);if(trace||welfare||feasibility||recovery||integrated||personalSupply){for(let i=0;i<n;i++){app.advance(1);if(personalSupply)personalSupply.observe(app.world);if(integrated)integrated.observe(app.world.activityAuditState());if(recovery)recovery.observe(app.world.activityAuditState());observeTransport(app.world);if(welfare)welfare.observe(readBasketWelfare(app.world));if(feasibility)feasibility.observe(app.world);}if(feasibility)report.feasibilityEvidence=feasibility.report();if(welfare){report.welfareEvidence=welfare.report();report.welfareSamples.push(report.welfareEvidence);}}else app.advance(n);const s=sample(app.world);assert.equal(s.minute,initial+report.elapsedMinutes+n);report.elapsedMinutes+=n;report.samples.push(s);recordFinance(app.world);recordCashflow(app.world);recordExperience(app.world);
  if(report.elapsedMinutes%240===0||report.elapsedMinutes===target)await checkpoint(s);
  save();
 }
 if(report.verifiedCheckpoints.at(-1)?.elapsedMinutes!==report.elapsedMinutes)await checkpoint(report.samples.at(-1));
 report.status=report.elapsedMinutes===target?'PASS_INVARIANTS':'PARTIAL_TIME_BUDGET';if(stateDir){await app.stop();app=null;}save();
}catch(e){report.status='FAIL';report.error=String(e.stack??e);integrated=null;if(verifiedResume)save();process.exitCode=1;console.error(e);}
finally{try{await app?.stop();}finally{if(stateDir){rmSync(lock,{recursive:true});console.error('Test fixture retained: '+dir);}else rmSync(dir,{recursive:true,force:true});}}
