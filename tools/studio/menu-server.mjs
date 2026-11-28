/** Local-only Studio control plane. Fixed actions use the existing operating lock. */
import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {getSetting,saveSetting,forgetSetting,detectImage} from '../alpha-local-settings.mjs';
import {acquireOperation} from '../alpha-operation.mjs';
import {defaultSettings,loadStudioSettings,saveStudioSettings,menuProfileEnv} from './project-settings.mjs';
import {agentProviders,defaultAgentProfile,loadAgentProfile,saveAgentProfile,validateStudioAgentProfile} from './agent-providers.mjs';
import {checkProvider} from './provider-check.mjs';
import {createLiveEvidence} from './live-evidence.mjs';
import {planResearch} from './research-planner.mjs';
import {readJournal} from './journal-research.mjs';
import {labInventory,runLab,labCatalog,labMemory} from './research-lab.mjs';
import {jobInventory,changeJob,tickJobs} from './research-jobs.mjs';
import {runInventory,currentRunHealth} from './run-inventory.mjs';
import {researchInventory,saveResearch} from './research-store.mjs';
import {investigateResearch,readInvestigation,investigationRevisions} from './research-investigation.mjs';
import {patchStatus,verifyResearchPatch,approveResearchPatch} from './patch-workshop.mjs';
import {releaseStatus,rollbackRelease} from '../alpha-release-manager.mjs';
import {projectInventory,backupName} from './project-inventory.mjs';
import {restoreGuard} from '../alpha-restore-guard.mjs';
import {autoBackupState,saveAutoBackup} from './auto-backup.mjs';
import {knowledgeInventory,createKnowledgeBackup,restoreKnowledgeBackup} from './research-backup.mjs';
import {beginOperationRecord,recoveryOverview} from './recovery-center.mjs';
import {createResourceMonitor} from './resource-monitor.mjs';

