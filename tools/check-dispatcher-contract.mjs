#!/usr/bin/env node
/** Enforce named ownership of world-changing dispatch functions. This is a
 * narrow static boundary check, not a JS sandbox or a runtime permission grant.
 */
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {resolve,dirname,join,relative,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const SOURCE=new Set(['.js','.mjs','.ts','.cjs']);
const norm=p=>p.replaceAll('\\','/');
function sources(root,dir){
 const p=resolve(root,dir);
 if(!existsSync(p))return [];
 return readdirSync(p,{withFileTypes:true}).flatMap(entry=>{
  const f=join(p,entry.name),rel=norm(relative(root,f));
  if(entry.isSymbolicLink())return [];
  if(entry.isDirectory())return sources(root,rel);
  return entry.isFile()&&SOURCE.has(extname(f))&&!/(?:^|\/)[^/]+\.test\.[cm]?[jt]s$/.test(rel)?[rel]:[];
 });
}
const namedImports=/\bimport\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
const providerBypass=/\b(?:import\s+\*\s+as\s+\w+\s+from\s*|import\s*\(\s*|require\s*\(\s*)['"]([^'"\r\n]+)['"]/g;
function matchesImportNames(source){
 return [...source.matchAll(namedImports)].flatMap(m=>m[1].split(',').map(x=>x.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0])
  .filter(Boolean).map(name=>({name,target:m[2]})));
}
// Only these existing isolated verification scenarios may exercise a policy
// directly. Production callers cannot inherit their exemptions.
const verificationExceptions=new Map([
 ['simulation/scripts/verify-computer-maintenance.mjs',new Set(['simulation/sandbox-web/maintenance-policy.mjs:dispatchMaintenance'])],
 ['simulation/scripts/verify-facility-maintenance.mjs',new Set(['simulation/sandbox-web/furnishing-policy.mjs:dispatchFurnishingUses'])],
 ['simulation/scripts/verify-furnishing-use.mjs',new Set(['simulation/sandbox-web/furnishing-policy.mjs:dispatchFurnishingUses'])]
]);
const decisionImport=name=>/^dispatch[A-Z]\w*$/.test(name)||['planResidentGoalPilot','refreshLivelihoodOffers'].includes(name);
export function checkDispatcherContract(root,policy){
 const errors=[];
 if(policy?.schemaVersion!==1||policy.orchestrator!=='simulation/sandbox-web/server.mjs'||!Array.isArray(policy.dispatchers))
  return {errors:['DISPATCH_CONTRACT_INVALID'],checked:0};
 const ids=new Set(),symbols=new Set();
 const file=path=>resolve(root,path);
 const registry=new Map();
 if(!existsSync(file(policy.orchestrator)))errors.push('DISPATCH_ORCHESTRATOR_MISSING');
 for(const entry of policy.dispatchers){
  if(!entry||!entry.id||typeof entry.owner!=='string'||!/^[A-Za-z_$][\w$]*$/.test(entry.symbol??'')){
   errors.push('DISPATCH_ENTRY_INVALID');continue;
  }
  if(ids.has(entry.id))errors.push(`DISPATCH_ID_DUPLICATE: ${entry.id}`);
  ids.add(entry.id);
  const key=`${entry.owner}:${entry.symbol}`;
  if(symbols.has(key))errors.push(`DISPATCH_SYMBOL_DUPLICATE: ${key}`);
  symbols.add(key);
  if(!existsSync(file(entry.owner))){errors.push(`DISPATCH_PROVIDER_MISSING: ${entry.owner}`);continue;}
  const code=readFileSync(file(entry.owner),'utf8');
  if(!new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const|let|class)\\s+${entry.symbol}\\b`).test(code)&&
    !new RegExp(`\\bexport\\s*\\{[^}]*\\b${entry.symbol}\\b`).test(code))
   errors.push(`DISPATCH_EXPORT_MISSING: ${key}`);
  registry.set(key,entry);
 }
 const codeFiles=[...new Set(['launcher.mjs',...sources(root,'simulation'),...sources(root,'mind'),...sources(root,'dashboard'),...sources(root,'render'),...sources(root,'tools')])];
 let confirmed=new Set();
 for(const from of codeFiles){
  if(!existsSync(file(from))||!statSync(file(from)).isFile())continue;
  const source=readFileSync(file(from),'utf8');
  for(const found of matchesImportNames(source)){
   if(!found.target.startsWith('.'))continue;
   const owner=norm(relative(root,resolve(dirname(file(from)),found.target)));
   const key=`${owner}:${found.name}`;
   if(!registry.has(key)){
    if(from===policy.orchestrator&&decisionImport(found.name))errors.push(`DISPATCH_UNREGISTERED_ORCHESTRATOR_IMPORT: ${key}`);
    continue;
   }
   if(from===policy.orchestrator)confirmed.add(key);
   else if(!verificationExceptions.get(from)?.has(key))errors.push(`DISPATCH_UNAUTHORIZED_IMPORT: ${from} -> ${key}`);
  }
  // Re-exporting the registered entrypoint is another way to create a second
  // production caller without importing it by its original name.
  for(const m of source.matchAll(/\bexport\s*(?:\{([^}]*)\}|\*(?:\s+as\s+\w+)?)\s*from\s*['"]([^'"]+)['"]/g)){
   if(!m[2].startsWith('.'))continue;
   const owner=norm(relative(root,resolve(dirname(file(from)),m[2])));
   const names=m[1]?.split(',').map(x=>x.trim().split(/\s+as\s+/)[0]);
   if([...registry.values()].some(entry=>entry.owner===owner&&(!names||names.includes(entry.symbol))))
    errors.push(`DISPATCH_PROVIDER_REEXPORT: ${from} -> ${owner}`);
  }
  // A namespace or dynamically imported provider could bypass a named import
  // check. Reject these paths unless the orchestrator uses a named import.
  for(const m of source.matchAll(providerBypass)){
   const target=m[1];if(!target.startsWith('.'))continue;
   const owner=norm(relative(root,resolve(dirname(file(from)),target)));
   if([...registry.keys()].some(key=>key.startsWith(owner+':')))
    errors.push(`DISPATCH_PROVIDER_BYPASS_IMPORT: ${from} -> ${owner}`);
  }
 }
 for(const key of registry.keys())if(!confirmed.has(key))errors.push(`DISPATCH_ORCHESTRATOR_IMPORT_MISSING: ${key}`);
 return {errors:[...new Set(errors)],checked:registry.size,importers:codeFiles.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 const policy=JSON.parse(readFileSync(join(root,'architecture/contracts/dispatcher-ownership.json'),'utf8'));
 const result=checkDispatcherContract(root,policy);
 if(result.errors.length){console.error(result.errors.join('\n'));process.exitCode=1;}
 else console.log(`Dispatcher ownership OK: ${result.checked} named action entrypoints, ${result.importers} source files scanned; no alternate production owners.`);
}
