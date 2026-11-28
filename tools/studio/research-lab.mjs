/** Explicitly authorized, offline experiments on disposable copies. No model calls. */
import {lstatSync,realpathSync,mkdirSync,mkdtempSync,readFileSync,copyFileSync,chmodSync,rmSync,readdirSync,writeFileSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {acquireOperation} from '../alpha-operation.mjs';
import {researchInventory} from './research-store.mjs';
import {experimentCatalog,recommendExperiment} from './experiment-catalog.mjs';
import {experimentProvenance,scientificMemory} from './scientific-memory.mjs';
export function labMemory(root,reports=labInventory(root)){let current=null;if(reports.length)try{current=experimentProvenance();}catch{}return scientificMemory(reports,researchInventory(root).items,current);}
export function labCatalog(root){return {experiments:experimentCatalog.map(({keywords,...x})=>x),recommendations:researchInventory(root).items.map(x=>({id:x.id,revision:x.revision,kind:recommendExperiment(x.fields)})).filter(x=>x.kind!==null)};}
const exec=promisify(execFile), names=['world.sqlite','alpha-home-profile.json','.alw-world-checkpoint.key'];
const maxDb=64*1024*1024, maxReports=100, maxReport=256*1024;
const entry=p=>lstatSync(p,{throwIfNoEntry:false});
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
function dir(p,create=false,privateMode=false){if(create)try{mkdirSync(p,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}const s=entry(p);if(!s?.isDirectory()||s.uid!==process.getuid()||realpathSync(p)!==resolve(p)||(privateMode&&(s.mode&0o077)!==0))throw Error('LAB_UNSAFE');return p;}
function file(p,max,privateMode=false){const s=entry(p);if(!s?.isFile()||s.nlink!==1||s.uid!==process.getuid()||s.size>max||(privateMode&&(s.mode&0o077)!==0))throw Error('LAB_UNSAFE');return p;}
function source(root){const data=join(root,'simulation','data'),active=join(data,'alpha-home-v1');if(!entry(active))throw Error('LAB_NO_WORLD');for(const p of [join(root,'simulation'),data,active])dir(p);for(const suffix of ['-wal','-shm','-journal']){const p=join(active,'world.sqlite'+suffix),s=entry(p);if(s){file(p,maxDb);if(suffix==='-journal'||suffix==='-wal'&&s.size!==0)throw Error('LAB_RECOVERY_REQUIRED');}}return active;}
function fingerprint(active){return Object.fromEntries(names.map((name,i)=>[name,hash(file(join(active,name),i===0?maxDb:65536))]));}
function store(root,create=false){const base=join(root,'.ai-living-world');if(!create&&!entry(base))return null;dir(base,create,true);const p=join(base,'STUDIO_LAB');if(!create&&!entry(p))return null;return dir(p,create,true);}
const reportName=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.json$/;
export function labInventory(root){const p=store(root);if(!p)return [];const files=readdirSync(p).filter(n=>reportName.test(n));if(files.length>maxReports)throw Error('LAB_LIMIT');return files.map(n=>{const r=JSON.parse(readFileSync(file(join(p,n),maxReport,true),'utf8'));if(r.schema!==1||r.id+'.json'!==n||!experimentCatalog.some(x=>x.id===r.kind)||!['completed','failed'].includes(r.status))throw Error('LAB_UNSAFE');return r;}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
function publish(dest,report){const tmp=join(dest,'.'+report.id+'.tmp'),body=JSON.stringify(report);if(Buffer.byteLength(body)>maxReport)throw Error('LAB_LIMIT');try{writeFileSync(tmp,body,{flag:'wx',mode:0o600,flush:true});renameSync(tmp,join(dest,report.id+'.json'));}finally{rmSync(tmp,{force:true});}}
function validate(request){if(!request||Object.keys(request).length!==4||!['kind','minutes','id','revision'].every(k=>Object.hasOwn(request,k))||!experimentCatalog.some(x=>x.id===request.kind&&x.minutes.includes(request.minutes))||!(request.id===null&&request.revision===0||typeof request.id==='string'&&Number.isSafeInteger(request.revision)&&request.revision>0))throw Error('INVALID_LAB_REQUEST');}
export async function runLab(root,request){
 validate(request);root=realpathSync(root);const release=acquireOperation(root);let tmp,dest,report,active,before;
 try{
  const item=request.id===null?null:researchInventory(root).items.find(x=>x.id===request.id&&x.revision===request.revision);if(request.id!==null&&!item)throw Error('RESEARCH_CONFLICT');
  active=source(root);before=fingerprint(active);dest=store(root,true);if(labInventory(root).length>=maxReports)throw Error('LAB_LIMIT');
  report={schema:1,id:randomUUID(),createdAt:new Date().toISOString(),kind:request.kind,minutes:request.minutes,research:item?{id:item.id,revision:item.revision,title:item.fields.title}:null,sourceHash:before['world.sqlite'],status:'failed',error:'LAB_EXECUTION_FAILED',sourceUnchanged:false,provenance:experimentProvenance()};
  tmp=mkdtempSync(join(realpathSync(tmpdir()),'alw-research-lab-'));for(const label of ['A','B']){const p=join(tmp,label);mkdirSync(p,{mode:0o700});for(const name of names){copyFileSync(join(active,name),join(p,name),1);chmodSync(join(p,name),0o600);}if(JSON.stringify(fingerprint(p))!==JSON.stringify(before))throw Error('LAB_COPY_MISMATCH');}
  // Fixed trusted worker, no inherited provider credentials, no HTTP listener.
  const {stdout}=await exec(process.execPath,[resolve(import.meta.dirname,'../../simulation/scripts/research-lab-worker.mjs'),tmp,request.kind,String(request.minutes)],{cwd:tmp,env:{PATH:'/usr/bin:/bin',HOME:tmp,LANG:'C.UTF-8'},timeout:120000,killSignal:'SIGKILL',maxBuffer:512*1024});
  if(experimentProvenance().hash!==report.provenance.hash)throw Error('LAB_RUNTIME_CHANGED');
  const {a,b}=JSON.parse(stdout);if(!a||!b||a.samples.length!==request.minutes+1||b.samples.length!==a.samples.length||a.samples[0].stateHash!==b.samples[0].stateHash)throw Error('LAB_INVALID_RESULT');
  const intervention=b.intervention??null;
  if(request.kind==='delivery-delay'&&(!intervention||!['applied','not-applicable','diverged-before-intervention'].includes(intervention.status)))throw Error('LAB_INVALID_RESULT');
  const firstDifference=a.samples.findIndex((s,i)=>s.stateHash!==b.samples[i].stateHash);report={...report,status:'completed',error:null,a,b,comparison:{intervention,experimentApplied:request.kind==='delivery-delay'?intervention.status==='applied':true,firstDifferentMinute:firstDifference<0?null:a.samples[firstDifference].minute,sampledStatesMatch:firstDifference<0,interpretation:request.kind==='delivery-delay'&&intervention.status!=='applied'?'Keine passende Intervention durchgeführt; kein Nachweis zur Wirkung einer Lieferverzögerung.':'Ein einzelner Vergleich von Stichproben ist kein Kausalitätsbeweis. Der Zustands-Hash enthält auch die Journalversion; Unterschiede sind Untersuchungsanlässe, keine Fehlerdiagnosen.'}};
 }catch(e){if(!report)throw e;if(/^LAB_[A-Z_]+$/.test(e.message))report.error=e.message;}
 finally{
  try{if(report){try{report.sourceUnchanged=JSON.stringify(fingerprint(source(root)))===JSON.stringify(before);}catch{}if(!report.sourceUnchanged){report.status='failed';report.error='LAB_SOURCE_CHANGED';}publish(dest,report);}}
  finally{try{if(tmp)rmSync(tmp,{recursive:true,force:true});}finally{release();}}
 }
 return report;
}
