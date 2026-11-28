#!/usr/bin/env node
/** Zero-dependency static layer guard, generated from architecture/blocks.json.
 * Runtime permissions are additionally enforced by WorldStore capabilities.
 * Source import rules are not an OS sandbox, and do not examine computed imports.
 */
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {join,resolve,relative,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const SOURCE_EXTS=new Set(['.mjs','.js','.ts','.jsx','.cjs']);
const JS_DEP=/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*|\brequire\s*\(\s*)['"]([^'"\r\n]+)['"]/g;
const isTest=p=>/(?:^|\/)(?:[^/]+\.test\.[cm]?[jt]sx?|tests\/|__tests__\/)/.test(p);
const norm=p=>p.replaceAll('\\','/');
const inBlock=(f,r)=>f===r||f.startsWith(r+'/');
const isInside=(p,root)=>p===root||p.startsWith(root+'/');

// Architektur-Kernvertrag: nur die sicherheitskritischen Grenzen sind hier
// absichtlich fixiert. Sonstige interne Module duerfen einfach bleiben.
// Eine Erweiterung dieser Rechte erfordert eine bewusste Code-Aenderung mit
// Negativtest und Review, nicht nur ein stilles Editieren von blocks.json.
const CRITICAL_IMPORT_CEILINGS={
  domain:['domain'],
  'read-models':['read-models','domain'],
  mind:['mind'],
  renderer:['renderer'],
  dashboard:['dashboard','renderer']
};
const PRIVATE_ENTRY_CEILINGS={
  'tools/operation-lock.mjs':['tools/alpha-operation.mjs','tools/alpha-watchdog.mjs','tools/alpha-hosted.mjs','launcher.mjs','simulation/scripts/alpha-save-admin.mjs'],
  'tools/studio/journal-research.mjs':['tools/studio/menu-server.mjs','tools/studio/research-jobs.mjs'],
  'simulation/adapters/sqlite.mjs':['simulation/adapters/living-core.mjs'],
  'simulation/adapters/world-metadata.mjs':[
    'simulation/sandbox-web/house-seed-compat.mjs',
    'simulation/sandbox-web/world-identity.mjs'
  ],
  'simulation/sandbox-web/world-writer.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/scoped-world-port.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/decision-world-ports.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/http-authority.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/host-action-boundaries.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/operational-world-ports.mjs':['simulation/sandbox-web/server.mjs'],
  'simulation/sandbox-web/capability-scope.mjs':[
    'simulation/sandbox-web/scoped-world-port.mjs',
    'simulation/sandbox-web/decision-world-ports.mjs'
  ]
};
const SQLITE_CEILING=[
  'tools/studio/journal-research.mjs',
  'simulation/adapters/sqlite.mjs',
  'simulation/adapters/world-metadata.mjs',
  'simulation/sandbox-web/world-writer.mjs',
  'mind/llm-sqlite-cache.mjs',
  'mind/alpha-gemini-budget.mjs',
  'simulation/scripts/check-p07-transition.mjs',
  'simulation/scripts/verify-governance-freerun.mjs',
  // Offline diagnostic only: read-only input, SQLite backup into a temporary test DB.
  'simulation/scripts/verify-water-recovery.mjs'
];

export function checkCriticalArchitectureCeilings(config){
  const errors=[];
  for(const [id,ceiling] of Object.entries(CRITICAL_IMPORT_CEILINGS)){
    const block=config.blocks.find(item=>item.id===id);
    if(!block){errors.push(`CRITICAL_BLOCK_MISSING: ${id}`);continue;}
    for(const target of block.mayImport){
      if(!ceiling.includes(target))errors.push(`CRITICAL_IMPORT_WIDENED: ${id} -> ${target}`);
    }
  }
  if(!config.privateModules||typeof config.privateModules!=='object'){
    errors.push('PRIVATE_MODULE_POLICY_MISSING');
  }else for(const [module,ceiling] of Object.entries(PRIVATE_ENTRY_CEILINGS)){
    const actual=config.privateModules[module];
    if(!Array.isArray(actual)){
      errors.push(`PRIVATE_MODULE_BOUNDARY_REMOVED: ${module}`);
      continue;
    }
    for(const importer of actual){
      if(!ceiling.includes(importer))errors.push(`PRIVATE_MODULE_WIDENED: ${module} <- ${importer}`);
    }
  }
  if(!Array.isArray(config.sqliteAccess))errors.push('SQLITE_ACCESS_POLICY_MISSING');
  else for(const importer of config.sqliteAccess){
    if(!SQLITE_CEILING.includes(importer))errors.push(`SQLITE_ACCESS_WIDENED: ${importer}`);
  }
  return errors;
}

export function checkArchitecture(root,config){
  const errors=[],edges=new Map();
  if(config.schemaVersion!==1||!Array.isArray(config.blocks))throw Error('ARCH_CONFIG_INVALID: schemaVersion/blocks');
  const blocks=[...config.blocks].sort((a,b)=>b.root.length-a.root.length);
  errors.push(...checkCriticalArchitectureCeilings(config));
  const owners=new Set(blocks.map(b=>b.id));
  if(owners.size!==blocks.length)throw Error('ARCH_CONFIG_INVALID: duplicate block id');
  for(const b of blocks){
    if(!/^[a-z][a-z0-9-]*$/.test(b.id)||!b.root||!Array.isArray(b.mayImport)||b.mayImport.some(id=>!owners.has(id)))
      throw Error(`ARCH_CONFIG_INVALID: block ${b.id}`);
  }
  const owner=p=>blocks.find(b=>inBlock(p,b.root));
  const walk=(directory)=>readdirSync(directory,{withFileTypes:true}).flatMap(item=>{
    const p=join(directory,item.name);
    if(item.isSymbolicLink()){errors.push(`SYMLINK: ${norm(relative(root,p))}`);return [];}
    if(item.isDirectory())return walk(p);
    const rel=norm(relative(root,p));
    return item.isFile()&&SOURCE_EXTS.has(extname(p))&&!isTest(rel)?[p]:[];
  });
  const checked=new Set();
  for(const b of blocks){
    const abs=resolve(root,b.root);
    if(!existsSync(abs)){errors.push(`MISSING_BLOCK: ${b.id} (${b.root})`);continue;}
    for(const file of (SOURCE_EXTS.has(extname(abs))?[abs]:walk(abs))){
      if(checked.has(file))continue;
      checked.add(file);
      const from=norm(relative(root,file)),source=readFileSync(file,'utf8');
      const imports=[...source.matchAll(JS_DEP)].map(m=>m[1]);
      for(const target of imports){
        if(target==='node:sqlite'&&!config.sqliteAccess.includes(from))
          errors.push(`SQLITE_ACCESS_DENIED: ${from}`);
        if(!target.startsWith('.'))continue;
        const browserAlias=config.browserImportAliases?.find(alias=>alias.from===from&&target.startsWith(alias.prefix));
        const absTo=browserAlias?resolve(root,browserAlias.targetRoot,target.slice(browserAlias.prefix.length)):resolve(dirname(file),target);
        const to=norm(relative(root,absTo));
        if(!isInside(absTo,root)) {errors.push(`OUTSIDE_PROJECT_IMPORT: ${from} -> ${target}`);continue;}
        // TypeScript compiles .ts imports to .js; the source .ts is authoritative.
        const resolved=existsSync(absTo)?to:target.endsWith('.js')&&existsSync(absTo.slice(0,-3)+'.ts')?to.slice(0,-3)+'.ts':null;
        if(!resolved) {errors.push(`UNRESOLVED_IMPORT: ${from} -> ${target}`);continue;}
        if(isTest(resolved)){errors.push(`PRODUCTION_IMPORTS_TEST: ${from} -> ${resolved}`);continue;}
        // Build artifacts inherit ownership only from an actual compiler input.
        let logical=resolved;
        if(resolved.startsWith('simulation/dist/')){
          const outputExtension=/\.(?:js|d\.ts)$/;
          logical=resolved.replace('simulation/dist/','simulation/src/').replace(outputExtension,'.ts');
          if(!outputExtension.test(resolved)||!statSync(join(root,logical),{throwIfNoEntry:false})?.isFile()){
            errors.push(`GENERATED_SOURCE_MISSING: ${from} -> ${resolved}`);continue;
          }
          if(isTest(logical)){errors.push(`PRODUCTION_IMPORTS_TEST: ${from} -> ${logical}`);continue;}
        }
        const toOwner=owner(logical);
        if(!toOwner) {errors.push(`UNOWNED_IMPORT: ${from} -> ${resolved}`);continue;}
        const key=`${b.id}>${toOwner.id}`;edges.set(key,(edges.get(key)||0)+1);
        if(!b.mayImport.includes(toOwner.id))errors.push(`BLOCK_DENIED: ${from} (${b.id}) -> ${resolved} (${toOwner.id})`);
        const privatePaths=[resolved,logical];
        if(privatePaths.some(path=>config.privateModules?.[path]&&!config.privateModules[path].includes(from)))
          errors.push(`PRIVATE_MODULE_DENIED: ${from} -> ${resolved}`);
        if(b.id==='host'&&toOwner.id==='persistence'&&resolved!=='simulation/adapters/world-metadata.mjs')
          errors.push(`HOST_PERSISTENCE_BYPASS: ${from} -> ${resolved}`);
      }
    }
  }
  // New production files must belong to an explicit block. An accidental new
  // directory must not escape review simply because no block lists it yet.
  for(const area of ['simulation/src','simulation/adapters','simulation/sandbox-web','simulation/scripts',
      'mind','render','dashboard','tools']){
    const abs=resolve(root,area);
    if(!existsSync(abs))continue;
    for(const file of walk(abs)){
      const from=norm(relative(root,file));
      if(!owner(from))errors.push(`UNOWNED_PRODUCTION_FILE: ${from}`);
    }
  }
  return {errors:[...new Set(errors)],scanned:checked.size,edges:[...edges].map(([edge,count])=>({edge,count}))};
}

/** Explicit source-level guard for the private host-only action paths.
 * It complements runtime scope validation; it is not a general dataflow analyzer. */
export function checkHostActionWiring(source){
 const errors=[];
 for(const binding of ['const careExecution=createCareExecution(world);','const travelExecution=createTravelExecution(world);','const mindExecution=createMindExecution(world,()=>activeLayout);'])
  if(!source.includes(binding))errors.push(`HOST_ACTION_BINDING_MISSING: ${binding}`);
 if(/\bsubmitSoft\s*[=(]/.test(source))errors.push('HOST_ACTION_GENERIC_SUBMIT_REINTRODUCED');
 const section=(name,next)=>{const a=source.indexOf(`function ${name}(`),b=source.indexOf(`function ${next}(`,a+1);return a<0||b<0?'':source.slice(a,b);};
 for(const [name,next,required] of [
  ['dispatchTravelInterruptions','dispatchCare',['travelExecution.interrupt(']],
  ['dispatchCare','observeCare',['careExecution.submit(','careExecution.review(']],
  ['observeCare','dispatchGoalPilot',['careExecution.observe(']],
  ['dispatchGoalPilot','dispatchIntentions',['createGoalPlanningContext(world,','planResidentGoalPilot({...context,','chooseResidentGoalPilot(context,']],
  ['dispatchIntentions','archiveGardenHistory',['mindExecution.submit(intent,']]]){
  const part=section(name,next);
  if(!part||required.some(token=>!part.includes(token))||/\bworld\s*\.\s*(?:npc|reviewCare|observeCare)\s*\(/.test(part))errors.push(`HOST_ACTION_SCOPE_BYPASS: ${name}`);
 }
 return errors;
}

/** Static compiled import graph; type-only imports are absent from this graph. */
export function analyzeRuntimeCycles(root){
  const base=join(root,'simulation/dist');
  const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):e.isFile()&&e.name.endsWith('.js')?[join(dir,e.name)]:[]);
  const files=walk(base).sort();
  const graph=new Map(files.map(f=>[norm(relative(base,f)),[]]));
  for(const f of files){
    const from=norm(relative(base,f));
    const deps=[...readFileSync(f,'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*)['"]([^'"\r\n]+)['"]/g)]
      .map(m=>m[1]).filter(x=>x.startsWith('.')).map(x=>norm(relative(base,resolve(dirname(f),x)))).filter(x=>graph.has(x));
    graph.set(from,[...new Set(deps)].sort());
  }
  let index=0; const indices=new Map(),low=new Map(),stack=[],onStack=new Set(),groups=[];
  function visit(v){
    indices.set(v,index);low.set(v,index++);stack.push(v);onStack.add(v);
    for(const w of graph.get(v)){
      if(!indices.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)));}
      else if(onStack.has(w))low.set(v,Math.min(low.get(v),indices.get(w)));
    }
    if(low.get(v)!==indices.get(v))return;
    const members=[];let w;do{w=stack.pop();onStack.delete(w);members.push(w);}while(w!==v);
    members.sort();if(members.length===1&&!graph.get(v).includes(v))return;
    const set=new Set(members),edges=members.flatMap(a=>graph.get(a).filter(b=>set.has(b)).map(b=>`${a} -> ${b}`));
    groups.push({members,edges});
  }
  for(const v of graph.keys())if(!indices.has(v))visit(v);
  groups.sort((a,b)=>a.members[0].localeCompare(b.members[0]));
  return {modules:graph.size,edges:[...graph.values()].reduce((a,b)=>a+b.length,0),groups};
}
export function checkRuntimeCycleBudget(root,policy){
  if(policy.schemaVersion!==1||policy.scope!=='simulation/dist'||!Array.isArray(policy.groups)||policy.groups.some(g=>!Array.isArray(g.members)||!Array.isArray(g.edges)))throw Error('RUNTIME_CYCLE_POLICY_INVALID');
  const report=analyzeRuntimeCycles(root);
  // RC10: debt is closed; editing a JSON allowance must never reopen it.
  const errors=policy.status==='ACYCLIC_REQUIRED'&&policy.groups.length===0?[]:['RUNTIME_CYCLE_ALLOWANCE_FORBIDDEN'];
  return {...report,errors:[...errors,...report.groups.flatMap(g=>g.edges.map(e=>`RUNTIME_CYCLE_EDGE: ${e}`))]};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const config=JSON.parse(readFileSync(join(root,'architecture/blocks.json'),'utf8'));
  const report=checkArchitecture(root,config);
  const cycles=checkRuntimeCycleBudget(root,JSON.parse(readFileSync(join(root,'architecture/contracts/runtime-cycles.json'),'utf8')));
  const errors=[...report.errors,...cycles.errors,...checkHostActionWiring(readFileSync(join(root,'simulation/sandbox-web/server.mjs'),'utf8'))];
  if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}
  else console.log(`Architecture: ${report.scanned} production source files checked, ${report.edges.length} permitted dependency edges, no boundary violations.`);
  console.log(`Runtime cycles: ${cycles.groups.length} groups, ${cycles.groups.reduce((n,g)=>n+g.members.length,0)} modules; ${cycles.errors.length} violations. Acyclic runtime required.`);
}
