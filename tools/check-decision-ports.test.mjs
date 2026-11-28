import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {checkDecisionPorts} from './check-decision-ports.mjs';
const root=resolve(import.meta.dirname,'..');
const policy=readFileSync(join(root,'architecture/policies/decision-port-scopes.json'),'utf8');
const put=(root,name,s)=>{const p=join(root,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,s);};
function fixture(testCase){
 const dir=mkdtempSync(join(tmpdir(),'alw-decision-port-'));
 try {
  put(dir,'architecture/policies/decision-port-scopes.json',policy);
  put(dir,'simulation/sandbox-web/server.mjs',
   'const settlementPort=createSettlementPort(world); const procurementPort=createProcurementPort(world); dispatchSettlementDecisions(settlementPort); dispatchHouseholdProcurement(procurementPort);');
  put(dir,'simulation/sandbox-web/settlement-decisions.mjs','export function dispatchSettlementDecisions(world){world.frame();world.npc("mia");}');
  put(dir,'simulation/sandbox-web/household-procurement-policy.mjs','export function dispatchHouseholdProcurement(world){world.frame();world.householdControl({});}');
  testCase(dir);
 }finally{rmSync(dir,{recursive:true,force:true});}
}
test('actual production source is wired only to the two decision ports',()=>{
 assert.deepEqual(checkDecisionPorts(root).errors,[]);
});
test('accidental access to another branch is caught at build time',()=>fixture(dir=>{
 put(dir,'simulation/sandbox-web/settlement-decisions.mjs','function dispatchSettlementDecisions(world){world.householdControl({});}');
 assert.ok(checkDecisionPorts(dir).errors.some(x=>x.startsWith('DECISION_PORT_ILLEGAL_READ: settlement')));
}));
test('raw world wiring is rejected',()=>fixture(dir=>{
 put(dir,'simulation/sandbox-web/server.mjs','dispatchSettlementDecisions(world);dispatchHouseholdProcurement(world);');
 assert.ok(checkDecisionPorts(dir).errors.includes('DECISION_PORT_HOST_BYPASS: settlement'));
 assert.ok(checkDecisionPorts(dir).errors.includes('DECISION_PORT_HOST_BYPASS: procurement'));
}));
test('expansive scope policy cannot become authority',()=>fixture(dir=>{
 const expanded=JSON.parse(policy);expanded.ports.procurement.actorCommands.push('COMMUNITY_VOTE');
 put(dir,'architecture/policies/decision-port-scopes.json',JSON.stringify(expanded));
 assert.ok(checkDecisionPorts(dir).errors.includes('DECISION_PORT_POLICY_INVALID'));
}));
