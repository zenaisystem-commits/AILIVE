/** Single-project launcher: one WorldStore + a separately bounded mind adapter. */
import {mkdirSync,mkdtempSync,rmSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createSandboxServer} from './simulation/sandbox-web/server.mjs';
import {ACTIVE_LAYOUT_ID} from './simulation/sandbox-web/layout-registry.mjs';
import {createMindFromEnvironment,createAlphaGeminiMind,createOllamaLocalMind,MindService} from './mind/service.mjs';
import {createOperationsView} from './tools/alpha-operations-view.mjs';
import {createObservation} from './tools/alpha-observation.mjs';
import {createLiveDiagnostics} from './tools/live-diagnostics.mjs';
import {loadOrCreateWorldCheckpointKey} from './tools/world-checkpoint-key.mjs';
import {ALPHA_HOME_ID,ALPHA_HOME_V2_ID,alphaHomeOptions,alphaHomeV2Options} from './simulation/sandbox-web/alpha-home-profile.mjs';
import {prepareAlphaSave,prepareAlphaV2Save,rejectAlphaSaveInLegacyLauncher} from './simulation/sandbox-web/alpha-home-save.mjs';
import {joinOperation} from './tools/operation-lock.mjs';
import {requireWorldReady} from './tools/alpha-restore-guard.mjs';
import {prepareRadiumSimulation} from './tools/developer-agent/radium-simulation.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
const deliveryScenario=args.includes('--verify-supply-delay');
const constructionDemo=args.includes('--verify-construction');
const radiumPreview=args.includes('--radium-preview');
const useRadium=radiumPreview||args.includes('--radium');
const verification=radiumPreview||(args.includes('--verify-world')||args.includes('--verify-p07'))||deliveryScenario||constructionDemo;
const geminiObserve=args.includes('--alpha-gemini');
const ollamaObserve=args.includes('--alpha-ollama');
const offlinePlay=args.includes('--alpha-play');
const observeStart=args.includes('--alpha-observe')||geminiObserve||ollamaObserve||offlinePlay;
const alphaStart=args.includes('--alpha')||observeStart;
const standardStart=args.includes('--start');
const allowed=['--alpha','--alpha-observe','--alpha-play','--alpha-gemini','--alpha-ollama','--start','--verify-world','--verify-p07','--verify-supply-delay','--verify-construction','--create-world','--create-p07','--radium','--radium-preview'];
if(new Set(args).size!==args.length||args.filter(x=>x!=='--radium').length>1||
   args.some(x=>!allowed.includes(x))||((verification||alphaStart)&&args.includes('--radium')))
 throw new Error('UNKNOWN_OR_CONFLICTING_LAUNCH_ARGUMENT');
if(verification&&!radiumPreview&&process.env.ALW_WORLD_DB)throw new Error('VERIFICATION_MUST_NOT_USE_EXISTING_WORLD_DB');
const configuredDb=process.env.ALW_WORLD_DB;
if(alphaStart&&configuredDb)throw Error('ALPHA_CUSTOM_DATABASE_FORBIDDEN');
const defaultDb=join(root,'simulation','data','world.sqlite');
const standardCreateWorld=((args.includes('--create-world')||args.includes('--create-p07'))||
 (standardStart&&!configuredDb&&!lstatSync(defaultDb,{throwIfNoEntry:false})));
