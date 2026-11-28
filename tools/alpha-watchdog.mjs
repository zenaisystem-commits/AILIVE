#!/usr/bin/env node
/** Independent liveness supervisor. No world access, commands or automatic restart. */
import {fork,spawn} from 'node:child_process';
import {mkdirSync,mkdtempSync,openSync,writeFileSync,fsyncSync,closeSync,statfsSync,renameSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes} from 'node:crypto';
import {joinOperation,operationEnvironment} from './operation-lock.mjs';
import {createDashboardGateway} from './alpha-dashboard-gateway.mjs';
import {performance} from 'node:perf_hooks';
import {summarizeObservation} from './alpha-observation-report.mjs';
const MiB=1024*1024;
function freeBytes(path){const fs=statfsSync(path);return fs.bavail*fs.bsize;}

async function superviseWorld({root,entry=join(root,'launcher.mjs'),args=['--alpha-observe'],env=process.env,
 startupMs=30*60_000,heartbeatMs=180_000,progressMs=300_000,shutdownMs=15*60_000,killGraceMs=30_000,pollMs=1000,storagePollMs=30_000,storageWarnBytes=1024*MiB,storageStopBytes=256*MiB,storageProbe=freeBytes,developerEnabled=env.ALW_ALPHA_DEVELOPER==='1',gateway=null,onReady=()=>{},developerGraceMs=30_000,developerEntry=join(root,'tools','developer-agent','alpha-research-agent.mjs')}={}){
 const base=join(root,'logs','alpha-watchdog');mkdirSync(base,{recursive:true,mode:0o700});
 const directory=mkdtempSync(join(base,'run-'));gateway?.attach(directory);const fd=openSync(join(directory,'watchdog.jsonl'),'wx',0o600);
 let sequence=0,child,phase='startup',last=performance.now(),progress=last,minute=null,version=null,stopReason=null,forceAt=null,recordingFailed=false;
 const clockCanPause=args.includes('--alpha-play');
 let clockPaused=false;
 let finalState=null,developerExit=null,lastMetrics=null,lastHeartbeatAt=null,peakRssBytes=null;
 let developer=null,developerProcess=developerEnabled?'starting':'disabled';const warnings=[];
 function notifyDeveloper(code,m=minute,v=version){if(lastMetrics)lastMetrics={...lastMetrics,heartbeatAgeMs:Math.max(0,Math.round(performance.now()-lastHeartbeatAt))};warnings.push({code,minute:m,time:new Date().toISOString()});if(warnings.length>40)warnings.shift();if(developer?.connected)try{developer.send({code,minute:m,version:v,metrics:lastMetrics},()=>{});}catch{/* sidecar cannot stop world */}}
 let timer,observationDirectory=null,ready=false,shutdownSeen=false,childStopReason=null,lastStorage=null,storageWarned=false,lastStoragePoll=-Infinity;const handlers=new Map();
 const statusFile=join(directory,'status.json');
 function status(extra={}){try{writeFileSync(statusFile+'.tmp',JSON.stringify({phase,minute,version,reason:stopReason,observationDirectory,developerEnabled,developerProcess,patchQA:!!env.ALW_DEVELOPER_TEST_IMAGE,heartbeatMs,warnings,freeBytes:lastStorage,worldRssBytes:lastMetrics?.rssBytes??null,peakRssBytes,updatedAt:new Date().toISOString(),...extra},null,2)+'\n',{mode:0o600});renameSync(statusFile+'.tmp',statusFile);}catch(e){recordingFailed=true;evidence('STATUS_WRITE_ERROR',{message:e.message});requestStop('WATCHDOG_STATUS_ERROR');}}
 async function stopDeveloper(){if(developer?.connected)developer.disconnect();
  if(developerExit&&developer.exitCode===null&&developer.signalCode===null){
   let deadline;const done=await Promise.race([developerExit.then(()=>true),new Promise(resolve=>{deadline=setTimeout(()=>resolve(false),developerGraceMs);})]);clearTimeout(deadline);
   if(!done){developer.kill('SIGKILL');console.warn('Coding-Agent: Abschlussfrist überschritten; Prozess beendet.');let killDeadline;await Promise.race([developerExit,new Promise(resolve=>{killDeadline=setTimeout(resolve,1000);})]);clearTimeout(killDeadline);developerProcess='forced';}
  }
 }
 function storage(){lastStoragePoll=performance.now();try{lastStorage=Math.min(storageProbe(directory),storageProbe(join(root,'simulation','data')));}catch(e){if(e.code==='ENOENT'){try{lastStorage=Math.min(storageProbe(directory),storageProbe(root));}catch(err){evidence('STORAGE_PROBE_ERROR',{message:err.message});return 'STORAGE_PROBE_ERROR';}}else{evidence('STORAGE_PROBE_ERROR',{message:e.message});return 'STORAGE_PROBE_ERROR';}}
  if(!Number.isFinite(lastStorage)||lastStorage<0)return 'STORAGE_PROBE_ERROR';
  if(lastStorage<=storageStopBytes){evidence('STORAGE_CRITICAL',{freeBytes:lastStorage,stopBytes:storageStopBytes});return 'LOW_DISK_SPACE';}
  if(lastStorage<=storageWarnBytes&&!storageWarned){storageWarned=true;evidence('STORAGE_WARNING',{freeBytes:lastStorage,warnBytes:storageWarnBytes});notifyDeveloper('STORAGE_WARNING');console.warn('Beobachtung: Speicherplatz wird knapp:',Math.floor(lastStorage/MiB),'MiB frei.');}else if(lastStorage>storageWarnBytes)storageWarned=false;return null;
 }
 function record(kind,data={}){writeFileSync(fd,JSON.stringify({sequence:++sequence,time:new Date().toISOString(),kind,...data})+'\n');fsyncSync(fd);}
 function evidence(kind,data={}){try{record(kind,data);}catch(e){recordingFailed=true;console.error('Watchdog-Protokollfehler:',e.message);requestStop('WATCHDOG_RECORDING_ERROR');}}
 function requestStop(reason){if(stopReason)return;stopReason=reason;phase='stopping';last=performance.now();
  // Durable logging can be slow: the child's grace period starts at signal delivery.
  if(!recordingFailed)evidence('STOP_REQUEST',{reason,minute,version});child?.kill('SIGTERM');forceAt=performance.now()+(reason==='LOW_DISK_SPACE'?shutdownMs:killGraceMs);}
 try{
  console.log(`Externer Beobachtungswächter: ${directory}`);
  record('START',{startupMs,heartbeatMs,progressMs,shutdownMs,killGraceMs,storageWarnBytes,storageStopBytes});
  const preflight=storage();if(preflight){stopReason=preflight;phase='ended';evidence('END',{reason:preflight,code:null,signal:null,minute,version,clean:false});status({clean:false});try{writeFileSync(join(directory,'abschluss.json'),JSON.stringify({supervisor:{reason:preflight,clean:false,code:null,signal:null,minute,version},observation:null},null,2)+'\n',{flag:'wx',mode:0o600});}catch{}return {directory,reason:preflight,code:1,childCode:null,signal:null,minute,version};}
  status();if(stopReason)throw Error(stopReason);
  if(developerEnabled){try{const developerEnv=Object.fromEntries(['PATH','HOME','TMPDIR','RADIUM_API_KEY','ALW_DEVELOPER_BUDGET_USD','ALW_DEVELOPER_TEST_IMAGE','USER','LOGNAME','XDG_RUNTIME_DIR','DOCKER_CONFIG'].filter(k=>env[k]!==undefined).map(k=>[k,env[k]]));developer=fork(developerEntry,[join(directory,'developer')],{cwd:root,env:developerEnv,stdio:['ignore','inherit','inherit','ipc'],execArgv:[]});developerProcess='running';developer.on('error',()=>{developerProcess='error';console.warn('Coding-Agent nicht verfuegbar; Welt laeuft weiter.');});developerExit=new Promise(resolve=>{developer.once('exit',resolve);developer.once('error',resolve);});developer.on('exit',()=>{developerProcess='ended';});}catch{developerProcess='error';console.warn('Coding-Agent konnte nicht gestartet werden.');}}
  const worldEnv={...env,ALW_OPERATIONS_RUN_DIR:directory,...(gateway?{ALW_SANDBOX_PORT:'0',ALW_OPEN_BROWSER:'0',ALW_DASHBOARD_GATEWAY:'1'}:{})};delete worldEnv.RADIUM_API_KEY;delete worldEnv.ALW_DEVELOPER_TEST_IMAGE;
  child=fork(entry,args,{cwd:root,env:worldEnv,stdio:['inherit','inherit','inherit','ipc']});
  evidence('CHILD_STARTED',{pid:child.pid??null});
  const result=new Promise(resolve=>{
   child.once('error',e=>{evidence('CHILD_ERROR',{message:e.message});});
   child.once('close',(code,signal)=>resolve({code,signal}));
  });
  child.on('message',message=>{
   if(!message||message.channel!=='alw-observation-v1')return;
   const now=performance.now();
   if(message.phase==='budget'){gateway?.budget(message.geminiStatus);return;}
   if(message.phase==='warning'){notifyDeveloper(message.code,message.minute,message.version);return;}
   if(message.phase==='shutdown'&&ready&&!shutdownSeen){shutdownSeen=true;childStopReason=typeof message.reason==='string'?message.reason:null;if(!stopReason){phase='shutdown';last=now;}evidence('SHUTDOWN',{minute,version,childStopReason});status();return;}
   if(message.phase==='final'&&ready&&shutdownSeen&&!finalState&&Number.isSafeInteger(message.minute)&&Number.isSafeInteger(message.version)&&message.minute>=minute&&message.version>=version){
    finalState={minute:message.minute,version:message.version,checkpointVersion:message.checkpointVersion,clean:message.clean===true,reason:message.reason};evidence('FINAL_STATE',finalState);return;
   }
   if(stopReason)return;
   if(message.phase!=='sample'||!['startup','running'].includes(phase)||!Number.isSafeInteger(message.minute)||!Number.isSafeInteger(message.version)||message.minute<0||message.version<0)return;
   if(minute!==null&&(message.minute<minute||message.version<version)){requestStop('HEARTBEAT_REGRESSION');return;}
   if(phase==='startup'){phase='running';ready=true;progress=now;const reported=message.observationDirectory;if(typeof reported==='string'&&dirname(resolve(reported))===join(root,'logs','alpha-observation'))observationDirectory=resolve(reported);evidence('READY',{minute:message.minute,version:message.version,observationDirectory:typeof message.observationDirectory==='string'?message.observationDirectory:null});}
   const paused=clockCanPause&&message.clockRunning===false;
   if(paused||clockPaused||minute===null||message.minute>minute)progress=now;
   clockPaused=paused;
   minute=message.minute;version=message.version;last=now;lastHeartbeatAt=now;lastMetrics={rssBytes:Number.isSafeInteger(message.rssBytes)&&message.rssBytes>=0?message.rssBytes:null,heartbeatAgeMs:0};if(lastMetrics.rssBytes!==null)peakRssBytes=Math.max(peakRssBytes??0,lastMetrics.rssBytes);if(message.geminiStatus)gateway?.budget(message.geminiStatus);
   evidence('HEARTBEAT',{minute,version,rssBytes:lastMetrics.rssBytes});status();if(gateway&&message.port){gateway.ready(message.port);onReady();}
  });
  let lastPoll=performance.now();
  timer=setInterval(()=>{
   const now=performance.now(),gap=now-lastPoll;lastPoll=now;
   // A suspended parent cannot reliably attribute elapsed time to a frozen child.
   if(gap>Math.max(10_000,pollMs*10)){last+=gap;progress+=gap;if(forceAt!==null)forceAt+=gap;evidence('SUPERVISOR_GAP',{gapMs:Math.round(gap)});}
   if(stopReason){if(forceAt!==null&&now>=forceAt){forceAt=null;evidence('FORCE_KILL',{reason:stopReason,minute,version});child.kill('SIGKILL');}return;}
   if(now-lastStoragePoll>=storagePollMs){const reason=storage();if(reason){requestStop(reason);return;}}
   if(phase==='startup'&&now-last>=startupMs)requestStop('STARTUP_TIMEOUT');
   else if(phase==='shutdown'&&now-last>=shutdownMs)requestStop('SHUTDOWN_TIMEOUT');
   else if(phase==='running'&&now-last>=heartbeatMs)requestStop('HEARTBEAT_TIMEOUT');
   else if(phase==='running'&&!clockPaused&&now-progress>=progressMs)requestStop('NO_SIMULATION_PROGRESS');
  },pollMs);
  for(const signal of ['SIGINT','SIGTERM']){const handler=()=>{
   if(stopReason)return;stopReason='OPERATOR_STOP';phase='stopping';evidence('STOP_REQUEST',{reason:stopReason,minute,version});child.kill('SIGTERM');forceAt=performance.now()+shutdownMs;
  };handlers.set(signal,handler);process.on(signal,handler);}
  const {code,signal}=await result;gateway?.end();clearInterval(timer);
  let observation=null,reportError=null;
  if(observationDirectory){try{observation=await summarizeObservation(observationDirectory);}catch(e){reportError=e.message;}}
  const finalValid=!observationDirectory||!!(finalState?.clean&&finalState.checkpointVersion===finalState.version&&observation?.status==='CLOSED'&&observation.endMinute===finalState.minute&&observation.endVersion===finalState.version);
  const clean=finalValid&&ready&&shutdownSeen&&!recordingFailed&&code===0&&!signal&&(!stopReason||stopReason==='OPERATOR_STOP');
  const reason=recordingFailed?'WATCHDOG_RECORDING_ERROR':(!finalValid&&code===0&&(!stopReason||stopReason==='OPERATOR_STOP')?'FINAL_STATE_UNVERIFIED':stopReason??(clean?'CHILD_CLOSED':code===0&&!ready?'EXIT_BEFORE_READY':code===0&&!shutdownSeen?'UNEXPECTED_CLEAN_EXIT':'CHILD_EXIT_ERROR'));
  if(!clean){notifyDeveloper(reason);if(['clock_error','recording_error','shutdown_error'].includes(childStopReason))notifyDeveloper(childStopReason.toUpperCase());}
  await stopDeveloper();
  try{writeFileSync(join(directory,'abschluss.json'),JSON.stringify({supervisor:{reason,clean:clean&&!recordingFailed,code,signal,minute,version,childStopReason,finalState,reportError,developerProcess},observation},null,2)+'\n',{flag:'wx',mode:0o600});}catch(e){reportError=e.message;}
  evidence('END',{reason,code,signal,minute,version,clean:clean&&!reportError,childStopReason,finalState,reportError});
  phase='ended';stopReason=reason;status({clean:clean&&!recordingFailed&&!reportError,childCode:code,signal,finalState,reportError});
  return {directory,reason,code:clean&&!recordingFailed&&!reportError?0:1,childCode:code,signal,minute,version,finalState,...(reportError?{reportError}:{})};
 }finally{gateway?.end();if(developer?.connected)developer.disconnect();clearInterval(timer);
  await stopDeveloper();for(const [signal,handler] of handlers)process.off(signal,handler);closeSync(fd);}
}
// Keep the lease until both world and sidecar have finished. On an unexpected
// exception retain an owned lease for manual inspection rather than unlock blindly.
export async function supervise(options={}){
 const lease=joinOperation(options.root,options.env??process.env);
 const result=await superviseWorld({...options,env:operationEnvironment(options.env??process.env,lease)});
 lease();return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const mode=process.argv[2];
  if(process.argv.length>3||mode!==undefined&&!['--gemini','--ollama','--play'].includes(mode))throw Error('WATCHDOG_ARGUMENTS_FORBIDDEN');const tick=Number(process.env.ALW_AUTO_TICK_MS??1000);if(!Number.isSafeInteger(tick)||tick<100)throw Error('INVALID_ALPHA_TICK');
  const root=resolve(import.meta.dirname,'..'),gemini=mode==='--gemini',ollama=mode==='--ollama',offlineClockControl=mode==='--play';
  const useGateway=process.env.ALW_PERSISTENT_DASHBOARD==='1';
  const token=process.env.ALW_SIM_TOKEN||randomBytes(24).toString('hex');
  const gateway=useGateway?await createDashboardGateway({root,port:Number(process.env.ALW_SANDBOX_PORT??4242),token,gemini,offlineClockControl}):null;
  let announced=false,operatorStop=false;const markStop=()=>{operatorStop=true;};
  const announce=()=>{if(!gateway||announced)return;announced=true;const url=`http://127.0.0.1:${gateway.port}`;console.log(`Oberflaeche: ${url}`);if(process.stdout.isTTY)console.log(`Operator-Token (nur lokal): ${token}`);if(process.platform==='darwin'&&process.env.ALW_OPEN_BROWSER!=='0'){const browser=spawn('open',[url+'#operator='+encodeURIComponent(token)],{detached:true,stdio:'ignore'});browser.on('error',()=>{});browser.unref();}};
  if(gateway)for(const sig of ['SIGINT','SIGTERM'])process.on(sig,markStop);
  try{
   const result=await supervise({root,args:[ollama?'--alpha-ollama':gemini?'--alpha-gemini':offlineClockControl?'--alpha-play':'--alpha-observe'],env:gateway?{...process.env,ALW_SIM_TOKEN:token}:process.env,gateway,onReady:announce,heartbeatMs:Math.max(180_000,tick*4),progressMs:Math.max(300_000,tick*6)});
   console.log('Beobachtungswächter beendet:',result.reason);process.exitCode=result.code;
   if(gateway&&result.code!==0&&!operatorStop){announce();console.log('Diagnose bleibt erreichbar. Ctrl+C schliesst die Oberflaeche.');await new Promise(resolve=>{const close=()=>{process.off('SIGINT',close);process.off('SIGTERM',close);resolve();};process.on('SIGINT',close);process.on('SIGTERM',close);});}
  }finally{if(gateway){for(const sig of ['SIGINT','SIGTERM'])process.off(sig,markStop);await gateway.close();}}

 }catch(e){console.error('Beobachtungswächter:',e.message);process.exitCode=1;}
}
