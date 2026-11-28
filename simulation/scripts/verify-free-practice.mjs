#!/usr/bin/env node
/** AP06: disposable new worlds, no actor commands or injected state. */
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync,lstatSync,realpathSync,readFileSync,writeFileSync,renameSync,readdirSync,copyFileSync,mkdirSync,rmdirSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve,relative,basename} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {summarizeMovement} from './movement-audit.mjs';
import {recallResidentInterests} from '../sandbox-web/resident-interests.mjs';
import {createActivityBudget} from './activity-budget.mjs';
import {alphaHomeOptions} from '../sandbox-web/alpha-home-profile.mjs';
import {HOUSE_RESIDENTS} from '../sandbox-web/house-residents.mjs';
const people=HOUSE_RESIDENTS.map(p=>p.id).sort();
export function parseFreePracticeArgs(args){
 const opts={minutes:1440,seed:17,mode:'open'};const seen=new Set();
 for(let i=0;i<args.length;i+=2){const key=args[i].slice(2),raw=args[i+1];
  if(!args[i].startsWith('--')||!Object.hasOwn(opts,key)||seen.has(key)||raw===undefined||raw==='')throw new TypeError('INVALID_FREE_PRACTICE_ARGUMENT');
  seen.add(key);opts[key]=key==='mode'?raw:Number(raw);
 }
 if(!Number.isSafeInteger(opts.minutes)||opts.minutes<1||opts.minutes>10080||!Number.isSafeInteger(opts.seed)||opts.seed<0||opts.seed>1000000||!['open','open-house','open-curious','open-coordinated','open-purpose','open-stable','open-aware','open-leisure','open-interests','auto','auto-governed'].includes(opts.mode))throw new TypeError('INVALID_FREE_PRACTICE_LIMITS');
 return opts;
}
function summarize(world){
 const frame=world.frame(),property=world.propertyState(),construction=world.constructionState(),life=world.lifeState(),care=world.careState();
 const actors=Object.fromEntries(frame.residents.map(a=>[a.id,{activity:a.activity,tile:a.localTile,hunger:life.hunger[a.id],bladder:care.needs[a.id]?.bladder,hygiene:care.needs[a.id]?.hygiene}]));
 return {minute:frame.simMinute,version:frame.worldVersion,actors,structures:Object.values(construction?.structures??{}).map(s=>({id:s.id,blueprintId:s.blueprintId})),project:construction?.project?{id:construction.project.id,status:construction.project.status,blueprintId:construction.project.blueprintId}:null,receipts:property.workshop?.receipts??[],pantry:life.fridge.stock,pending:Object.values(world.cognitionState()?.intentLedger?.pending??{}).map(e=>({personId:e.personId,kind:e.kind,reason:e.reason,stage:e.stage})),governance:!!world.governanceState()};
}
// Read-only measurements, outside the canonical world.
function measurementStart(){return {wall:performance.now(),cpu:process.cpuUsage()};}
function measurementEnd(start){const cpu=process.cpuUsage(start.cpu),mem=process.memoryUsage();return {wallMs:Math.round(performance.now()-start.wall),cpuMs:Math.round((cpu.user+cpu.system)/1000),rssBytes:mem.rss,heapUsedBytes:mem.heapUsed};}
function measure(phases,name,fn){const start=measurementStart();try{return fn();}finally{phases[name]=measurementEnd(start);}}
async function measureAsync(phases,name,fn){const start=measurementStart();try{return await fn();}finally{phases[name]=measurementEnd(start);}}
function storageBytes(file){return Object.fromEntries(['','-wal','-shm'].map((suffix,i)=>[['database','wal','shm'][i],statSync(file+suffix,{throwIfNoEntry:false})?.size??0]));}
function fixtureFingerprint(){
 const root=resolve(fileURLToPath(new URL('../..',import.meta.url))),hash=createHash('sha256');
 function walk(folder){for(const e of readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const file=join(folder,e.name);if(e.isSymbolicLink())throw Error('UNSAFE_RUNTIME_SYMLINK');if(e.isDirectory()){if(!['node_modules','data','.git','__pycache__'].includes(e.name))walk(file);}else if(e.isFile()&&/\.(mjs|js|json)$/.test(e.name)&&!e.name.endsWith('.test.mjs')){hash.update(relative(root,file));hash.update('\0');hash.update(readFileSync(file));hash.update('\0');}}}
 for(const folder of ['simulation/adapters','simulation/dist','simulation/sandbox-web','simulation/scripts','architecture','mind','memory'])walk(join(root,folder));
 for(const name of ['simulation/index.mjs','simulation/package.json'])hash.update(readFileSync(join(root,name)));
 hash.update(process.version);return hash.digest('hex');
}
const fixtureMarker='alw-free-practice-audit-v1.json';
const resumeMarker='alw-free-practice-resume-v1.json';
const jsonValue=value=>JSON.parse(JSON.stringify(value));
const digest=value=>createHash('sha256').update(value).digest('hex');
function writeResume(dir,value){const file=fixtureFile(dir,resumeMarker,false),tmp=fixtureFile(dir,resumeMarker+'.new',false);writeFileSync(tmp,JSON.stringify(value),{mode:0o600});renameSync(tmp,file);}
function dbName(name){assert.match(name,/^world-[a-f0-9-]{36}\.sqlite$/);return name;}
function closedDatabase(dir,name){const db=fixtureFile(dir,dbName(name));for(const suffix of ['-wal','-shm','-journal']){const side=fixtureFile(dir,name+suffix,false);if(statSync(side,{throwIfNoEntry:false})?.size)throw Error('UNCLEAN_CHECKPOINT_DATABASE');}return db;}
function mergeDiagnostics(parts){const result={advanceCalls:0,requestedMinutes:0,totalMs:0,otherMs:0,optionalTaskSelections:{},goalPilotDecisions:{},workshopPilotDecisions:{},phases:[]};const phaseMap=new Map();for(const part of parts){for(const key of ['advanceCalls','requestedMinutes','totalMs','otherMs'])result[key]+=part[key];for(const key of ['optionalTaskSelections','goalPilotDecisions','workshopPilotDecisions'])for(const [k,v] of Object.entries(part[key]))result[key][k]=(result[key][k]??0)+v;for(const p of part.phases){const a=phaseMap.get(p.name)??{name:p.name,calls:0,totalMs:0};a.calls+=p.calls;a.totalMs+=p.totalMs;phaseMap.set(p.name,a);}}result.phases=[...phaseMap.values()].map(p=>({...p,avgMs:Math.round(p.totalMs/p.calls*100)/100})).sort((a,b)=>b.totalMs-a.totalMs||a.name.localeCompare(b.name));return result;}
function checkSegmentLimit(n){if(!Number.isSafeInteger(n)||n<1||n>10080)throw Error('INVALID_SEGMENT_MINUTES');}