const port=Number(process.env.ALW_SANDBOX_PORT??(radiumPreview?0:4242));
const token=process.env.ALW_SIM_TOKEN||randomBytes(24).toString('hex');
const mindToken=(geminiObserve||ollamaObserve)?randomBytes(32).toString('hex'):null;
if(geminiObserve&&(!process.env.GEMINI_API_KEY?.trim()||!Number.isSafeInteger(Number(process.env.ALW_ALPHA_GEMINI_DAILY??60))||Number(process.env.ALW_ALPHA_GEMINI_DAILY??60)<1||Number(process.env.ALW_ALPHA_GEMINI_DAILY??60)>100))throw Error('ALPHA_GEMINI_KEY_OR_LIMIT_INVALID');
const interval=Number(process.env.ALW_AUTO_TICK_MS??1000);
// Optional A3 bounded work-practice pilot. Explicitly disabled on ordinary
// launches and verification runs. No API keys or world state are changed here.
const workLearningFlag=process.env.ALW_WORK_LEARNING??'0';
const mealLearningFlag=process.env.ALW_MEAL_LEARNING??'0';
const memoryRuleFlag=process.env.ALW_MEMORY_RULE_VERSION;
if(memoryRuleFlag!==undefined&&!['3','4'].includes(memoryRuleFlag))throw new Error('INVALID_MEMORY_RULE_VERSION');
if(!['0','1'].includes(mealLearningFlag))throw new Error('INVALID_MEAL_LEARNING_FLAG');
if(!['0','1'].includes(workLearningFlag))throw new Error('INVALID_WORK_LEARNING_FLAG');
const openGoalValue=process.env.ALW_OPEN_GOAL_PEOPLE??'';
const openGoalPeople=openGoalValue?openGoalValue.split(','):[];
const workshopPilotValue=process.env.ALW_WORKSHOP_PILOT_PEOPLE??'';
const workshopPilotPeople=workshopPilotValue?workshopPilotValue.split(','):[];
const workshopPilotPurpose=process.env.ALW_WORKSHOP_PILOT_PURPOSE||null;
const practiceVersionFlag=process.env.ALW_WORKSHOP_PRACTICE_VERSION??'1';
if(!['1','2'].includes(practiceVersionFlag)||(practiceVersionFlag==='2'&&workshopPilotPurpose!=='PRACTICE'))throw new Error('INVALID_WORKSHOP_PRACTICE_VERSION');
if(![null,'PRACTICE'].includes(workshopPilotPurpose)||workshopPilotPurpose&&!workshopPilotPeople.length)throw new Error('INVALID_WORKSHOP_PILOT_PURPOSE');
if(verification&&!radiumPreview&&(workLearningFlag==='1'||mealLearningFlag==='1'||workshopPilotPeople.length||openGoalPeople.length))
 throw new Error('VERIFICATION_WORK_LEARNING_MUST_BE_DISABLED');
