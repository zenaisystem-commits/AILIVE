/** Read-only evidence for an unassisted Alpha session. The SQLite journal is authoritative. */
import {mkdirSync,mkdtempSync,openSync,writeFileSync,fsyncSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

export function createObservation({root,maxBytes=8*1024*1024,now=()=>Date.now(),mindMode='rules',profile='ALPHA_HOME_V1',onWarning=()=>{}}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1024)throw Error('INVALID_OBSERVATION_FILE_LIMIT');
 const base=join(root,'logs','alpha-observation');mkdirSync(base,{recursive:true,mode:0o700});
 const directory=mkdtempSync(join(base,'run-'));
 let fd=null,part=0,bytes=0,sequence=0,closed=false,previous=null,stalled=0,slow=0;
 const rest=new Map(),warnings=new Set();
 function write(kind,data={}){
  if(closed)throw Error('OBSERVATION_CLOSED');
  const line=JSON.stringify({format:1,sequence:sequence+1,time:new Date(now()).toISOString(),kind,...data})+'\n';
  const size=Buffer.byteLength(line);
  if(fd===null||bytes+size>maxBytes&&bytes>0){
   if(fd!==null){closeSync(fd);fd=null;}
   fd=openSync(join(directory,`part-${String(++part).padStart(6,'0')}.jsonl`),'wx',0o600);bytes=0;
  }
  writeFileSync(fd,line);fsyncSync(fd);bytes+=size;sequence++;
 }
 function warning(code,details={}){write('WARNING',{code,...details});try{onWarning(code,details);}catch{/* independent observer */}console.warn(`[Alpha-Hinweis] ${code} · Weltminute ${details.simMinute??'?'}${details.personId?' · '+details.personId:''}`);}
 function sample(app){
  const world=app.world,frame=world.frame(),clock=app.clockStatus();
  const current={minute:frame.simMinute,version:frame.worldVersion,wall:now(),clockRunning:clock.running,secondsPerMinute:clock.secondsPerMinute};
  if(previous&&(current.minute<previous.minute||current.version<previous.version))throw Error('OBSERVATION_STATE_REGRESSION');
  const result={clockError:clock.error??null,clockRunning:clock.running,minute:current.minute,version:current.version};
  // A paused world still sends heartbeats. Repeat samples only when time, state, or clock settings change.
  if(clock.offlineClockControl&&clock.running===false&&!clock.error&&previous?.clockRunning===false&&
     current.minute===previous.minute&&current.version===previous.version&&clock.secondsPerMinute===previous.secondsPerMinute)return result;
  const audit=world.activityAuditState(),life=world.lifeState(),water=world.waterState(),ledger=world.cognitionState()?.intentLedger;
  if(audit.minute!==frame.simMinute||audit.version!==frame.worldVersion)throw Error('OBSERVATION_INCONSISTENT_FRAME');
  const elapsed=previous?(current.wall-previous.wall)/1000:null;
  const rate=elapsed>0?(current.minute-previous.minute)/elapsed:null;
  const target=clock.secondsPerMinute>0?1/clock.secondsPerMinute:null;
  const actors=Object.fromEntries(Object.entries(audit.actors).map(([id,a])=>[id,{...a,hunger:life?.hunger?.[id]??null}]));
  write('SAMPLE',{simMinute:current.minute,worldVersion:current.version,clock,rate,actors,
   resources:{fridge:life?.fridge?.stock??null,water:water?.balance??null},
   intents:{pending:ledger?.pending??{},recent:(ledger?.recent??[]).slice(-16),counts:ledger?.counters??null},
   performance:app.performanceDiagnostics?.()??null,memory:process.memoryUsage()});
  if(previous?.clockRunning&&elapsed>0&&clock.running&&!clock.error){
   stalled=current.minute===previous.minute?stalled+1:0;
   slow=target!==null&&rate<target*.6?slow+1:0;
   if(stalled===3)warning('NO_PROGRESS_OBSERVED',{simMinute:current.minute,worldVersion:current.version});
   if(slow===3)warning('SLOW_SIMULATION_OBSERVED',{simMinute:current.minute,rate,target});
  }else{stalled=0;slow=0;}
  for(const [id,a] of Object.entries(actors)){
   // These are sampled signals, not diagnoses. A gap cannot prove uninterrupted rest.
   const prior=rest.get(id);
   if(a.rest==='DAY_RECOVERY'){
    const item=prior&&previous&&current.minute-previous.minute<=10?prior:{minute:current.minute,energy:a.energy,reported:false};
    if(!item.reported&&current.minute-item.minute>=30&&a.energy<=item.energy){
     warning('SAMPLED_REST_WITHOUT_ENERGY_GAIN',{personId:id,fromMinute:item.minute,simMinute:current.minute,startEnergy:item.energy,energy:a.energy,needsUpdatedAt:a.needsUpdatedAt});item.reported=true;
    }
    rest.set(id,item);
   }else rest.delete(id);
   for(const [code,active] of [['LOW_ENERGY',a.energy<=15],['HIGH_HUNGER',a.hunger!==null&&a.hunger>=85]]){
    const key=id+':'+code;
    if(active&&!warnings.has(key)){warning(code,{personId:id,simMinute:current.minute,energy:a.energy,hunger:a.hunger});warnings.add(key);}
    if(!active)warnings.delete(key);
   }
  }
  const pantry=life?.fridge?.stock,waterBalance=water?.balance;
  for(const [code,active] of [['EMPTY_PANTRY',pantry&&Object.keys(pantry).length>0&&Object.values(pantry).every(n=>n===0)],['EMPTY_WATER',waterBalance?.current===0]]){
   if(active&&!warnings.has(code)){warning(code,{simMinute:current.minute});warnings.add(code);}
   if(!active)warnings.delete(code);
  }
  if(clock.error)warning('CLOCK_ERROR',{simMinute:current.minute,worldVersion:current.version,clockError:clock.error});
  previous=current;
  return result;
 }
 function close(reason='operator_stop'){
  if(closed)return;
  try{write('SESSION_END',{reason,simMinute:previous?.minute??null,worldVersion:previous?.version??null});}
  finally{closed=true;if(fd!==null){closeSync(fd);fd=null;}}
 }
 const fingerprint=createHash('sha256').update(readFileSync(join(root,'simulation','runtime-build-fingerprint.json'))).digest('hex');
 write('SESSION_START',{profile,mindMode,node:process.version,platform:process.platform,arch:process.arch,runtimeFingerprint:fingerprint,scope:'sampled_read_only_diagnostics; full canonical journal in world.sqlite'});
 return {directory,write,sample,close};
}
