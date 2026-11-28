import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';
import {checkArchitecture,checkCriticalArchitectureCeilings,checkRuntimeCycleBudget,checkHostActionWiring} from './check-architecture.mjs';

const root=resolve(import.meta.dirname,'..');
const config=JSON.parse(readFileSync(join(root,'architecture/blocks.json'),'utf8'));
const put=(root,name,code)=>{const f=join(root,name);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,code);};
const fixture=fn=>{const scratch=mkdtempSync(join(tmpdir(),'alw-arch-'));try{
  for(const block of config.blocks){
    if(block.root.endsWith('.mjs'))put(scratch,block.root,'export const ok = true;');
    else put(scratch,block.root+'/stub.mjs','export const ok = true;');
  }
  put(scratch,'simulation/adapters/sqlite.mjs','export class WorldStore {}');
  put(scratch,'simulation/adapters/world-metadata.mjs','export const meta = 1;');
  put(scratch,'simulation/sandbox-web/world-writer.mjs','export const writer = 1;');
  put(scratch,'simulation/sandbox-web/house-seed-compat.mjs','export const seed = 1;');
  put(scratch,'simulation/sandbox-web/world-identity.mjs','export const identity = 1;');
  return fn(scratch);
}finally{rmSync(scratch,{recursive:true,force:true});}};

test('current project respects architecture manifest',()=>{
  const result=checkArchitecture(root,config);
  assert.deepEqual(result.errors,[]);
  assert.ok(result.scanned>150);
});
test('legal read-model domain import is allowed',()=>fixture(dir=>{
  put(dir,'simulation/src/core/stub.ts','export const valid = true;');
  put(dir,'simulation/src/read-models/stub.ts',"import {valid} from '../core/stub.js'; export {valid};");
  assert.deepEqual(checkArchitecture(dir,config).errors,[]);
}));
test('domain cannot import host or persistence',()=>fixture(dir=>{
  put(dir,'simulation/src/core/stub.ts',"import '../adapters/sqlite.mjs';");
  const errors=checkArchitecture(dir,config).errors;
  assert.ok(errors.some(x=>x.startsWith('UNRESOLVED_IMPORT:'))); // incorrect path remains a failure
  put(dir,'simulation/src/core/stub.ts',"import '../../adapters/sqlite.mjs';");
  const violations=checkArchitecture(dir,config).errors;
  assert.ok(violations.some(x=>x.startsWith('BLOCK_DENIED:')));
  assert.ok(violations.some(x=>x.startsWith('PRIVATE_MODULE_DENIED:')));
}));
test('host policies cannot touch raw SQLite or WorldStore',()=>fixture(dir=>{
  put(dir,'simulation/sandbox-web/stub.mjs',"import {DatabaseSync} from 'node:sqlite'; import {WorldStore} from '../adapters/sqlite.mjs';");
  const errors=checkArchitecture(dir,config).errors;
  assert.ok(errors.some(x=>x.startsWith('SQLITE_ACCESS_DENIED:')));
  assert.ok(errors.some(x=>x.startsWith('PRIVATE_MODULE_DENIED:')));
  assert.ok(errors.some(x=>x.startsWith('HOST_PERSISTENCE_BYPASS:')));
}));
test('unregistered browser import and generated paths cannot silently bypass checks',()=>fixture(dir=>{
  put(dir,'dashboard/stub.mjs',"import '../unknown/private.mjs';");
  assert.ok(checkArchitecture(dir,config).errors.some(x=>x.startsWith('UNRESOLVED_IMPORT:')));
}));

test('browser imports are resolved through the documented HTTP asset alias',()=>fixture(dir=>{
  put(dir,'render/architecture.mjs','export const render = 1;');
  put(dir,'dashboard/dashboard.js',"import {render} from './render/architecture.mjs';");
  assert.deepEqual(checkArchitecture(dir,config).errors,[]);
}));

test('compiled runtime imports need a real TypeScript source in the owning block',()=>fixture(dir=>{
  put(dir,'simulation/sandbox-web/stub.mjs',"import '../dist/core/compiled.mjs'; import '../dist/core/compiled.js';");
  put(dir,'simulation/dist/core/compiled.mjs','export const compiled = true;');
  put(dir,'simulation/dist/core/compiled.js','export const compiled = true;');
  mkdirSync(join(dir,'simulation/src/core/compiled.ts'));
  const errors=checkArchitecture(dir,config).errors;
  assert.equal(errors.filter(x=>x.startsWith('GENERATED_SOURCE_MISSING:')).length,2);

  put(dir,'simulation/sandbox-web/stub.mjs',"import '../dist/core/compiled.js';");
  rmSync(join(dir,'simulation/src/core/compiled.ts'),{recursive:true});
  put(dir,'simulation/src/core/compiled.ts','export const compiled = true;');
  assert.deepEqual(checkArchitecture(dir,config).errors,[]);
}));

test('new production folders are not silently outside the architecture',()=>fixture(dir=>{
  put(dir,'simulation/src/unowned/feature.ts','export const dangerous = true;');
  assert.ok(checkArchitecture(dir,config).errors.some(x=>x.startsWith('UNOWNED_PRODUCTION_FILE:')));
}));

// Regressionen gegen stilles Weiten der Konfiguration. Eine legitime
// Erweiterung muss die kritische Grenze absichtlich im Code aendern.
test('critical boundaries are not widened by a policy edit',()=>{
  const changed=structuredClone(config);
  changed.blocks.find(b=>b.id==='domain').mayImport.push('host');
  assert.ok(checkCriticalArchitectureCeilings(changed).some(x=>x==='CRITICAL_IMPORT_WIDENED: domain -> host'));
});

