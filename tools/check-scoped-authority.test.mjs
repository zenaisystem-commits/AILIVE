import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {checkScopedAuthority} from './check-scoped-authority.mjs';
const root=resolve(import.meta.dirname,'..');
const policy=readFileSync(join(root,'architecture/policies/scoped-authority.json'),'utf8');
const put=(dir,name,source)=>{const target=join(dir,name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,source);};
const fixture=fn=>{const dir=mkdtempSync(join(tmpdir(),'alw-scoped-'));
 try{
  put(dir,'architecture/policies/scoped-authority.json',policy);
  put(dir,'simulation/sandbox-web/server.mjs','const governancePort=createGovernancePort(world); dispatchGovernance(governancePort);');
  put(dir,'simulation/sandbox-web/governance-policy.mjs','function dispatchGovernance(world){world.frame();world.npc("mia");}');
  return fn(dir);
 }finally{rmSync(dir,{recursive:true,force:true});}
};
test('current governance dispatcher has only explicitly granted world methods',()=>{
 const r=checkScopedAuthority(root);assert.deepEqual(r.errors,[]);
 assert.ok(r.methods.includes('governanceControl'));
});
test('future accidental raw-world access is detected before delivery',()=>fixture(dir=>{
 put(dir,'simulation/sandbox-web/governance-policy.mjs',
  'function dispatchGovernance(world){world.frame(); world.constructionControl({});}');
 assert.ok(checkScopedAuthority(dir).errors.some(x=>x.startsWith('SCOPE_LEAF_RAW_WORLD_ACCESS:')));
}));
test('direct host bypass is rejected',()=>fixture(dir=>{
 put(dir,'simulation/sandbox-web/server.mjs','dispatchGovernance(world);');
 assert.ok(checkScopedAuthority(dir).errors.includes('SCOPE_HOST_BYPASS'));
}));
test('a permissive replacement policy is rejected',()=>fixture(dir=>{
 const changed=JSON.parse(policy);
 changed.ports.governance.actorCommands.push('CONSTRUCTION_START');
 put(dir,'architecture/policies/scoped-authority.json',JSON.stringify(changed));
 assert.ok(checkScopedAuthority(dir).errors.includes('SCOPE_MANIFEST_INVALID'));
}));