function fixtureFile(dir,name,required=true){const file=join(dir,name),s=lstatSync(file,{throwIfNoEntry:false});if(!s){if(required)throw Error('MISSING_FIXTURE_FILE');return file;}if(!s.isFile()||s.nlink!==1)throw Error('UNSAFE_FIXTURE_FILE');return file;}
function safeFixtureDir(path){const base=realpathSync(tmpdir()),dir=realpathSync(path);if(resolve(path)!==dir&&resolve(path)!==join(resolve(tmpdir()),basename(dir)))throw Error('UNSAFE_FIXTURE_DIR');if(!basename(dir).startsWith('alw-free-practice-')||resolve(dir,'..')!==base||!lstatSync(dir).isDirectory()||lstatSync(path).isSymbolicLink())throw Error('UNSAFE_FIXTURE_DIR');return dir;}
function writeMarker(dir,value){const file=fixtureFile(dir,fixtureMarker,false),tmp=fixtureFile(dir,fixtureMarker+'.new',false);writeFileSync(tmp,JSON.stringify(value),{mode:0o600});renameSync(tmp,file);}
export function freeOptions({seed,mode},databaseFile){if(mode==='open-interests')return {databaseFile,port:0,seed,...alphaHomeOptions()};return {databaseFile,port:0,seed,layoutRevision:'P07',memoryRuleVersion:4,goalPilotPersonIds:people,goalPilotGoalId:['open-curious','open-coordinated','open-purpose','open-stable','open-aware','open-leisure','open-interests'].includes(mode)?'OPEN_CURIOUS':'OPEN',workshopPilotPersonIds:people,workshopPilotPurpose:'PRACTICE',workshopPracticeVersion:2,enableWorkLearning:true,enableHousePractice:['open-house','open-curious','open-coordinated','open-purpose','open-stable','open-aware','open-leisure','open-interests'].includes(mode),autoDevelopment:!['open','open-house','open-curious','open-coordinated','open-purpose','open-stable','open-aware','open-leisure','open-interests'].includes(mode),enableGovernance:mode==='auto-governed',auditStudy:true,auditMovement:true,coordinateActivities:['open-coordinated','open-purpose','open-stable','open-aware','open-leisure','open-interests'].includes(mode),purposeDrivenProperty:['open-purpose','open-stable','open-aware','open-leisure','open-interests'].includes(mode),includeLeisure:['open-leisure','open-interests'].includes(mode),includeInterests:mode==='open-interests',autonomyVersion:['open-aware','open-leisure','open-interests'].includes(mode)?3:mode==='open-stable'?2:1};}
export async function runFreePractice({minutes,seed,mode},{progress=()=>{},prepareOnly=false,onFixture=()=>{},segmentMinutes=null,resumeDir=null}={}){
 parseFreePracticeArgs(['--minutes',String(minutes),'--seed',String(seed),'--mode',mode]);
 const segmented=segmentMinutes!==null||resumeDir!==null;
 if(segmented){checkSegmentLimit(segmentMinutes);assert.notEqual(mode,'auto-governed','SEGMENTED_RANDOM_FOUNDING_UNSUPPORTED');}
 const dir=resumeDir?safeFixtureDir(resumeDir):mkdtempSync(join(realpathSync(tmpdir()),'alw-free-practice-'));
 const phases={};let retained=!!resumeDir,locked=false,app;
 let saved=null,db='world.sqlite',previousDb=null;
 try{
  if(segmented){
   mkdirSync(join(dir,'segment.lock'),{mode:0o700});locked=true;
   if(resumeDir){
    const envelope=JSON.parse(readFileSync(fixtureFile(dir,resumeMarker),'utf8'));
    assert.equal(envelope.format,'alw-free-practice-resume-v1');assert.equal(envelope.fingerprint,fixtureFingerprint(),'FIXTURE_RUNTIME_MISMATCH');
    assert.equal(envelope.digest,digest(JSON.stringify(envelope.saved)),'FIXTURE_CHECKPOINT_DIGEST_MISMATCH');saved=envelope.saved;
    assert.deepEqual(saved.options,{minutes,seed,mode});assert.ok(Number.isSafeInteger(saved.completed)&&saved.completed>0&&saved.completed<minutes);
    previousDb=closedDatabase(dir,saved.db);assert.equal(digest(readFileSync(previousDb)),saved.dbDigest,'FIXTURE_DATABASE_DIGEST_MISMATCH');
   }
   db=`world-${randomUUID()}.sqlite`;if(previousDb)copyFileSync(previousDb,join(dir,db));
  }
  const opts=freeOptions({seed,mode},join(dir,db));
  const outcomes=new Map(saved?.outcomes??[]),leisureEvidence=new Map(saved?.leisureEvidence??[]),samples=saved?.samples??[],studyFailures=saved?.studyFailures??[];let studyFailuresDropped=saved?.studyFailuresDropped??0;
  const diagnosticsParts=saved?.diagnosticsParts??[],movementRanges=saved?.movementRanges??[],segmentMeasurements=saved?.segmentMeasurements??[];
  const completed=saved?.completed??0,end=segmented?Math.min(minutes,completed+segmentMinutes):minutes;
  if(prepareOnly||segmented)onFixture(dir);
  app=measure(phases,'initialOpen',()=>createSandboxServer(opts));
  const current=summarize(app.world),initial=saved?.initial??current;
  if(saved){assert.deepEqual(jsonValue(app.world.frame()),saved.frame);assert.deepEqual(jsonValue(current),saved.current);assert.equal(current.minute-initial.minute,completed);assert.deepEqual(jsonValue(app.world.activityAuditState()),saved.activity);}
  else{samples.push(initial);progress(initial);}
  assert.deepEqual(Object.keys(initial.actors).sort(),people);
  const activityBudget=createActivityBudget(app.world.activityAuditState(),people,saved?.timeBudget??null);
  const started=performance.now(),simulationStart=measurementStart();
  for(let n=completed+1;n<=end;n++){
   app.advance(1);
   const activity=app.world.activityAuditState();activityBudget.observe(activity);
   if(opts.includeLeisure){
    const ledger=app.world.cognitionState()?.intentLedger;
    for(const e of Object.values(ledger?.pending??{}))if(e.traceId.startsWith('goalpilot_leisure_')){
     const match=/^LEISURE_REST_V[12]_(\d+)_(\d+)$/.exec(e.reason??'');
     const previous=leisureEvidence.get(e.traceId)??{traceId:e.traceId,personId:e.personId,kind:e.kind,partnerId:e.partnerId,registeredAt:e.simMinute};
     if(e.kind==='REST'&&opts.includeInterests){const a=activity.actors[e.personId];(previous.timeline??=[]).push({minute:activity.minute,energy:a.energy,needsUpdatedAt:a.needsUpdatedAt,rest:a.rest,tile:a.tile,goal:a.goal,task:a.task,care:a.care});}
     if(match){previous.startEnergy=Number(match[1]);previous.startMinute=e.updatedAt-Number(match[2]);previous.lastObservedRestMinute=e.updatedAt;}
     leisureEvidence.set(e.traceId,previous);
    }
    for(const e of ledger?.recent??[])if(e.traceId.startsWith('goalpilot_leisure_')){
     const previous=leisureEvidence.get(e.traceId)??{traceId:e.traceId,personId:e.personId,kind:e.kind,partnerId:e.partnerId,registeredAt:e.simMinute};
     if(previous.stage)continue;
     Object.assign(previous,{stage:e.stage,reason:e.reason,endedAt:e.updatedAt,evidenceVersion:e.evidenceVersion});
     if(e.kind==='REST'){const a=activity.actors[e.personId];previous.endEnergy=a?.energy;if(opts.includeInterests)previous.terminalState=a;}
     if(e.kind==='SOCIAL'){const r=app.world.contactState()?.records[e.traceId];if(r)previous.contact={id:r.id,initiatorId:r.initiatorId,recipientId:r.recipientId,status:r.status,invitedAt:r.invitedAt,repliedAt:r.repliedAt,endedAt:r.endedAt};}
     leisureEvidence.set(e.traceId,previous);
    }
   }
   const failures=app.intents.drainStudyFailures();studyFailures.push(...failures.records);studyFailuresDropped+=failures.dropped;
   for(const e of app.world.cognitionState()?.intentLedger?.recent??[]){
    if(e.traceId?.startsWith('goalpilot_')&&['CONFIRMED','FAILED','CANCELLED','EXPIRED','INVALIDATED'].includes(e.stage))outcomes.set(e.traceId,{personId:e.personId,kind:e.kind,stage:e.stage,reason:e.reason,minute:e.updatedAt,objectId:e.studyObjectId??null,target:e.target??null});
   }
   if(n%60===0||n===minutes){const s=summarize(app.world);samples.push(s);progress(s);}
  }
  phases.simulation=measurementEnd(simulationStart);
  diagnosticsParts.push(app.performanceDiagnostics());movementRanges.push(...app.propertyMovementRanges());
  if(end<minutes){
   const current=summarize(app.world),frame=app.world.frame(),activity=app.world.activityAuditState();
   assert.equal(current.minute-initial.minute,end);assert.equal(studyFailuresDropped,0,'STUDY_AUDIT_OVERFLOW');
   const timeBudget=activityBudget.report();assert.equal(timeBudget.minutes,end);
   await measureAsync(phases,'firstClose',()=>app.stop());app=null;
   const checkpoint={options:{minutes,seed,mode},completed:end,db,dbDigest:digest(readFileSync(closedDatabase(dir,db))),initial,current,frame,activity,timeBudget,samples,outcomes:[...outcomes],leisureEvidence:[...leisureEvidence],studyFailures,studyFailuresDropped,diagnosticsParts,movementRanges,segmentMeasurements:[...segmentMeasurements,{completed:end,phases}]};
   const serial=jsonValue(checkpoint);writeResume(dir,{format:'alw-free-practice-resume-v1',fingerprint:fixtureFingerprint(),digest:digest(JSON.stringify(serial)),saved:serial});retained=true;
   if(previousDb)rmSync(previousDb);
   return {status:'PARTIAL',stage:'SIMULATION_SEGMENT_COMPLETE',fixtureDir:dir,seed,mode,minutes,completed:end};
  }
  const projectionStart=measurementStart();
  const timeBudget=activityBudget.report();
  for(const a of Object.values(timeBudget.actors))assert.equal(Object.values(a.counts).reduce((x,y)=>x+y,0),minutes);
  assert.equal(studyFailuresDropped,0,'STUDY_AUDIT_OVERFLOW');
  const elapsedMs=(saved?.segmentMeasurements??[]).reduce((sum,part)=>sum+part.phases.simulation.wallMs,0)+Math.round(performance.now()-started),diagnostics=mergeDiagnostics(diagnosticsParts),final=summarize(app.world);assert.equal(final.minute-initial.minute,minutes);
  const memories=Object.fromEntries(people.map(id=>[id,['erkundung','interesse','alltag:praxis'].flatMap(query=>app.world.npc(id).recall({query,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory)).filter(m=>m.ownerId===id&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&['alltag:erkundung:','alltag:interesse:','alltag:praxis:'].some(p=>m.topic.startsWith(p))).map(m=>({topic:m.topic,at:m.at,sourceEventId:m.sourceEventId,entities:m.entities})).filter((m,i,a)=>a.findIndex(x=>x.sourceEventId===m.sourceEventId&&x.topic===m.topic)===i)]));
  const readInterests=()=>Object.fromEntries(people.map(id=>[id,recallResidentInterests(app.world.npc(id),id,final.minute)]));
  const interests=opts.includeInterests?readInterests():null;
  const frame=app.world.frame(),movementAudit=summarizeMovement(app.world.movementAuditEvents(),movementRanges,studyFailures);
  const report={status:'PARTIAL',seed,mode,minutes,configuration:{goalPilotGoalId:opts.goalPilotGoalId,goalPilotPersonIds:people,memoryRuleVersion:opts.memoryRuleVersion,workshopPilotPurpose:opts.workshopPilotPurpose,workshopPracticeVersion:opts.workshopPracticeVersion,enableWorkLearning:opts.enableWorkLearning,enableHousePractice:opts.enableHousePractice,autoDevelopment:opts.autoDevelopment,enableGovernance:opts.enableGovernance,coordinateActivities:opts.coordinateActivities,purposeDrivenProperty:opts.purposeDrivenProperty,autonomyVersion:opts.autonomyVersion,includeLeisure:opts.includeLeisure,includeInterests:opts.includeInterests},initial,final,samples,timeBudget,movementAudit,studyFailures,studyFailuresDropped,outcomes:[...outcomes.values()],...(opts.includeLeisure?{leisureEvidence:[...leisureEvidence.values()]}:{}),memories,...(interests?{interests}:{}),elapsedMs,diagnostics,restarted:false,limitations:'Bounded pilot; no guaranteed practice or spontaneous construction. Recent ledger and recall projections are not an exhaustive event export.'};
  phases.projections=measurementEnd(projectionStart);
  const storageBeforeClose=storageBytes(opts.databaseFile);
  if(prepareOnly||segmented){
   await measureAsync(phases,'firstClose',()=>app.stop());app=null;
   const measurement={schemaVersion:1,node:process.version,phases,storageBeforeClose,storageAfterClose:storageBytes(opts.databaseFile)};
   writeMarker(dir,{...(segmented?{db,segmentMeasurements:[...segmentMeasurements,{completed:end,phases}]}:{}),format:'alw-free-practice-audit-v1',fingerprint:fixtureFingerprint(),report,frame,measurement});
   retained=true;if(segmented)rmSync(join(dir,resumeMarker),{force:true});if(previousDb)rmSync(previousDb);return {status:'PARTIAL',stage:'SIMULATION_COMPLETE_AUDIT_PENDING',fixtureDir:dir,seed,mode,minutes,measurement};
  }
  const proof=measure(phases,'strictVerifyBeforeClose',()=>app.world.verify());assert.notEqual(proof.ok,false);assert.match(proof.stateHash,/^[a-f0-9]{64}$/);
  await measureAsync(phases,'firstClose',()=>app.stop());app=null;
  const storageAfterClose=storageBytes(opts.databaseFile);
  app=measure(phases,'coldOpen',()=>createSandboxServer(opts));
  assert.deepEqual(measure(phases,'strictVerifyAfterOpen',()=>app.world.verify()),proof);
  measure(phases,'projectionComparison',()=>{assert.deepEqual(app.world.frame(),frame);assert.deepEqual(summarize(app.world),final);if(interests)assert.deepEqual(readInterests(),interests);});
  await measureAsync(phases,'finalClose',()=>app.stop());app=null;
  return {...report,status:'OBSERVED',restarted:true,proof,measurement:{schemaVersion:1,node:process.version,phases,storageBeforeClose,storageAfterClose}};

 }finally{if(app)await app.stop();if(locked)rmdirSync(join(dir,'segment.lock'));if(!retained)rmSync(dir,{recursive:true,force:true});}
}
/** Separate audit of a completed simulation; failed audits retain the fixture. */
export async function auditPreparedFreePractice(path){
 const dir=safeFixtureDir(path),marker=JSON.parse(readFileSync(fixtureFile(dir,fixtureMarker),'utf8'));
 assert.equal(marker.format,'alw-free-practice-audit-v1');assert.equal(marker.fingerprint,fixtureFingerprint(),'FIXTURE_RUNTIME_MISMATCH');
 const {report,frame,measurement}=marker;assert.equal(report.status,'PARTIAL');assert.equal(report.restarted,false);
 parseFreePracticeArgs(['--minutes',String(report.minutes),'--seed',String(report.seed),'--mode',report.mode]);
 assert.equal(report.final.minute-report.initial.minute,report.minutes);
 const name=marker.db?dbName(marker.db):'world.sqlite';const db=fixtureFile(dir,name);for(const suffix of ['-wal','-shm','-journal'])fixtureFile(dir,name+suffix,false);
 const opts=freeOptions(report,db),phases={};let app;
 function compare(){assert.deepEqual(app.world.frame(),frame);assert.deepEqual(summarize(app.world),report.final);if(report.interests)assert.deepEqual(Object.fromEntries(people.map(id=>[id,recallResidentInterests(app.world.npc(id),id,report.final.minute)])),report.interests);}
 try{
  app=measure(phases,'auditOpen',()=>createSandboxServer(opts));measure(phases,'auditProjectionComparison',compare);
  const proof=measure(phases,'strictVerify',()=>app.world.verify());assert.notEqual(proof.ok,false);assert.match(proof.stateHash,/^[a-f0-9]{64}$/);
  await measureAsync(phases,'auditClose',()=>app.stop());app=null;
  app=measure(phases,'coldOpen',()=>createSandboxServer(opts));assert.deepEqual(measure(phases,'strictVerifyAfterOpen',()=>app.world.verify()),proof);measure(phases,'projectionComparison',compare);
  await measureAsync(phases,'finalClose',()=>app.stop());app=null;
  return {...report,status:'OBSERVED',restarted:true,proof,measurement:{...measurement,phases:{...measurement.phases,...phases},staged:true,...(marker.segmentMeasurements?{segments:marker.segmentMeasurements,simulationTotalMs:marker.segmentMeasurements.reduce((sum,part)=>sum+part.phases.simulation.wallMs,0),phaseScope:"Top-level simulation phase is the final segment; segments contain all segment phase measurements."}:{})},limitations:report.limitations+' Staged audit compares pre-close frame/projections, not a pre-close full-replay proof.'};
 }finally{if(app)await app.stop();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args[0]==='--audit-dir'){
  if(args.length!==2)throw Error('Usage: --audit-dir <prepared fixture directory>');
  console.log(JSON.stringify(await auditPreparedFreePractice(args[1]),null,2));
 }else if(args[0]==='--segment-minutes'||args[0]==='--resume-dir'){
  const resume=args[0]==='--resume-dir';let opts,segmentMinutes,resumeDir=null;
  if(resume){if(args.length!==4||args[2]!=='--segment-minutes')throw Error('Usage: --resume-dir <dir> --segment-minutes <n>');resumeDir=safeFixtureDir(args[1]);const marker=JSON.parse(readFileSync(fixtureFile(resumeDir,resumeMarker),'utf8'));opts=marker.saved.options;segmentMinutes=Number(args[3]);}
  else{segmentMinutes=Number(args[1]);opts=parseFreePracticeArgs(args.slice(2));}
  const report=await runFreePractice(opts,{segmentMinutes,resumeDir,onFixture:dir=>console.error(`Fixture: ${dir}`)});console.log(JSON.stringify(report,null,2));
 }else{
  const prepareOnly=args[0]==='--prepare';const opts=parseFreePracticeArgs(prepareOnly?args.slice(1):args);
  const report=await runFreePractice(opts,{prepareOnly,onFixture:dir=>console.error(`Fixture: ${dir}`),progress:s=>console.error(JSON.stringify({minute:s.minute,structures:s.structures,project:s.project,receipts:s.receipts.length,pending:s.pending.map(p=>p.kind)}))});
  console.log(JSON.stringify(report,null,2));
 }
}
