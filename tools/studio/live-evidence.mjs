/** Local sampled evidence, never canonical journal replay. One bounded async read per refresh. */
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,dirname,basename,resolve} from 'node:path';
const CHUNK=256*1024, MAX_RUNS=4, MAX_WINDOW=48;
const id=v=>typeof v==='string'&&/^run-[A-Za-z0-9]{1,40}$/.test(v);
const label=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v)?v:null;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const total=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return null;const n=Object.values(v);if(!n.length||n.length>128||n.some(x=>number(x)===null))return null;return number(n.reduce((a,b)=>a+b,0));};
async function safeDir(root,...parts){let p=root;for(const part of parts){p=join(p,part);if(!(await lstat(p)).isDirectory())throw Error('UNSAFE_DIRECTORY');}return p;}
async function file(path){const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const s=await f.stat();if(!s.isFile()||s.nlink!==1)throw Error('UNSAFE_FILE');return {f,s};}catch(e){await f.close();throw e;}}
async function status(root,run){const dir=await safeDir(root,'logs','alpha-watchdog',run);const {f,s}=await file(join(dir,'status.json'));try{if(s.size>CHUNK)throw Error('STATUS_LIMIT');const b=Buffer.alloc(s.size);const {bytesRead}=await f.read(b,0,b.length,0);if(bytesRead!==b.length)throw Error('STATUS_CHANGED');return JSON.parse(b.toString('utf8'));}finally{await f.close();}}
const fresh=directory=>({directory,part:1,offset:0,identity:null,lastSequence:0,records:0,samples:0,invalid:0,gaps:0,started:false,ended:false,latest:null,window:[],warnings:[],fault:null});
function keep(a,v){a.push(v);if(a.length>MAX_WINDOW)a.shift();}
function project(s,r){
 if(!r||r.format!==1||count(r.sequence)===null||r.sequence<1||!['SESSION_START','SESSION_END','SAMPLE','WARNING','MIND'].includes(r.kind)){s.invalid++;return;}
 if(r.sequence<=s.lastSequence){s.invalid++;return;}
 if(r.sequence!==s.lastSequence+1)s.gaps++;
 s.lastSequence=r.sequence;s.records++;
 const ref={sequence:r.sequence,part:s.part,minute:count(r.simMinute),version:count(r.worldVersion)};
 if(s.ended){s.invalid++;return;}
 if(r.kind==='SESSION_START'){if(s.started||r.sequence!==1)s.invalid++;s.started=true;return;}
 if(!s.started){s.invalid++;return;}
 if(r.kind==='SESSION_END'){s.ended=true;if(!s.latest||ref.minute!==s.latest.minute||ref.version!==s.latest.version)s.invalid++;return;}
 if(r.kind==='WARNING'){const code=label(r.code);if(!code){s.invalid++;return;}keep(s.warnings,{...ref,code,personId:label(r.personId)});return;}
 if(r.kind==='MIND')return; // intentionally omit provider content
 if(ref.minute===null||ref.version===null||s.latest&&(ref.minute<s.latest.minute||ref.version<s.latest.version)){s.invalid++;return;}
 const actors=Object.entries(r.actors??{}).slice(0,32).filter(([k,a])=>label(k)&&a&&typeof a==='object').map(([personId,a])=>({personId,energy:number(a.energy),hunger:number(a.hunger),rest:label(a.rest)}));
 const failures=[];const seen=new Set();for(const e of (Array.isArray(r.intents?.recent)?r.intents.recent:[]).slice(-16)){
  if(!e||!['FAILED','EXPIRED','CANCELLED','INVALIDATED'].includes(e.stage))continue;const trace=label(e.traceId);if(!trace||seen.has(trace))continue;seen.add(trace);failures.push({trace,personId:label(e.personId),stage:e.stage,reason:label(e.reason)});
 }
 const sample={...ref,actors,pantry:total(r.resources?.fridge),water:number(r.resources?.water?.current),failures};s.latest=sample;s.samples++;keep(s.window,sample);
}
function snapshot(run,s,phase,reading){
 const signals=[];const samples=s.window;const byActor=new Map();
 for(const x of samples)for(const a of x.actors){let v=byActor.get(a.personId);if(!v){if(byActor.size>=32)continue;v={personId:a.personId,highHunger:0,lowEnergy:0,hungerKnown:0,energyKnown:0};byActor.set(a.personId,v);}if(a.hunger!==null){v.hungerKnown++;if(a.hunger>=85)v.highHunger++;}if(a.energy!==null){v.energyKnown++;if(a.energy<=15)v.lowEnergy++;}}
 for(const a of byActor.values())for(const [key,known,code] of [['highHunger','hungerKnown','HIGH_HUNGER'],['lowEnergy','energyKnown','LOW_ENERGY']])if(a[key]>=2){const refs=samples.filter(x=>x.actors.some(v=>v.personId===a.personId&&(key==='highHunger'?v.hunger!==null&&v.hunger>=85:v.energy!==null&&v.energy<=15))).map(({part,sequence,minute,version})=>({part,sequence,minute,version}));signals.push({code,personId:a.personId,observations:a[key],known:a[known],first:refs[0],last:refs.at(-1)});}
 for(const [key,code] of [['pantry','EMPTY_PANTRY'],['water','EMPTY_WATER']]){const hits=samples.filter(x=>x[key]===0);if(hits.length>=2){const ref=({part,sequence,minute,version})=>({part,sequence,minute,version});signals.push({code,personId:null,observations:hits.length,known:samples.filter(x=>x[key]!==null).length,first:ref(hits[0]),last:ref(hits.at(-1))});}}
 const traces=new Map();for(const x of samples)for(const f of x.failures){const key=f.trace;if(!traces.has(key))traces.set(key,{...f,first:{part:x.part,sequence:x.sequence,minute:x.minute,version:x.version}});}
 return {runId:run,phase,state:s.fault||s.invalid||s.gaps||phase==='ended'&&!s.ended&&reading==='WAITING'?'PARTIAL':reading,issue:s.fault,records:s.records,samples:s.samples,invalid:s.invalid,sequenceGaps:s.gaps,sessionEndSeen:s.ended,windowSamples:samples.length,windowLimit:MAX_WINDOW,latest:s.latest,signals,warnings:s.warnings.slice(-20),failures:[...traces.values()].slice(-24)};
}
export function createLiveEvidence(root){
 root=resolve(root);const cache=new Map();let flight=null;
 async function advance(run){
  const st=await status(root,run);const phase=['startup','running','shutdown','stopping','ended'].includes(st?.phase)?st.phase:'unknown';const base=join(root,'logs','alpha-observation');const reported=st?.observationDirectory;
  if(!reported)return {runId:run,phase,state:'NO_SOURCE'};
  if(typeof reported!=='string'||dirname(reported)!==base||!id(basename(reported)))throw Error('UNSAFE_SOURCE');
  const directory=await safeDir(root,'logs','alpha-observation',basename(reported));let s=cache.get(run);
  if(s&&s.directory!==directory)throw Error('SOURCE_CHANGED');
  if(!s){s=fresh(directory);if(cache.size>=MAX_RUNS)cache.delete(cache.keys().next().value);}cache.delete(run);cache.set(run,s);
  let reading='WAITING';
  if(!s.fault){
   try{
    const name=p=>join(directory,`part-${String(p).padStart(6,'0')}.jsonl`);
    const {f,s:stat}=await file(name(s.part));let partial=false,atEnd=false;
    try{
     const identity=`${stat.dev}:${stat.ino}`;if(s.identity!==null&&s.identity!==identity||stat.size<s.offset)throw Error('SOURCE_REPLACED_OR_TRUNCATED');s.identity=identity;
     const b=Buffer.alloc(CHUNK);const {bytesRead}=await f.read(b,0,b.length,s.offset);const bytes=b.subarray(0,bytesRead);const end=bytes.lastIndexOf(10);partial=bytesRead>0&&end!==bytesRead-1;
     if(end<0&&bytesRead===CHUNK)throw Error('RECORD_TOO_LARGE');
     if(end>=0){for(const line of bytes.subarray(0,end).toString('utf8').split('\n')){try{project(s,JSON.parse(line));}catch{s.invalid++;}}s.offset+=end+1;reading='READING';}
     atEnd=s.offset>=stat.size||partial&&bytesRead<CHUNK;
    }finally{await f.close();}
    if(atEnd){let next=false;try{await lstat(name(s.part+1));next=true;}catch(e){if(e.code!=='ENOENT')throw e;}
     if(next){const finalStat=await lstat(name(s.part));if(`${finalStat.dev}:${finalStat.ino}`!==s.identity||finalStat.size<s.offset)throw Error('SOURCE_REPLACED_OR_TRUNCATED');if(finalStat.size===s.offset||partial&&finalStat.size===stat.size&&stat.size-s.offset<CHUNK){if(partial)s.invalid++;s.part++;s.offset=0;s.identity=null;reading='READING';}}
     else if(partial&&phase==='ended'){s.fault='INCOMPLETE_TAIL';}
     else if(!partial&&reading==='WAITING'&&s.ended)reading='END_SEEN';
    }
   }catch(e){if(e.code==='ENOENT'){if(phase==='ended')s.fault='PART_MISSING';}else s.fault=['SOURCE_REPLACED_OR_TRUNCATED','RECORD_TOO_LARGE','UNSAFE_FILE'].includes(e.message)?e.message:'SOURCE_UNAVAILABLE';}
  }
  return snapshot(run,s,phase,reading);
 }
 return {read(run){if(!id(run))return Promise.resolve({state:'UNAVAILABLE'});if(flight)return flight.run===run?flight.promise:Promise.resolve({runId:run,state:'BUSY'});const promise=advance(run).catch(()=>({runId:run,state:'UNAVAILABLE'})).finally(()=>{flight=null;});flight={run,promise};return promise;}};
}
