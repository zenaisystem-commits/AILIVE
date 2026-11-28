/** Local, evidence-bound investigation history. Hypotheses are never executable or trusted instructions. */
import {openSync,closeSync,fstatSync,readFileSync,writeFileSync,renameSync,constants,unlinkSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {sanitize} from './config.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hashPattern=/^[a-f0-9]{64}$/;
const eventPattern=/^[A-Z][A-Z0-9_]{0,79}$/;
const maxRecords=100,maxBytes=1024*1024;
const clean=(s,key)=>{let out=sanitize(s).slice(0,2000);if(key)out=out.split(key).join('[REDACTED]');return out.slice(0,2000);};
const validPaths=p=>Array.isArray(p)&&p.length<=4&&p.every(x=>typeof x==='string'&&x.length<=300&&!x.startsWith('/')&&!x.split('/').includes('..'));
const validRecord=r=>r&&eventPattern.test(r.code)&&hashPattern.test(r.scopeHash)&&typeof r.target==='string'&&r.target.length<=300&&['ANALYSIS_ONLY','REVIEW_REQUIRED','SYNTAX_REJECTED'].includes(r.status)&&typeof r.diagnosis==='string'&&r.diagnosis.length<=2000&&typeof r.testPlan==='string'&&r.testPlan.length<=2000&&typeof r.complete==='boolean'&&(r.extraPaths===undefined||validPaths(r.extraPaths))&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at));
export class ProjectMemory {
 constructor(file){this.file=file;this.records=[];this.available=true;this.load();}
 load(){let fd;try{fd=openSync(this.file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const st=fstatSync(fd);if(!st.isFile()||st.size>maxBytes)throw Error('MEMORY_INVALID');const data=JSON.parse(readFileSync(fd,'utf8'));if(data.schema!==1||!Array.isArray(data.records)||data.records.length>maxRecords||!data.records.every(validRecord))throw Error('MEMORY_INVALID');this.records=data.records;this.available=true;}catch(e){this.records=[];this.available=e.code==='ENOENT';}finally{if(fd!==undefined)closeSync(fd);}}
 pathsFor(code){return this.available?(this.records.find(x=>x.code===code)?.extraPaths??[]):[];}
 lookup(code,scope){const r=this.records.find(x=>x.code===code);if(!this.available)return {state:'UNAVAILABLE'};if(!r)return {state:'NEW'};return {state:r.complete&&scope.complete&&r.scopeHash===scope.hash?'CURRENT':'STALE',previous:r};}
 remember(code,scope,result,key){if(!this.available)return false;const r={code,scopeHash:scope.hash,complete:scope.complete,extraPaths:result.extraPaths??[],target:result.target,status:result.status,diagnosis:clean(result.diagnosis,key),testPlan:clean(result.testPlan,key),at:new Date().toISOString()};if(!validRecord(r))return false;
  const next=[r,...this.records.filter(x=>x.code!==code)].slice(0,maxRecords);let tmp;try{const body=JSON.stringify({schema:1,records:next});if(Buffer.byteLength(body)>maxBytes)return false;tmp=this.file+'.'+randomUUID()+'.tmp';writeFileSync(tmp,body,{flag:'wx',mode:0o600});renameSync(tmp,this.file);this.records=next;return true;}catch{return false;}finally{if(tmp)try{unlinkSync(tmp);}catch{}}}
 summary(){return {available:this.available,records:this.records.length};}
}
// Include the full selected candidate set, its reachable indexed imports, and project contracts.
// Unknown imports/limited traversal mean an incomplete scope; don't claim a reusable finding.
export function investigationScope(index,candidates){const paths=new Map(index.files.map(f=>[f.path,f]));const pending=candidates.map(c=>c.target);const seen=new Set();let complete=!index.limited;const roots=candidates.map(c=>[c.target,c.sourceHash]);while(pending.length){const path=pending.pop();if(seen.has(path))continue;if(seen.size>=128){complete=false;break;}const file=paths.get(path);if(!file){complete=false;continue;}seen.add(path);if(file.imports.length>=100)complete=false;for(const dep of index.dependencies(path)){if(dep.resolved)pending.push(dep.resolved);else complete=false;}}
 const inputs=[...seen].sort().map(p=>[p,paths.get(p).hash]);const contracts=index.files.filter(f=>f.kind==='contract').map(f=>[f.path,f.hash]).sort((a,b)=>a[0].localeCompare(b[0]));return {hash:digest({roots,inputs,contracts,complete}),complete,files:inputs.length,contracts:contracts.length};}

// Restore the additional roots used in a previous investigation; missing files invalidate the scope.
export function scopeWithExtra(index,candidates,extraPaths){const roots=[...candidates];const known=new Set(roots.map(c=>c.target));for(const path of extraPaths){if(known.has(path))continue;known.add(path);const f=index.byPath.get(path);roots.push({target:path,sourceHash:f?.hash??'MISSING'});}return investigationScope(index,roots);}
