import test from 'node:test';
import assert from 'node:assert/strict';
import {selectionReason,createSupplySelectionEvidence} from './supply-selection-evidence.mjs';
const a={id:'a',priority:[1]},b={id:'b',priority:[0]};
const row={selected:'b',ordered:[b,a],baseline:['a','b'],predictive:true,emergency:false,exclusions:[{id:'c',reason:'CARE_BUSY'}]};
for(const [expected,change] of [
 ['PREDICTIVE_CHANGED_FIRST',{}],['SOLE_REACHABLE_VOLUNTEER',{ordered:[b]}],['NO_REACHABLE_VOLUNTEER',{selected:null,ordered:[]}],['ALL_ASSIGNMENTS_REJECTED',{selected:null}],['FIRST_ASSIGNMENT_REJECTED',{selected:'a'}],['EMERGENCY_BASELINE',{predictive:false,emergency:true}],['BASELINE_POLICY',{predictive:false}],['UNKNOWN_FORECAST_BASELINE',{ordered:[{...b,priority:null},a]}],['TOP_PRIORITY_TIE_BASELINE',{baseline:['b','a'],ordered:[b,{...a,priority:[0]}]}],['PREDICTIVE_AGREES_WITH_BASELINE',{baseline:['b','a']}]
])test(expected,()=>assert.equal(selectionReason({...row,...change}),expected));
test('bounded independent samples and counts remain accurate',()=>{const e=createSupplySelectionEvidence({limit:1});e.observe(row);e.observe(row);e.observe({...row,selected:null});e.observe({...row,selected:null});const r=e.report();assert.equal(r.total,4);assert.equal(r.assignmentCount,2);assert.equal(r.omittedAssignments,1);assert.equal(r.omittedUnassigned,1);assert.equal(r.excluded.CARE_BUSY,4);r.assignments[0].ordered[0].id='changed';assert.equal(e.report().assignments[0].ordered[0].id,'b');});
test('invalid limits rejected',()=>assert.throws(()=>createSupplySelectionEvidence({limit:0}),/INVALID_SELECTION/));

test('intentional deferral is not a rejected assignment',()=>assert.equal(selectionReason({...row,selected:null,deferred:'CARE_WINDOW',attempted:[]}),'CARE_WINDOW_DEFERRED'));
