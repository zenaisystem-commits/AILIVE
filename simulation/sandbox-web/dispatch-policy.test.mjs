import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDispatchGates,validateDispatchActivationPolicy} from './dispatch-policy.mjs';
const context={governed:true,autoDevelopment:true,mindActive:false,activeLayout:true,
 enableNeedDecisions:false,goalPilotCount:0};
const gates=c=>resolveDispatchGates({...context,...c});
test('existing regular launch retains the same decision owners',()=>{
 assert.deepEqual({...gates({})},{governance:true,settlement:true,goalPilot:false,residency:true,
  catchment:true,needDecisions:false});
});
test('mind handoff blocks competing automatic settlement, not canonical governance',()=>{
 assert.deepEqual({...gates({mindActive:true})},{governance:true,settlement:true,goalPilot:false,residency:true,
  catchment:true,needDecisions:false});
 assert.equal(gates({governed:false,mindActive:true}).settlement,false);
});
test('no government or settlement dispatcher is manufactured in opt-out',()=>{
 const result=gates({governed:false,autoDevelopment:false});
 assert.equal(result.governance,false);assert.equal(result.settlement,false);
 assert.equal(result.residency,false);assert.equal(result.catchment,false);
});
test('need pilot is actor- and layout-gated, not a world permission',()=>{
 assert.equal(gates({goalPilotCount:2}).goalPilot,true);
 assert.equal(gates({enableNeedDecisions:true,activeLayout:false}).needDecisions,false);
 assert.equal(gates({enableNeedDecisions:true,activeLayout:true}).needDecisions,true);
});
test('unknown policies and invalid contexts fail closed',()=>{
 assert.throws(()=>resolveDispatchGates({...context,goalPilotCount:-1}),/INVALID_DISPATCH_CONTEXT/);
 assert.throws(()=>resolveDispatchGates({...context,governed:'yes'}),/INVALID_DISPATCH_CONTEXT/);
 assert.throws(()=>validateDispatchActivationPolicy({schemaVersion:1,gates:{},compatibility:{authority:'READ_ONLY_GATES_NOT_PERMISSIONS'}}),/UNKNOWN_OR_MISSING_DISPATCH_GATE/);
 assert.throws(()=>resolveDispatchGates(context,{schemaVersion:1,gates:{...Object.fromEntries(
  Object.keys(gates({})).map(x=>[x,'UNAPPROVED_EXTERNAL_MODULE']))},
  compatibility:{authority:'READ_ONLY_GATES_NOT_PERMISSIONS'}}),/UNKNOWN_OR_MISSING_DISPATCH_GATE/);
  // A known predicate attached to the WRONG dispatcher is also rejected.
 const mapped={governance:'OPT_IN_GOAL_PILOT',settlement:'AUTO_DEVELOPMENT_WITH_ARBITRATION',
   goalPilot:'OPT_IN_GOAL_PILOT',residency:'AUTO_DEVELOPMENT_ACTIVE_LAYOUT',
   catchment:'AUTO_DEVELOPMENT_ACTIVE_LAYOUT',needDecisions:'OPT_IN_NEEDS_ACTIVE_LAYOUT'};
 assert.throws(()=>resolveDispatchGates(context,{schemaVersion:1,gates:mapped,
  compatibility:{authority:'READ_ONLY_GATES_NOT_PERMISSIONS'}}),/UNKNOWN_OR_MISSING_DISPATCH_GATE/);
});
test('the decision policy is immutable read-only projection',()=>{
 const result=gates({});assert.equal(Object.isFrozen(result),true);
 assert.throws(()=>{result.settlement=false},TypeError);
 assert.equal(result.settlement,true);
});