const actions=Object.freeze({offline:['--offline'],live:['--run'],sandbox:['--sandbox'],diagnose:['--diagnose'],backup:['--backup'],report:['--report'],shareReport:['--testbericht'],quick:['--test-quick'],full:['--test-full'],resilience:['--test-resilience'],restore:['--restore'],recover:['--recover'],finishRestore:['--finish-restore']});
const files=new Map([['/', ['menu.html','text/html; charset=utf-8']],['/menu.css',['menu.css','text/css; charset=utf-8']],['/menu.js',['menu.js','text/javascript; charset=utf-8']],['/research-handoff.mjs',['research-handoff.mjs','text/javascript; charset=utf-8']],['/dashboard.css',['../../dashboard/dashboard.css','text/css; charset=utf-8']]]);
// Only a bounded, plain version identifier may enter the static HTML.
function releaseLabel(root){try{return /^Alpha 0\.1 (DEV[0-9A-Za-z]+|RC[1-9][0-9]*)(?:\s|$)/.exec(readFileSync(join(root,'VERSION'),'utf8'))?.[1]??'Entwicklung';}catch{return 'Entwicklung';}}
const worldAction=id=>id==='offline'||id==='live'||id==='sandbox';
const validKey=value=>typeof value==='string'&&value.length>0&&value.length<=4096&&!/[\x00-\x20\x7f]/.test(value);
const secureEqual=(a,b)=>{const x=Buffer.from(a??''),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
function readProvider(home,name,env){
 if(env[name+'_API_KEY'])return 'environment';
 try{return getSetting(home,name)?'saved':'missing';}catch(e){return e.code==='ENOENT'?'missing':'invalid';}
}
async function readBody(req){
 if(req.headers['content-type']!=='application/json')throw Error('JSON_REQUIRED');
 const parts=[];let size=0;for await(const part of req){size+=part.length;if(size>(req.url==='/api/research'?24576:12288))throw Error('BODY_TOO_LARGE');parts.push(part);}
 const value=JSON.parse(Buffer.concat(parts).toString('utf8'));if(!value||Array.isArray(value)||typeof value!=='object')throw Error('INVALID_BODY');return value;
}
export function openBrowser(url,{platform=process.platform,launch=spawn,notify=console.log}={}){
 const command=platform==='darwin'?'open':'xdg-open';let reported=false;
 const fallback=()=>{if(!reported){reported=true;notify('Browser konnte nicht automatisch geöffnet werden. Öffne die oben angezeigte private Studio-Adresse manuell im Browser.');}};
 try{const child=launch(command,[url],{stdio:'ignore',detached:true});child.on('error',fallback);child.once('exit',(code,signal)=>{if(code!==0||signal)fallback();});child.unref();}catch{fallback();}
}
export async function createStudioMenu({root,home=homedir(),env=process.env,launch=spawn,port=0,providerFetch=fetch,patchVerifier,patchImageDetect=()=>detectImage(),backupPollMs=60000,resourceMonitor=createResourceMonitor(),resourcePollMs=5000}={}){
 root=resolve(root);const token=randomBytes(32).toString('hex');let job=null,closing=false,bound,investigation=null,probe=null;const lastProbe=new Map(),sessions=[];const evidence=createLiveEvidence(root);let trackedRun=null,recordError=false;
 resourceMonitor.sample();const resourceTimer=setInterval(()=>resourceMonitor.sample(),resourcePollMs);resourceTimer.unref();
 const evidenceTimer=setInterval(()=>{if(trackedRun)void evidence.read(trackedRun);},3000);evidenceTimer.unref();
 const researchOwner=randomUUID();let researchTick=null,researchJobError=null;
 const jobsTimer=setInterval(()=>{if(closing||researchTick||resourceMonitor.snapshot().backgroundPaused)return;researchTick=tickJobs(root,researchOwner,{idle:()=>!closing&&!job?.child&&!investigation&&!locked(),env}).then(()=>{researchJobError=null;},e=>{if(e.message!=='JOB_BUSY')researchJobError='JOB_STORE_UNSAFE';}).finally(()=>{researchTick=null;});},2000);jobsTimer.unref();
 const locked=()=>existsSync(join(root,'.alpha-operation.lock'));
 const providerState=()=>Object.fromEntries(agentProviders.map(n=>[n,readProvider(root,n,env)]));
 const settingsState=()=>{try{const value=loadStudioSettings(root);return {saved:!!value,invalid:false,value:value??defaultSettings()};}catch{return {saved:false,invalid:true,value:defaultSettings()};}};
 const agentState=()=>{try{const value=loadAgentProfile(root);return {saved:!!value,invalid:false,value:value??defaultAgentProfile()};}catch{return {saved:false,invalid:true,value:defaultAgentProfile()};}};
 const sessionSummary=j=>({id:j.id,action:j.action,phase:j.phase,startedAt:j.startedAt,finishedAt:j.finishedAt,code:j.code,signal:j.signal});
 const health=()=>job?.child&&job.liveRun?currentRunHealth(root,job.liveRun):null;
 const savedPatchImage=()=>{let image=env.ALW_DEVELOPER_TEST_IMAGE;try{if(!image)image=getSetting(home,'QA');}catch{}return /^sha256:[a-f0-9]{64}$/.test(image??'')?image:null;};
 const recovery=()=>recoveryOverview(root,{busy:!!job?.child||!!investigation||!!probe,locked:locked(),activeId:job?.child?job.id:null,activeRun:job?.liveRun??null,activeHealth:health(),recordError});
 const status=()=>({resources:resourceMonitor.snapshot(),restore:restoreGuard(root),patchImage:savedPatchImage(),sessions:sessions.map(s=>s===job?sessionSummary(s):s),studioSettings:settingsState(),agentProfile:agentState(),busy:!!job?.child||!!investigation||!!probe,investigating:!!investigation,probing:!!probe,locked:locked(),job:job?{...sessionSummary(job),runId:job.liveRun??null,health:health(),log:job.log,dashboard:job.port?`http://127.0.0.1:${job.port}`:null,operator:job.port?job.operator:null}:null,providers:providerState(),legacyProviders:Object.fromEntries(['GEMINI','RADIUM'].map(n=>[n,root!==home&&readProvider(home,n,{})==='saved']))});
 function start(action,backup){
  if(closing||job?.child||investigation||probe||locked())throw Error('OPERATION_BUSY');
  if(!Object.hasOwn(actions,action))throw Error('UNKNOWN_ACTION');
  const guard=restoreGuard(root);if((['offline','live','backup'].includes(action)&&guard!=='clear')||(['restore','recover'].includes(action)&&['pending','unsafe'].includes(guard))||action==='finishRestore'&&guard!=='pending')throw Error('ALPHA_RESTORE_PENDING');
  if(action==='restore'&&(!backupName(backup)||projectInventory(root).world.state!=='absent'))throw Error('RESTORE_NOT_AVAILABLE');
  if(action==='recover'&&(!backupName(backup)||!['present','incomplete'].includes(projectInventory(root).world.state)))throw Error('RESTORE_NOT_AVAILABLE');
  if(action==='live'&&settingsState().value.mindProvider!=='OLLAMA'&&!['GEMINI','RADIUM'].some(n=>['saved','environment'].includes(providerState()[n])))throw Error('NO_PROVIDER_CONFIGURED');
  const operator=randomBytes(24).toString('hex');
  const childEnv={...env,HOME:home,ALW_OPEN_BROWSER:'0',ALW_SANDBOX_PORT:'0',ALW_SIM_TOKEN:operator};
  childEnv.ALW_OFFLINE_CLOCK_CONTROL=action==='offline'?'1':'0';
  if(worldAction(action)){const settings=settingsState();if(settings.invalid&&action==='live')throw Error('INVALID_STUDIO_SETTINGS');Object.assign(childEnv,menuProfileEnv(action,settings.value));}
  // Maintenance and offline commands never inherit remote credentials.
  if(action!=='live')for(const name of Object.keys(childEnv))if(/^(GEMINI_API_KEY(?:_\d+)?|RADIUM_API_KEY|ALW_DEVELOPER_TEST_IMAGE)$/.test(name))delete childEnv[name];
  for(const name of Object.keys(childEnv))if(/^(OPENAI|ANTHROPIC|OPENROUTER)_API_KEY(?:_\d+)?$/.test(name))delete childEnv[name];
  if(action==='sandbox')delete childEnv.ALW_WORLD_DB;
  delete childEnv.ALW_DASHBOARD_GATEWAY;
  const current={id:randomBytes(12).toString('hex'),startedAt:new Date().toISOString(),finishedAt:null,action,operator,phase:'starting',log:'',line:'',port:null,code:null,signal:null,child:null,done:null};
  let finish;try{finish=beginOperationRecord(root,current);}catch{recordError=true;throw Error('RECOVERY_STORE_UNSAFE');}
  const complete=outcome=>{try{finish(outcome);}catch{recordError=true;}};
  let child;try{child=launch('bash',['Starten.command',...actions[action],...(['restore','recover'].includes(action)?[backup]:[])],{cwd:root,env:childEnv,stdio:['ignore','pipe','pipe']});}catch{complete({failed:true});throw Error('START_FAILED');}
  current.child=child;if(job&&sessions[0]===job)sessions[0]=sessionSummary(job);job=current;sessions.unshift(current);if(sessions.length>20)sessions.pop();
  function consume(chunk){
   const text=chunk.toString('utf8');
   // Live provider output remains in the local terminal, never in the browser API.
   process.stdout.write(text);
   if(action!=='live')current.log=(current.log+text).slice(-16000);
   if((action==='offline'||action==='live')&&!current.liveRun){current.evidenceLine=((current.evidenceLine??'')+text).slice(-8192);const prefix='Externer Beobachtungswächter: '+join(root,'logs','alpha-watchdog')+'/';const line=current.evidenceLine.split('\n').slice(0,-1).find(l=>l.startsWith(prefix)&&/^run-[A-Za-z0-9]{1,40}\r?$/.test(l.slice(prefix.length)));if(line){current.liveRun=line.slice(prefix.length).trim();trackedRun=current.liveRun;current.evidenceLine='';}}
   if(worldAction(action)&&!current.port){
    current.line=(current.line+text).slice(-4096);
    const found=/(?:^|\n)Oberflaeche: http:\/\/127\.0\.0\.1:(\d{1,5})\r?\n/.exec(current.line);
    if(found&&Number(found[1])>0&&Number(found[1])<=65535){current.port=Number(found[1]);if(current.phase==='starting')current.phase='ready';}
   }
  }
  child.stdout?.on('data',consume);child.stderr?.on('data',consume);
  current.done=new Promise(ok=>{child.once('error',()=>{current.phase='failed';current.log+='\nStartprozess konnte nicht geöffnet werden.';});child.once('close',(code,signal)=>{current.child=null;current.finishedAt=new Date().toISOString();current.code=code;current.signal=signal;current.port=null;current.phase=(code===0||action==='shareReport'&&code===2)&&!signal&&current.phase!=='failed'?'finished':'failed';complete({code,signal,runId:current.liveRun,failed:current.phase==='failed'});ok();});});
 }
 const backupTimer=setInterval(()=>{if(closing||job?.child||investigation||probe||researchTick||locked())return;try{if(autoBackupState(root,recovery()).state==='due')start('backup');}catch{ /* start records a failure; no rapid retries */ }},backupPollMs);backupTimer.unref();
 function stop(){if(!job?.child||!worldAction(job.action)||job.phase!=='ready')throw Error('STOP_NOT_AVAILABLE');job.phase='stopping';job.child.kill('SIGTERM');}
 function stopAndClose(){if(closing)return;closing=true;clearInterval(evidenceTimer);clearInterval(jobsTimer);clearInterval(backupTimer);clearInterval(resourceTimer);const active=job; // never force-remove the existing operation lock
  if(active?.child&&worldAction(active.action)&&active.phase!=='stopping'){active.phase='stopping';active.child.kill('SIGTERM');}
  void Promise.allSettled([active?.done,investigation,probe,researchTick]).then(()=>{server.close();server.closeAllConnections();});
 }
 async function handle(req,res){
  const send=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  if(req.headers.host!==`127.0.0.1:${bound}`||req.headers.origin&&req.headers.origin!==`http://127.0.0.1:${bound}`)return send(403,{error:'HOST_OR_ORIGIN_DENIED'});
  if(req.method==='GET'&&files.has(req.url)){const [file,type]=files.get(req.url);const body=readFileSync(join(import.meta.dirname,file));res.writeHead(200,{'Content-Type':type});return res.end(file==='menu.html'?body.toString('utf8').replace('>__ALW_RELEASE__<','>'+releaseLabel(root)+'<'):body);}
  if(!secureEqual(req.headers.authorization,'Bearer '+token))return send(401,{error:'STUDIO_TOKEN_REQUIRED'});
  if(req.method==='GET'&&req.url==='/api/status')return send(200,status());
  if(req.method==='GET'&&req.url==='/api/recovery'){const r=recovery();return send(200,{...r,autoBackup:autoBackupState(root,r),knowledge:knowledgeInventory(root)});}
  if(req.method==='GET'&&req.url==='/api/patch/release'){try{return send(200,{release:releaseStatus(root)});}catch{return send(400,{error:'PATCH_STORE_UNSAFE'});}}
  const patchPath=/^\/api\/patch\/([a-f0-9-]{36})\/(\d{1,15})$/.exec(req.url);
  if(req.method==='GET'&&patchPath){try{return send(200,patchStatus(root,patchPath[1],Number(patchPath[2])));}catch{return send(400,{error:'PATCH_STORE_UNSAFE'});}}
  const historyPath=/^\/api\/investigate\/([a-f0-9-]{36})$/.exec(req.url);
  if(req.method==='GET'&&historyPath){try{return send(200,{revisions:investigationRevisions(root,historyPath[1])});}catch{return send(400,{error:'INVESTIGATION_STORE_UNSAFE'});}}
  const investigationPath=/^\/api\/investigate\/([a-f0-9-]{36})\/(\d{1,15})\/(local|radium|adaptive)$/.exec(req.url);
  if(req.method==='GET'&&investigationPath){try{return send(200,{report:readInvestigation(root,investigationPath[1],Number(investigationPath[2]),investigationPath[3])});}catch{return send(400,{error:'INVESTIGATION_STORE_UNSAFE'});}}
  if(req.method==='GET'&&req.url==='/api/lab'){try{const reports=labInventory(root);return send(200,{reports,...labCatalog(root),memory:labMemory(root,reports)});}catch{return send(400,{error:'LAB_UNSAFE'});}}
  if(req.method==='GET'&&req.url==='/api/research-jobs'){try{return send(200,{...jobInventory(root,researchOwner),workerError:researchJobError});}catch{return send(400,{error:'JOB_STORE_UNSAFE'});}}
  if(req.method==='GET'&&req.url==='/api/research-plan'){try{const {runs}=runInventory(root);const items=researchInventory(root).items;const live=trackedRun?await evidence.read(trackedRun):null;return send(200,planResearch({runs,items,evidence:live}));}catch{return send(400,{error:'RESEARCH_PLAN_UNAVAILABLE'});}}
  if(req.method==='GET'&&req.url==='/api/research'){try{return send(200,researchInventory(root));}catch{return send(400,{error:'RESEARCH_STORE_UNAVAILABLE'});}}
  const evidencePath=/^\/api\/live-evidence\/(run-[A-Za-z0-9]{1,40})$/.exec(req.url);
  if(req.method==='GET'&&evidencePath)return send(200,await evidence.read(evidencePath[1]));
  if(req.method==='GET'&&req.url==='/api/runs'){try{return send(200,runInventory(root));}catch{return send(400,{error:'RUN_INVENTORY_UNAVAILABLE'});}}
  if(req.method==='GET'&&req.url==='/api/project'){try{return send(200,projectInventory(root));}catch{return send(400,{error:'INVENTORY_UNAVAILABLE'});}}
  if(req.method!=='POST'||req.headers.origin!==`http://127.0.0.1:${bound}`)return send(403,{error:'METHOD_OR_ORIGIN_DENIED'});
  try{
   const data=await readBody(req);
   if(['/api/patch/image','/api/patch/verify','/api/patch/approve','/api/patch/rollback'].includes(req.url)){
    if(closing||job?.child||investigation||locked())throw Error('OPERATION_BUSY');
    const exact=keys=>Object.keys(data).length===keys.length&&keys.every(k=>Object.hasOwn(data,k));
    const unlock=acquireOperation(root);try{
     if(req.url==='/api/patch/image'&&exact([])){const image=patchImageDetect();return send(200,{image:/^sha256:[a-f0-9]{64}$/.test(image??'')?image:null});}
     if(req.url==='/api/patch/verify'&&exact(['id','revision','image'])){investigation=verifyResearchPatch({root,id:data.id,revision:data.revision,image:data.image,verifier:patchVerifier});return send(200,await investigation);}
     if(req.url==='/api/patch/approve'&&exact(['id','revision','approval']))return send(200,{release:approveResearchPatch(root,data.id,data.revision,data.approval)});
     if(req.url==='/api/patch/rollback'&&exact(['approval']))return send(200,{release:rollbackRelease(root,data.approval)});
     throw Error('INVALID_PATCH_ID');
    }finally{investigation=null;unlock();}
   }
   if(req.url==='/api/investigate'&&((data.mode==='adaptive'&&Object.keys(data).length===5&&Object.hasOwn(data,'profile')&&Object.hasOwn(data,'budgetMicro'))||(data.mode!=='adaptive'&&Object.keys(data).length===3))){
    if(closing||job?.child||investigation||locked())throw Error('OPERATION_BUSY');
    const settings=settingsState();if(settings.invalid&&data.mode!=='local')throw Error('INVALID_STUDIO_SETTINGS');
    const unlock=acquireOperation(root);try{if(data.mode==='adaptive'){const current=agentState();if(current.invalid||JSON.stringify(validateStudioAgentProfile(data.profile))!==JSON.stringify(current.value)||data.budgetMicro!==settings.value.radiumMicro)throw Error('AGENT_PROFILE_CHANGED');}investigation=investigateResearch({root,id:data.id,revision:data.revision,mode:data.mode,env,budgetMicro:settings.value.radiumMicro,fetchImpl:providerFetch});return send(200,{report:await investigation});}finally{investigation=null;unlock();}
   }
   if(req.url==='/api/lab'){if(closing||job?.child||investigation||locked())throw Error('OPERATION_BUSY');const promise=runLab(root,data);investigation=promise;try{return send(200,{report:await promise});}finally{investigation=null;}}
   if(req.url==='/api/journal-research'){if(closing||job?.child||investigation||locked())throw Error('OPERATION_BUSY');return send(200,readJournal(root,data));}
   if(req.url==='/api/knowledge-backup'||req.url==='/api/knowledge-restore'){
    if(closing||job?.child||investigation||probe||researchTick||locked())throw Error('OPERATION_BUSY');
    const saving=req.url==='/api/knowledge-backup';
    if(saving?Object.keys(data).length!==0:Object.keys(data).length!==2||data.confirm!==true||typeof data.id!=='string')throw Error('KNOWLEDGE_INVALID');
    let finish;try{finish=beginOperationRecord(root,{id:randomBytes(12).toString('hex'),action:saving?'knowledgeBackup':'knowledgeRestore',startedAt:new Date().toISOString()});}catch{recordError=true;throw Error('RECOVERY_STORE_UNSAFE');}
    let result;try{result=saving?createKnowledgeBackup(root):restoreKnowledgeBackup(root,data.id,researchOwner);}catch(e){try{finish({code:1,failed:true});}catch{recordError=true;}throw e;}
    try{finish({code:0});}catch{recordError=true;throw Error('RECOVERY_STORE_UNSAFE');}return send(200,{result});
   }
   if(req.url==='/api/research-jobs'){if(closing)throw Error('JOB_BUSY');await changeJob(root,researchOwner,data);return send(200,jobInventory(root,researchOwner));}
   if(req.url==='/api/research'){if(closing)throw Error('RESEARCH_BUSY');return send(200,{item:saveResearch(root,data)});}
   if(req.url==='/api/start'&&Object.keys(data).length===1&&typeof data.action==='string'&&!['restore','recover'].includes(data.action))start(data.action);
   else if(req.url==='/api/restore'&&Object.keys(data).length===1&&backupName(data.backup))start('restore',data.backup);
   else if(req.url==='/api/recover'&&Object.keys(data).length===2&&data.confirmPreserve===true&&backupName(data.backup))start('recover',data.backup);
   else if(req.url==='/api/auto-backup'&&Object.keys(data).length===1&&typeof data.enabled==='boolean'){
    if(closing||job?.child||investigation||probe||locked())throw Error('OPERATION_BUSY');const unlock=acquireOperation(root);try{saveAutoBackup(root,data.enabled);}finally{unlock();}
   }else if(req.url==='/api/profile'){
    if(closing||job?.child||locked())throw Error('OPERATION_BUSY');
    const unlock=acquireOperation(root);try{saveStudioSettings(root,data);}finally{unlock();}
   }else if(req.url==='/api/agent-profile'){
    if(closing||job?.child||locked())throw Error('OPERATION_BUSY');
    const unlock=acquireOperation(root);try{saveAgentProfile(root,data,env);}finally{unlock();}
   }else if(req.url==='/api/provider-check'&&Object.keys(data).length===1&&[...agentProviders,'OLLAMA'].includes(data.provider)){
    if(closing||job?.child||locked())throw Error('OPERATION_BUSY');
    if(Date.now()-(lastProbe.get(data.provider)??0)<10000)throw Error('PROBE_COOLDOWN');
    const unlock=acquireOperation(root);lastProbe.set(data.provider,Date.now());
    try{probe=checkProvider({root,provider:data.provider,env,fetchImpl:providerFetch});return send(200,{result:await probe});}finally{probe=null;unlock();}
   }
   else if(req.url==='/api/stop'&&!Object.keys(data).length)stop();
   else if(req.url==='/api/settings'&&agentProviders.includes(data.provider)&&Object.keys(data).length===2){
    if(closing||job?.child||locked())throw Error('OPERATION_BUSY');
    const unlock=acquireOperation(root);try{
     if(data.key===null)forgetSetting(root,data.provider);else if(validKey(data.key))saveSetting(root,data.provider,data.key);else throw Error('INVALID_KEY');
    }finally{unlock();}
   }else if(req.url==='/api/settings/import'&&['GEMINI','RADIUM'].includes(data.provider)&&Object.keys(data).length===1){
    if(closing||job?.child||locked())throw Error('OPERATION_BUSY');
    const unlock=acquireOperation(root);try{const key=getSetting(home,data.provider);if(!validKey(key))throw Error('INVALID_KEY');saveSetting(root,data.provider,key);}finally{unlock();}
   }else if(req.url==='/api/exit'&&!Object.keys(data).length){if(job?.child||investigation||probe)throw Error('OPERATION_BUSY');send(200,{ok:true});stopAndClose();return;}
   else return send(400,{error:'UNKNOWN_REQUEST'});
   return send(200,status());
  }catch(e){return send(['OPERATION_BUSY','RESEARCH_CONFLICT','RESEARCH_BUSY','JOB_BUSY','JOB_CONFLICT','JOB_DUPLICATE','JOB_STALE'].includes(e.message)||e.message.startsWith('ALPHA_OPERATION_LOCKED')?409:400,{error:['INVALID_LAB_REQUEST','LAB_NO_WORLD','LAB_UNSAFE','LAB_RECOVERY_REQUIRED','LAB_LIMIT','INVALID_JOURNAL_QUERY','JOURNAL_NOT_AVAILABLE','JOURNAL_UNSAFE','JOURNAL_RECOVERY_REQUIRED','JOURNAL_RANGE','JOURNAL_GAP','JOURNAL_EVENT_LIMIT','JOURNAL_INVALID_EVENT','JOURNAL_UNAVAILABLE','INVALID_JOB','JOB_STORE_UNSAFE','JOB_LIMIT','JOB_BUSY','JOB_CONFLICT','JOB_DUPLICATE','JOB_STALE','JOB_TERMINAL','RECOVERY_STORE_UNSAFE','ALPHA_RESTORE_PENDING','INVALID_BACKUP_SETTING','KNOWLEDGE_INVALID','KNOWLEDGE_UNSAFE','KNOWLEDGE_LIMIT','KNOWLEDGE_EMPTY','KNOWLEDGE_SPACE','KNOWLEDGE_CONFLICT','KNOWLEDGE_ACTIVE_JOBS','START_FAILED','OPERATION_BUSY','UNKNOWN_ACTION','NO_PROVIDER_CONFIGURED','STOP_NOT_AVAILABLE','INVALID_KEY','UNSAFE_LOCAL_SETTINGS','BODY_TOO_LARGE','JSON_REQUIRED','INVALID_STUDIO_SETTINGS','RESTORE_NOT_AVAILABLE','PROBE_COOLDOWN','INVALID_RESEARCH','INVALID_RESEARCH_SOURCE','RESEARCH_SOURCE_UNAVAILABLE','RESEARCH_OUTCOME_REQUIRED','RESEARCH_LIMIT','RESEARCH_CONFLICT','RESEARCH_BUSY','RESEARCH_STORE_UNAVAILABLE','UNSAFE_RESEARCH_STORE','INVALID_INVESTIGATION','INVESTIGATION_STORE_UNSAFE','INVESTIGATION_NOT_AVAILABLE','INVESTIGATION_LIMIT','INVESTIGATION_SENSITIVE_DATA','NO_RADIUM_KEY','NO_AGENT_KEY','INVALID_AGENT_PROFILE','AGENT_PROFILE_CHANGED','PATCH_MULTIPLE_PROPOSALS','BUDGET_LOCKED','BUDGET_EXHAUSTED','DUPLICATE_SOURCE_INCIDENT','INVALID_PATCH_ID','PATCH_STORE_UNSAFE','PATCH_IMAGE_REQUIRED','PATCH_NOT_AVAILABLE','PATCH_TARGET_UNSUPPORTED','PATCH_SOURCE_UNSAFE','STALE_PATCH_SOURCE','INVALID_PATCH_DIFF','PATCH_QA_REQUIRED','QA_NOT_ELIGIBLE','STALE_QA_SNAPSHOT','STALE_RELEASE_SOURCE','EXACT_HUMAN_APPROVAL_REQUIRED','ACTIVE_RELEASE_OR_CONFLICT','NO_ROLLBACK_OR_SOURCE_CONFLICT'].includes(e.message)?e.message:'REQUEST_REJECTED'});}
 }
 const server=http.createServer((req,res)=>{void handle(req,res).catch(()=>{if(res.headersSent){res.destroy();return;}res.writeHead(500,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({error:'STUDIO_INTERNAL_ERROR'}));});});
 server.requestTimeout=15000;server.headersTimeout=10000;
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',()=>{server.off('error',fail);ok();});});bound=server.address().port;
 return {url:`http://127.0.0.1:${bound}`,token,close:stopAndClose,server};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(process.argv.length!==2)throw Error('STUDIO_ARGUMENTS_FORBIDDEN');
 const root=resolve(import.meta.dirname,'../..');const menu=await createStudioMenu({root});const url=menu.url+'/#studio='+menu.token;
 console.log('AI Living World · '+releaseLabel(root)+' · Studio-Hauptmenü\n'+url+'\nPrivate Adresse nicht teilen. Startfenster geöffnet lassen. Browser schließen beendet die Welt nicht.');
 if(process.env.ALW_STUDIO_NO_BROWSER!=='1')openBrowser(url);
 for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,menu.close);
 menu.server.once('close',()=>{for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.off(sig,menu.close);});
}