if(alphaStart&&(!Number.isSafeInteger(port)||port<0||port>65535||!Number.isSafeInteger(interval)||interval<100||token.length<16))throw Error('INVALID_ALPHA_LAUNCH_SETTINGS');
// Isolated verification worlds never join or alter the persistent operating lease.
const operation=verification?null:joinOperation(root);
// Synchronous setup failures before opening the world may safely release our own lease.
let operationSafe=true;
if(operation)process.once('exit',()=>{if(operationSafe)operation();});
if(alphaStart)requireWorldReady(root);
const useAlphaV2=alphaStart&&process.env.ALW_ALPHA_HOME_V2==='1';
const alphaSave=alphaStart?(useAlphaV2?prepareAlphaV2Save(root):prepareAlphaSave(root)):null;
const createWorld=alphaSave?.create??standardCreateWorld;
const temporary=verification?mkdtempSync(join(tmpdir(),'alw-world-verification-')):null;
const db=alphaSave?.db??(temporary?join(temporary,'verification.sqlite'):configuredDb?resolve(configuredDb):defaultDb);
if(!alphaStart)rejectAlphaSaveInLegacyLauncher(db);
const diagnostics=createLiveDiagnostics({root,token});
const startupStartedAt=performance.now();
const mindAbort=new AbortController();
let app=null,started=false,timer=null,monitor=null,active=true,service=null,mindWork=null,observation=null,lastApiStatus=null,lastApiBlock=null;
const operationsView=observeStart?createOperationsView({root,directory:process.env.ALW_OPERATIONS_RUN_DIR,gemini:geminiObserve,geminiStatus:()=>service?.alphaBudgetStatus?{...service.alphaBudgetStatus(),lastStatus:lastApiStatus,lastBlock:lastApiBlock}:null}):null;
// Only the supervisor receives these small, non-authoritative liveness messages.
function observationHeartbeat(phase,data={}){
 if(observeStart&&process.connected&&process.send)process.send({channel:'alw-observation-v1',phase,...data,...(phase==='sample'?{rssBytes:process.memoryUsage().rss}:{})},()=>{});
}
diagnostics.write('LAUNCH_REQUEST',{mode:verification?'temporary':createWorld?'create':'resume',persistent:!verification});
try{
 // A new world requires an explicit command. Never reinterpret an older
 // journal with a newer geometry, and never overwrite even a dangling symlink or an empty file.
 const existsAsEntry=()=>lstatSync(db,{throwIfNoEntry:false})!==undefined;
 if(createWorld){
  if(existsAsEntry())throw new Error('WORLD_ALREADY_EXISTS: Welt-Erststart verweigert; dieser Pfad ist bereits belegt. Bestehenden Spielstand mit normalem Start öffnen.');
  mkdirSync(dirname(db),{recursive:true});
  if(existsAsEntry())throw new Error('WORLD_ALREADY_EXISTS: Der Zielpfad wurde inzwischen belegt.');
  if(standardStart||alphaStart)console.log('Erster Start: Eine neue dauerhafte Welt wird angelegt.');
 }else if(!verification&&!existsAsEntry()){
  throw new Error('WORLD_SAVE_REQUIRED: Kein Spielstand vorhanden. Für eine ausdrücklich neue persistente Welt: node launcher.mjs --create-world; für einen temporären Prüflauf: node launcher.mjs --verify-world');
 }else if(standardStart||alphaStart){
  console.log('Vorhandenen Spielstand fortsetzen.');
 }
 operationSafe=false;
 diagnostics.write('WORLD_OPENING',{mode:createWorld?'create':'resume'});
 if(!createWorld&&!verification)console.log('Pruefe gespeicherten Spielstand und Journalintegritaet. Bei langen Spielstaenden kann das dauern ...');
 // The secret is stored beside the local DB, outside distributable ZIPs.
 // A missing key for an OLD, signed DB cannot authenticate its old seal:
 // that start fails closed with a clear error instead of trusting a snapshot.
 const checkpointKey=verification?null:loadOrCreateWorldCheckpointKey(db);
 const worldOpeningStartedAt=performance.now();
 app=createSandboxServer({databaseFile:db,port,token,autoTickMs:interval,requireNewWorld:createWorld,
  checkpointKey,fastResume:!!checkpointKey,
  ...(memoryRuleFlag===undefined?{}:{memoryRuleVersion:Number(memoryRuleFlag)}),
  autoDevelopment:!verification||constructionDemo||radiumPreview,enableGovernance:!verification||radiumPreview,
  radiumPreview,initialClockSpeed:constructionDemo?4:1,
  enableWorkLearning:workLearningFlag==='1',enableMealLearning:mealLearningFlag==='1',workshopPilotPersonIds:workshopPilotPeople,workshopPilotPurpose,workshopPracticeVersion:Number(practiceVersionFlag),
  goalPilotPersonIds:openGoalPeople,goalPilotGoalId:openGoalPeople.length?'OPEN':'NOURISH',
  ...(deliveryScenario?{scenarioId:'delivery_delay'}:{}),
  ...(verification?{layoutRevision:ACTIVE_LAYOUT_ID,verificationRun:true}:createWorld?{layoutRevision:ACTIVE_LAYOUT_ID}:{}),
  ...(alphaStart?{...(useAlphaV2?{...alphaHomeV2Options(),alphaHomeProfile:ALPHA_HOME_V2_ID}:{...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID}),enableMealLearning:false,observationOnly:observeStart,observationMindToken:mindToken,allowMindSocialDialogue:(geminiObserve||ollamaObserve)&&process.env.ALW_SOCIAL_DIALOGUE==='1',operationsView,offlineClockControl:offlinePlay}: {})});
 diagnostics.write('WORLD_OPENED',{elapsedMs:Math.round(performance.now()-worldOpeningStartedAt),
  simMinute:app.world.frame().simMinute,worldVersion:app.world.frame().worldVersion});
 const bound=await app.start();started=true;
 if(observeStart){
  observation=createObservation({root,mindMode:geminiObserve?'gemini':ollamaObserve?'ollama':'rules',profile:useAlphaV2?'ALPHA_HOME_V2':'ALPHA_HOME_V1',onWarning:(code,details)=>observationHeartbeat('warning',{code,minute:details.simMinute,version:details.worldVersion})});
  const initial=observation.sample(app);observationHeartbeat('sample',{minute:initial.minute,version:initial.version,clockRunning:initial.clockRunning,observationDirectory:observation.directory,port:bound});
  console.log(`Beobachtungsprotokoll: ${observation.directory}`);
 }else diagnostics.attach(app);
 const logInterval=Number(process.env.ALW_LOG_INTERVAL_SEC??20);
 if(!observeStart)monitor=setInterval(()=>diagnostics.sample(),Number.isSafeInteger(logInterval)&&logInterval>=5&&logInterval<=300?logInterval*1000:20000);
 const mode=geminiObserve?'ALPHA 0.1 · GEMINI-BEOBACHTUNG':ollamaObserve?'ALPHA 0.1 · LOKALE OLLAMA-KI':offlinePlay?'FIRST HOME · LOKALES SPIEL':observeStart?'ALPHA 0.1 · FREIE BEOBACHTUNG':alphaStart?'ALPHA 0.1 DEV · DAS ERSTE ZUHAUSE':radiumPreview?'ISOLIERTE RADIUM-PRÜFWELT':constructionDemo?'ISOLIERTER BAU-PRÜFLAUF':verification?'ISOLIERTER WELT-PRÜFLAUF':
  createWorld?'NEUE PERSISTENTE WELT':'bestehende persistente Welt';
 console.log(`\nAI Living World · ${mode}\n${process.env.ALW_DASHBOARD_GATEWAY==='1'?'Interner Weltserver':'Oberflaeche'}: http://127.0.0.1:${bound}\nWeltjournal: ${db}\nDiagnose-Log: ${diagnostics.path??'nicht verfügbar'}`);
 // A redirected stdout is a log, not an interactive operator terminal.
 if(process.stdout.isTTY&&process.env.ALW_DASHBOARD_GATEWAY!=='1')console.log(`Operator-Token (nur lokal): ${token}`);
 diagnostics.write('SERVER_READY',{port:bound,mode,world:app.world.frame().worldId,
  elapsedMs:Math.round(performance.now()-startupStartedAt)});
 if(process.platform==='darwin'&&process.env.ALW_OPEN_BROWSER!=='0'&&process.env.ALW_DASHBOARD_GATEWAY!=='1'){
  const browser=spawn('open',[`http://127.0.0.1:${bound}${alphaStart?'#operator='+encodeURIComponent(token):''}`],{detached:true,stdio:'ignore'});
  browser.on('error',e=>console.warn('Browser nicht automatisch geoeffnet:',e.message));browser.unref();
 }
 const stop=async(reason='operator_stop')=>{if(!active)return;active=false;if(timer)clearInterval(timer);if(monitor)clearInterval(monitor);
  observationHeartbeat('shutdown',{reason});
  mindAbort.abort();
  diagnostics.write('SHUTDOWN_REQUESTED');diagnostics.sample();
  let finalSample=null,finalCheckpoint=null;
  try{
   await mindWork;
   if(service?.enabled)await service.heartbeat(false);
  if(observation){try{const last=observation.sample(app);finalSample=last;if(last.clockError){reason='clock_error';process.exitCode=1;}}catch(e){console.error('Beobachtungsabschluss fehlgeschlagen:',e.message);process.exitCode=1;reason='recording_error';}}
   const sealed=await app.stop();
   operationSafe=true;
   if(sealed?.checkpoint)finalCheckpoint=sealed.checkpoint.seq;
   if(sealed?.checkpoint)diagnostics.write('WORLD_CHECKPOINT_SEALED',{
    version:sealed.checkpoint.seq,validation:sealed.checkpoint.validation,elapsedMs:sealed.elapsedMs});
  }
  catch(e){console.error('Beenden fehlgeschlagen:',e);process.exitCode=1;reason='shutdown_error';}
  finally{
   if(observation)try{observation.close(reason);}catch(e){console.error('Beobachtungsabschluss fehlgeschlagen:',e.message);process.exitCode=1;}
   diagnostics.close();if(temporary)rmSync(temporary,{recursive:true,force:true});
  }
  if(finalSample&&process.connected&&process.send){
   await new Promise(resolve=>process.send({channel:'alw-observation-v1',phase:'final',minute:finalSample.minute,version:finalSample.version,checkpointVersion:finalCheckpoint,reason,clean:!process.exitCode},()=>resolve()));
  }
  process.exit(process.exitCode??0);};
 if(observeStart)monitor=setInterval(()=>{
  try{const result=observation.sample(app);observationHeartbeat('sample',{minute:result.minute,version:result.version,clockRunning:result.clockRunning,geminiStatus:geminiObserve&&service?.alphaBudgetStatus?{...service.alphaBudgetStatus(),lastStatus:lastApiStatus,lastBlock:lastApiBlock}:null});if(result.clockError){process.exitCode=1;void stop('clock_error');}}
  catch(e){console.error('Beobachtung fehlgeschlagen:',e.message);process.exitCode=1;void stop('recording_error');}
 },Math.max(5000,interval));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void stop());
 if(observeStart&&process.send){process.once('disconnect',()=>{process.exitCode=1;void stop('supervisor_disconnected');});if(!process.connected){process.exitCode=1;void stop('supervisor_disconnected');}}

 if(useRadium){
  try{
   const session=await prepareRadiumSimulation({port:bound,token,signal:mindAbort.signal,
    budgetPath:join(temporary??join(root,'mind','data'),'radium-decisions.json')});
   const {profile,mindOptions}=session;
   console.log(`Radium · ${profile.layoutId} · Handlungsvertrag v${profile.opportunityVersion} · ${profile.contracts.length} Architekturverträge erkannt.`);
   const status={
    ready:`Radium bereit · bis zu ${mindOptions.dailyDecisions} Anfragen pro Tag · Budget ${session.budgetUsd.toFixed(2)} USD pro Start.`,
    missing_key:'RADIUM_API_KEY fehlt. Die Welt läuft mit lokalen Regeln.',
    budget_disabled:'Radium-Budget deaktiviert. Die Welt läuft mit lokalen Regeln.',
   };
   console.log(status[session.status]);
   service=new MindService({port:bound,token,...mindOptions});
  }catch(error){
   if(active)console.warn(`Radium konnte den Host nicht übernehmen (${error.message}). Lokale Regeln aktiv.`);
  }
 }else if(geminiObserve){
  service=createAlphaGeminiMind({port:bound,token:mindToken,onUsage:usage=>{lastApiStatus=usage.status;lastApiBlock=usage.reason??null;observationHeartbeat('budget',{geminiStatus:service?.alphaBudgetStatus?{...service.alphaBudgetStatus(),lastStatus:lastApiStatus,lastBlock:lastApiBlock}:null});try{observation.write('MIND',{source:'api_usage',usage,simMinute:app.world.frame().simMinute});if(usage.status==='blocked')console.warn('[Alpha API Budget] '+usage.reason);else console.log('[Alpha API] '+usage.status+' · '+(usage.measured?'Tokenmessung':'Vorsichtsschaetzung')+' · heute $'+(usage.dayTotals.micro/1e6).toFixed(5)+' · Monat $'+(usage.monthTotals.micro/1e6).toFixed(5)); }catch{process.exitCode=1;void stop('recording_error');}}});
  console.log('Gemini-Mind aktiviert · begrenzte Bewohnerentscheidungen · lokale Regeln bleiben aktiv.');
 }else if(ollamaObserve){
  service=createOllamaLocalMind({port:bound,token:mindToken});
  console.log(`Lokale Ollama-KI aktiviert (${process.env.ALW_OLLAMA_MODEL??'llama3.1:8b'}) · Null-Euro-Betrieb · lokale Regeln bleiben aktiv.`);
 }else if(!verification&&!alphaStart){
  const mind=createMindFromEnvironment({port:bound,token});
  service=mind.service;
  console.log(mind.enabled?`Mind bereit · ${mind.available} konfigurierte Ziele`:'Lokale Regeln aktiv.');
 }else console.log('Lokale Regeln aktiv.');

 if(active&&service?.enabled){
  let lastSource;
  const poll=()=>{
   if(!active||mindWork)return;
   mindWork=service.step().then(result=>{
    if(['not_due','no_choices','intent_pending','in_flight'].includes(result.source))return;
    if(geminiObserve&&(result.source!==lastSource||result.source==='live_api')){
     if(['exhausted','budget_exhausted','provider_error','unsupported_provider'].includes(result.source))console.warn('[Alpha-Hinweis] Gemini derzeit nicht verfuegbar: '+result.source+' · lokale Regeln laufen weiter.');
     try{observation.write('MIND',{source:result.source,accepted:result.accepted??null,traceId:result.traceId??null,simMinute:app.world.frame().simMinute});}
     catch{process.exitCode=1;void stop('recording_error');return;}
    }
    if(result.source!==lastSource||['live_api','local_cache'].includes(result.source))console.log('Mind:',JSON.stringify(result));
    lastSource=result.source;
   }).catch(async error=>{
    if(geminiObserve&&String(error.message).includes('STALE_VERSION')){
     try{observation.write('MIND',{source:'stale_context',simMinute:app.world.frame().simMinute});}catch{process.exitCode=1;void stop('recording_error');}
    }
    if(!String(error.message).includes('STALE_VERSION')){
     console.warn('Mind:',error.message);
     if(geminiObserve)try{observationHeartbeat('warning',{code:'HOST_ERROR'});observation.write('MIND',{source:'host_error',simMinute:app.world.frame().simMinute});}catch{process.exitCode=1;void stop('recording_error');}
     await service.heartbeat(false);
    }
   }).finally(()=>{mindWork=null;});
  };
  poll();
  timer=setInterval(poll,8000);
 }
}catch(err){
 active=false;if(timer)clearInterval(timer);if(monitor)clearInterval(monitor);
 if(observation)try{observation.close('startup_error');}catch{}
 if(app)try{await app.stop();operationSafe=true;}catch(stopErr){console.error('Stop nach Startfehler fehlgeschlagen:',stopErr);}
 if(temporary)rmSync(temporary,{recursive:true,force:true});
 console.error('Start fehlgeschlagen:',err?.stack??err.message);diagnostics.write('START_FAILED',{message:err.message});diagnostics.close();process.exitCode=1;
}
