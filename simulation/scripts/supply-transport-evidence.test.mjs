import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSupplyTransportEvidence} from './supply-transport-evidence.mjs';
const t={actorId:'a',food:'bread',startedAt:10,phase:'COLLECT',quantity:0,pickedAt:null};
const actor=(x,id='a')=>({id,contextId:'park',localTile:{x,y:0},transit:null});
test('receipt closes transport; intervals partition duration; signals overlap',()=>{
 const e=createSupplyTransportEvidence();
 e.observe({minute:10,task:t,actor:actor(0),signals:{care:true,route:true}});
 const pickup={...t,phase:'DELIVER',quantity:4,pickedAt:11};
 e.observe({minute:11,task:pickup,actor:actor(1)});
 e.observe({minute:12,task:pickup,actor:actor(1)});
 e.observe({minute:13,task:null,actor:actor(2),history:[{id:'r',actorId:'a',food:'bread',minute:13,kind:'DELIVERED',quantity:4}]});
 const r=e.report().completed[0];assert.equal(r.intervals,3);assert.equal(r.collect.tileChanged,1);assert.equal(r.deliver.tileChanged,1);assert.equal(r.deliver.tileUnchanged,1);assert.equal(r.signals.care,1);assert.equal(r.signals.route,1);assert.equal(r.deliveredQuantity,4);assert.equal(r.outcome,'DELIVERED');assert.equal(e.report().active,null);
});
test('missing actor/context transition are unknown; no receipt means unresolved; report detached',()=>{
 const e=createSupplyTransportEvidence();e.observe({minute:10,task:t,actor:actor(0)});e.observe({minute:11,task:t,actor:{...actor(1),contextId:'home'}});e.observe({minute:12,task:null,actor:null});const r=e.report();assert.equal(r.completed[0].collect.unknown,2);assert.equal(r.completed[0].outcome,'UNRESOLVED_TRANSITION');r.completed[0].intervals=99;assert.equal(e.report().completed[0].intervals,2);
});
test('reject skipped minutes, preserve incomplete task',()=>{const e=createSupplyTransportEvidence();e.observe({minute:10,task:t,actor:actor(0)});assert.throws(()=>e.observe({minute:12,task:t,actor:actor(1)}),/CONSECUTIVE/);assert.equal(e.report().active.intervals,0);});
test('carrier switch uses separate ending and starting actor; no double counting',()=>{const e=createSupplyTransportEvidence();e.observe({minute:10,task:t,actor:actor(0)});const next={...t,actorId:'b',startedAt:11};e.observe({minute:11,task:next,endActor:actor(1),startActor:actor(10,'b'),history:[{id:'r',actorId:'a',food:'bread',minute:11,kind:'RELEASED',quantity:0}]});e.observe({minute:12,task:next,actor:actor(11,'b')});const r=e.report();assert.equal(r.completed[0].collect.tileChanged,1);assert.equal(r.active.collect.tileChanged,1);assert.equal(r.completed[0].outcome,'RELEASED');});
