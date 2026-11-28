import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {checkDispatcherContract} from './check-dispatcher-contract.mjs';
const root=resolve(import.meta.dirname,'..');
const current=JSON.parse(readFileSync(join(root,'architecture/contracts/dispatcher-ownership.json'),'utf8'));
const put=(dir,path,value)=>{const target=join(dir,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,value);};
const fixture=fn=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-dispatch-'));
 const policy={schemaVersion:1,orchestrator:'simulation/sandbox-web/server.mjs',dispatchers:[
  {id:'governance',owner:'simulation/sandbox-web/governance-policy.mjs',symbol:'dispatchGovernance'}]};
 try{
  put(dir,policy.dispatchers[0].owner,'export function dispatchGovernance(){}\n');
  put(dir,policy.orchestrator,"import {dispatchGovernance} from './governance-policy.mjs';\n");
  return fn(dir,policy);
 }finally{rmSync(dir,{recursive:true,force:true});}
};
test('active project has exactly one permitted producer for its dispatchers',()=>{
 const r=checkDispatcherContract(root,current);
 assert.deepEqual(r.errors,[]);assert.equal(r.checked,current.dispatchers.length);assert.ok(r.checked>=33);
});
test('one orchestrator and one provider is allowed',()=>fixture((dir,policy)=>{
 assert.deepEqual(checkDispatcherContract(dir,policy).errors,[]);
}));
test('a second caller cannot import world-changing dispatcher',()=>fixture((dir,policy)=>{
 put(dir,'simulation/sandbox-web/shortcut.mjs',"import {dispatchGovernance as run} from './governance-policy.mjs';\n");
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_UNAUTHORIZED_IMPORT:')));
}));
test('namespace and dynamic provider loading cannot bypass ownership',()=>fixture((dir,policy)=>{
 put(dir,'simulation/sandbox-web/shortcut.mjs',"import * as owner from './governance-policy.mjs';\n");
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_PROVIDER_BYPASS_IMPORT:')));
 put(dir,'simulation/sandbox-web/shortcut.mjs',"const owner = await import('./governance-policy.mjs');\n");
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_PROVIDER_BYPASS_IMPORT:')));
}));
test('a missing authoritative import fails even if provider exists',()=>fixture((dir,policy)=>{
 put(dir,policy.orchestrator,'export const server = true;\n');
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_ORCHESTRATOR_IMPORT_MISSING:')));
}));
test('duplicate capability declaration and nonexisting implementation fail',()=>fixture((dir,policy)=>{
 policy.dispatchers.push({...policy.dispatchers[0]});
 let errors=checkDispatcherContract(dir,policy).errors;
 assert.ok(errors.some(e=>e.startsWith('DISPATCH_ID_DUPLICATE:')));
 policy.dispatchers=[{id:'invalid',owner:'simulation/sandbox-web/governance-policy.mjs',symbol:'fakeDispatcher'}];
 errors=checkDispatcherContract(dir,policy).errors;
 assert.ok(errors.some(e=>e.startsWith('DISPATCH_EXPORT_MISSING:')));
}));

test('removing a registration cannot hide a real dispatch import',()=>fixture((dir,policy)=>{
 policy.dispatchers=[];
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_UNREGISTERED_ORCHESTRATOR_IMPORT:')));
}));
test('verification exemptions apply to named scripts and exact symbols only',()=>fixture((dir,policy)=>{
 put(dir,'simulation/scripts/verify-computer-maintenance.mjs',"import {dispatchGovernance} from '../sandbox-web/governance-policy.mjs';");
 assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_UNAUTHORIZED_IMPORT:')));
}));

test('registered decision functions cannot be re-exported by an alternate entry',()=>fixture((dir,policy)=>{
 for(const body of ["export {dispatchGovernance as run} from './governance-policy.mjs';","export * from './governance-policy.mjs';"]){
  put(dir,'simulation/sandbox-web/shortcut.mjs',body);
  assert.ok(checkDispatcherContract(dir,policy).errors.some(e=>e.startsWith('DISPATCH_PROVIDER_REEXPORT:')));
 }
}));