test('deleting an entrypoint protection does not open its module',()=>{
  const changed=structuredClone(config);
  delete changed.privateModules['simulation/sandbox-web/world-writer.mjs'];
  assert.ok(checkCriticalArchitectureCeilings(changed).some(x=>x.startsWith('PRIVATE_MODULE_BOUNDARY_REMOVED:')));
});

test('additional privileged importers are explicitly denied',()=>{
  const changed=structuredClone(config);
  changed.privateModules['simulation/sandbox-web/operational-world-ports.mjs'].push('simulation/sandbox-web/unsafe.mjs');
  assert.ok(checkCriticalArchitectureCeilings(changed).some(x=>x.startsWith('PRIVATE_MODULE_WIDENED:')));
});

test('new raw sqlite readers cannot be authorized by editing JSON alone',()=>{
  const changed=structuredClone(config);
  changed.sqliteAccess.push('simulation/sandbox-web/unsafe.mjs');
  assert.ok(checkCriticalArchitectureCeilings(changed).some(x=>x==='SQLITE_ACCESS_WIDENED: simulation/sandbox-web/unsafe.mjs'));
});

test('narrowing critical permissions remains possible',()=>{
  const changed=structuredClone(config);
  changed.privateModules['simulation/sandbox-web/decision-world-ports.mjs']=[];
  changed.sqliteAccess=changed.sqliteAccess.filter(x=>x!=='simulation/scripts/verify-governance-freerun.mjs');
  assert.deepEqual(checkCriticalArchitectureCeilings(changed),[]);
});

 test('water recovery diagnostic access is exact, not a directory-wide permission',()=>{
  assert.ok(config.sqliteAccess.includes('simulation/scripts/verify-water-recovery.mjs'));
  assert.deepEqual(checkCriticalArchitectureCeilings(config),[]);
  const changed=structuredClone(config);
  changed.sqliteAccess.push('simulation/scripts/other-recovery.mjs');
  assert.ok(checkCriticalArchitectureCeilings(changed).includes('SQLITE_ACCESS_WIDENED: simulation/scripts/other-recovery.mjs'));
});

test('compiled runtime requires zero cycles; editing allowances cannot waive the gate',()=>fixture(dir=>{
  const policy={schemaVersion:1,scope:'simulation/dist',status:'ACYCLIC_REQUIRED',groups:[]};
  put(dir,'simulation/dist/a.js',"import './b.js';");
  put(dir,'simulation/dist/b.js',"import './a.js';");
  const report=checkRuntimeCycleBudget(dir,policy);
  assert.equal(report.groups.length,1);assert.equal(report.errors.length,2);
  policy.groups=report.groups;
  assert.ok(checkRuntimeCycleBudget(dir,policy).errors.includes('RUNTIME_CYCLE_ALLOWANCE_FORBIDDEN'));
  policy.groups=[];
  put(dir,'simulation/dist/b.js','export const b=1;');
  assert.equal(checkRuntimeCycleBudget(dir,policy).groups.length,0);
  assert.deepEqual(checkRuntimeCycleBudget(dir,policy).errors,[]);
}));
test('current compiled runtime is acyclic',()=>{
  const policy=JSON.parse(readFileSync(join(root,'architecture/contracts/runtime-cycles.json'),'utf8'));
  const report=checkRuntimeCycleBudget(root,policy);
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.groups,[]);
});

test('host action capabilities cannot be imported by arbitrary production policies',()=>{
 const changed=structuredClone(config);
 changed.privateModules['simulation/sandbox-web/host-action-boundaries.mjs'].push('simulation/sandbox-web/unsafe.mjs');
 assert.ok(checkCriticalArchitectureCeilings(changed).some(e=>e.startsWith('PRIVATE_MODULE_WIDENED:')));
});

test('current host wiring and negative generic submit / raw NPC bypasses',()=>{
 const source=readFileSync(join(root,'simulation/sandbox-web/server.mjs'),'utf8');
 assert.deepEqual(checkHostActionWiring(source),[]);
 assert.ok(checkHostActionWiring(source.replace('mindExecution.submit(intent,','world.npc(intent.personId).submit(')).includes('HOST_ACTION_SCOPE_BYPASS: dispatchIntentions'));
 assert.ok(checkHostActionWiring(source.replace('careExecution.review(','world.reviewCare(')).includes('HOST_ACTION_SCOPE_BYPASS: dispatchCare'));
 assert.ok(checkHostActionWiring(source+'\nconst submitSoft=()=>true;').includes('HOST_ACTION_GENERIC_SUBMIT_REINTRODUCED'));
});

test('HTTP admission ownership cannot be widened or removed in architecture configuration',()=>{
 const key='simulation/sandbox-web/http-authority.mjs';
 const wider=structuredClone(config);wider.privateModules[key].push('simulation/sandbox-web/unsafe.mjs');
 assert.ok(checkCriticalArchitectureCeilings(wider).includes('PRIVATE_MODULE_WIDENED: '+key+' <- simulation/sandbox-web/unsafe.mjs'));
 const absent=structuredClone(config);delete absent.privateModules[key];
 assert.ok(checkCriticalArchitectureCeilings(absent).includes('PRIVATE_MODULE_BOUNDARY_REMOVED: '+key));
});
