/** Bounded local projections. Never return raw logs, prompts, patches, or credentials. */
import {lstatSync,readdirSync,openSync,fstatSync,readSync,closeSync,constants} from 'node:fs';
import {join} from 'node:path';
import {simulationFindings} from './simulation-research.mjs';
import {releaseStatus} from '../alpha-release-manager.mjs';
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const code=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v)?v:null;
const stamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(v)&&Number.isFinite(Date.parse(v))?v:null;
const runName=v=>/^run-[A-Za-z0-9]{1,40}$/.test(v);
const eventName=v=>/^[A-Z][A-Z0-9_]{0,79}$/.test(v);
const target=v=>['launcher.mjs','tools/alpha-watchdog.mjs','tools/alpha-observation.mjs'].includes(v)?v:null;
function safeDir(root,...parts){let p=root;for(const part of parts){p=join(p,part);try{if(!lstatSync(p).isDirectory())return null;}catch{return null;}}return p;}
function readJson(file,max=256*1024){let fd;try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const s=fstatSync(fd);if(!s.isFile()||s.nlink!==1||s.size>max)return null;const b=Buffer.alloc(s.size);let n=0;while(n<b.length){const k=readSync(fd,b,n,b.length-n,n);if(!k)return null;n+=k;}return JSON.parse(b.toString('utf8'));}catch{return null;}finally{if(fd!==undefined)closeSync(fd);}}
function list(p,filter,limit){if(!p)return [];try{return readdirSync(p,{withFileTypes:true}).filter(filter).flatMap(e=>{try{return [{name:e.name,time:lstatSync(join(p,e.name)).mtimeMs}];}catch{return [];}}).sort((a,b)=>b.time-a.time||a.name.localeCompare(b.name)).slice(0,limit);}catch{return [];}}
function runInfo(base,name){const dir=safeDir(base,name);if(!dir)return null;const s=readJson(join(dir,'status.json'));const f=readJson(join(dir,'abschluss.json'),4*1024*1024);if(!s&&!f)return null;
 const o=f?.observation,final=f?.supervisor?.finalState;const end=count(o?.endMinute),start=count(o?.startMinute);
 const verified=s?.phase==='ended'&&s.clean===true&&f?.supervisor?.clean===true&&o?.status==='CLOSED'&&final?.clean===true&&count(final.version)!==null&&final.version===final.checkpointVersion&&final.version===o.endVersion&&s.finalState?.clean===true&&s.finalState.version===final.version&&s.finalState.checkpointVersion===final.version&&s.finalState.minute===final.minute&&final.minute===end&&start!==null&&end!==null&&end>=start;
 const minute=verified?end:count(s?.minute),version=verified?final.version:count(s?.version);
 const phase=s?.phase==='ended'?'ended':(['startup','running','shutdown','stopping'].includes(s?.phase)?s.phase:'unknown');
 const daily=(Array.isArray(o?.dailySamples)?o.dailySamples:[]).slice(-30).filter(d=>count(d?.day)!==null).map(d=>({day:count(d.day),samples:count(d.samples),pantry:numeric(d.pantry?.minTotal),water:numeric(d.water?.minCurrent)}));
 const agentDir=safeDir(dir,'developer');const agent=agentDir?readJson(join(agentDir,'agent-status.json')):null;
 const events=list(agentDir,e=>e.isFile()&&eventName(e.name.replace(/\.json$/,''))&&e.name.endsWith('.json'),40).map(({name:file})=>{const event=file.slice(0,-5),i=readJson(join(agentDir,file));if(i?.event?.code!==event)return null;const p=readJson(join(agentDir,event+'.release.json'));return {event,minute:count(i.event.minute),status:code(i.status),verification:code(i.verificationStatus),incidentCheck:code(i.incidentCheck),target:target(i.target),proposal:p?.schema===1&&p.status==='REVIEW_ONLY'&&p.releaseApproved===false&&p.worldModified===false&&target(p.target)!==null,proposalTarget:target(p?.target)};}).filter(Boolean);
 return {id:name,phase,updatedAt:stamp(s?.updatedAt),status:verified?'VERIFIED':phase==='ended'?'UNVERIFIED': 'NOT_FINAL',reason:code(s?.reason??f?.supervisor?.reason),minute,version,reportPresent:!!f,observationStatus:code(o?.status),startMinute:start,endMinute:end,durationMinutes:start!==null&&end!==null&&end>=start?end-start:null,samples:count(o?.samples),peakRssBytes:count(o?.peakSampledRssBytes),pantryMin:numeric(o?.resources?.pantry?.minTotal),waterMin:numeric(o?.resources?.water?.minCurrent),truncated:o?.aggregationLimits?.truncated===true,daily,warnings:(Array.isArray(s?.warnings)?s.warnings:[]).slice(-40).filter(w=>code(w?.code)).map(w=>({code:code(w.code),minute:count(w.minute)})),agent:{enabled:s?.developerEnabled===true,status:code(agent?.status),provider:['local','radium'].includes(agent?.provider)?agent.provider:null,events}};
}
export function runInventory(root){const base=safeDir(root,'logs','alpha-watchdog');const runs=list(base,e=>e.isDirectory()&&runName(e.name),20).map(({name})=>runInfo(base,name)).filter(Boolean).map(run=>({...run,findings:simulationFindings(run)}));let release={state:'UNKNOWN',target:null};try{const r=releaseStatus(root);release={state:code(r.state),target:target(r.target)};}catch{}return {runs,release};}

/** Cheap status-only projection for the current Studio-supervised run. */
export function currentRunHealth(root,name){if(typeof name!=='string'||!runName(name))return null;const dir=safeDir(root,'logs','alpha-watchdog',name);if(!dir)return null;const s=readJson(join(dir,'status.json'));if(!s)return null;return {phase:['startup','running','shutdown','stopping','ended'].includes(s.phase)?s.phase:'unknown',reason:code(s.reason),clean:s.phase==='ended'?s.clean===true:null,worldRssBytes:count(s.worldRssBytes),peakRssBytes:count(s.peakRssBytes),freeBytes:count(s.freeBytes)};}
