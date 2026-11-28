/** Project-independent, bounded local inventory. No execution, no network. */
import {readdirSync,lstatSync,readFileSync,realpathSync,writeFileSync,renameSync} from 'node:fs';
import {join,relative,sep,posix} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const denied=new Set(['data','logs','node_modules','dist','build','coverage','memory','test-reports','vendor','secrets','credentials','fixtures','assets']);
const secret=/AIza[\w-]{25,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\bsk_[A-Za-z0-9_]{10,}|(?:api[_-]?key|password|secret|token)\s*[:=]\s*["'][^"'\n]{12,}["']/i;
const words=s=>s.replace(/([a-z0-9])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z][a-z0-9]{2,}/g)??[];
const eligible=p=>/\.(?:mjs|js|cjs|ts|tsx|jsx)$/.test(p)&&!/(?:^|\/)(?:tests?|__tests__|developer-agent)(?:\/|$)|\.(?:test|spec|d)\.[^.]+$|(?:secret|credential|password|\.env|private[-_]?key)/i.test(p);
const metadata=p=>/(?:^|\/)(?:package\.json|README(?:_[A-Z]+)?\.md|AGENTS\.md|blocks\.json|HANDOFF_MANIFEST\.json)$/i.test(p);
function safePath(root,p){try{const path=join(root,p);return realpathSync(path)===path&&lstatSync(path).isFile()?path:null;}catch{return null;}}
export class ProjectIntelligence{
 constructor(root,cache){this.root=realpathSync(root);this.cache=cache;this.files=[];}
 refresh(){
  let old={};try{const x=JSON.parse(readFileSync(this.cache,'utf8'));if(x.schema===2&&x.root===this.root&&Array.isArray(x.files))old=Object.fromEntries(x.files.map(f=>[f.path,f]));}catch{}
  const files=[];let scanned=0,bytes=0,reused=0,limited=false;const visit=dir=>{
   for(const e of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    if(e.name.startsWith('.')||denied.has(e.name)||e.isSymbolicLink())continue;
    if(++scanned>20000){limited=true;return;}
    const path=join(dir,e.name),p=relative(this.root,path).split(sep).join('/');
    if(e.isDirectory()){visit(path);if(limited)return;continue;}
    if(!e.isFile()||(!eligible(p)&&!metadata(p)))continue;
    if(files.length>=4000){limited=true;return;}
    const st=lstatSync(path);if(st.size>512*1024)continue;
    if(bytes+st.size>32*1024*1024){limited=true;return;}
    const content=readFileSync(path,'utf8');bytes+=st.size;if(secret.test(content))continue;
    const digest=hash(content);const prior=old[p];
    // Cache is advisory only; recompute on invalid shape or changed bytes.
    if(prior?.hash===digest&&Array.isArray(prior.terms)&&prior.terms.length<=10000&&prior.terms.every(x=>typeof x==='string')&&Array.isArray(prior.imports)&&Array.isArray(prior.scripts)&&Array.isArray(prior.identifiers)){files.push({...prior,path:p,size:st.size});reused++;continue;}
    const terms=[...new Set(words(content))].slice(0,10000);
    const identifiers=[...new Set(content.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/g)??[])].slice(0,4000);
    const imports=[...content.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)["'](\.[^"'\n]+)["']/g)].map(m=>m[1]).slice(0,100);
    let scripts=[];if(p.endsWith('package.json'))try{scripts=Object.keys(JSON.parse(content).scripts??{}).filter(k=>/^(?:test|check|verify|build)(?:$|:)/.test(k)).slice(0,100);}catch{}
    files.push({path:p,size:st.size,hash:digest,terms,identifiers,imports,scripts,kind:eligible(p)?'source':'contract'});
   }
  };visit(this.root);this.files=files;this.limited=limited;this.byPath=new Map(files.map(f=>[f.path,f]));
  const report={schema:2,root:this.root,files,limited};const tmp=this.cache+'.'+randomUUID()+'.tmp';writeFileSync(tmp,JSON.stringify(report),{mode:0o600,flag:'wx'});renameSync(tmp,this.cache);
  return {files:files.length,sources:files.filter(f=>f.kind==='source').length,reused,limited,contracts:files.filter(f=>f.kind==='contract').map(f=>({path:f.path,scripts:f.scripts})).slice(0,40)};
 }
 dependencies(path){
  const file=this.byPath?.get(path);if(!file)return [];return file.imports.filter(x=>typeof x==='string'&&x.startsWith('.')).map(spec=>{const base=posix.normalize(posix.join(posix.dirname(path),spec));const choices=[base,...['.mjs','.js','.ts','.tsx','/index.mjs','/index.js','/index.ts'].map(ext=>base+ext)];if(base.endsWith('.js'))choices.push(base.slice(0,-3)+'.ts');return {specifier:spec,resolved:choices.find(p=>this.byPath.has(p))??null};});
 }
 // Only indexed, eligible source can be read. Never interpret model strings as filesystem paths.
 readSource(target,{key=null,code=''}={}){
  const f=this.byPath?.get(target);if((key&&target.includes(key))||!f||f.kind!=='source'||!eligible(f.path)||f.size>512*1024)return null;
  const path=safePath(this.root,f.path);if(!path)return null;
  try{
   const full=readFileSync(path,'utf8');if(Buffer.byteLength(full)>512*1024||hash(full)!==f.hash||secret.test(full)||(key&&full.includes(key)))return null;
   const editable=Buffer.byteLength(full)<=32768&&/\.(?:mjs|js)$/.test(f.path);
   if(editable)return {target:f.path,source:full,sourceHash:f.hash,editable:true};
   // Read-only bounded line excerpt. Exact incident codes take precedence over keyword matches.
   const lines=full.split('\n'),query=[...new Set(words(code))];
   let anchor=0,best=-1;for(let i=0;i<lines.length;i++){const line=lines[i],terms=words(line);const score=(code&&line.includes(code)?100:0)+query.reduce((n,w)=>n+(terms.includes(w)?1:0),0);if(score>best){best=score;anchor=i;}}
   const start=Math.max(0,anchor-35),end=Math.min(lines.length,start+100);
   let source='',last=start;for(let i=start;i<end;i++){const next=lines[i]+'\n';if(Buffer.byteLength(source)+Buffer.byteLength(next)>16000)break;source+=next;last=i+1;}
   if(!source)return null;
   return {target:f.path,source,sourceHash:f.hash,editable:false,startLine:start+1,endLine:last};
  }catch{return null;}
 }
 sourceCatalog(candidates,code){
  const seen=new Set(candidates.map(x=>x.target));const paths=new Set();
  const add=p=>{const f=this.byPath?.get(p);if(f?.kind==='source'&&f.size<=512*1024&&!seen.has(p)&&paths.size<120)paths.add(p);};
  for(const c of candidates)for(const dep of this.dependencies(c.target))if(dep.resolved)add(dep.resolved);
  for(const f of this.files)if(f.kind==='source'&&this.dependencies(f.path).some(d=>seen.has(d.resolved)))add(f.path);
  const query=words(code);const ranked=this.files.filter(f=>f.kind==='source').map(f=>({p:f.path,score:query.reduce((n,w)=>n+(f.terms.includes(w)?2:0)+(words(f.path).includes(w)?5:0),0)})).sort((a,b)=>b.score-a.score||a.p.localeCompare(b.p));
  for(const {p} of ranked)add(p);
  return [...paths];
 }
 shortlist(code,{key=null}={}){
  const query=words(code);const ranked=this.files.filter(f=>f.kind==='source').map(f=>{
   const pathWords=words(f.path),terms=new Set(f.terms);const score=query.reduce((n,w)=>n+(pathWords.includes(w)?5:0)+(terms.has(w)?2:0),0)+(f.identifiers.includes(code)?100:0);return {f,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.f.path.localeCompare(b.f.path));
  // Exact incident identifiers outrank lexical similarities. Limit source disclosure.
  const results=[];for(const {f,score} of ranked.slice(0,40)){
   const candidate=this.readSource(f.path,{key,code});if(candidate)results.push({...candidate,score});
  }
  const selected=[];let bytes=0;for(const x of results.sort((a,b)=>b.score-a.score||a.target.localeCompare(b.target))){if(selected.length>=3)break;const size=Buffer.byteLength(x.source);if(bytes+size>56000)continue;selected.push(x);bytes+=size;}
  return selected;
 }
}
