import test from 'node:test';
import assert from 'node:assert/strict';
import {paidWorkWindow,canPlanPaidWork} from './paid-work-window.mjs';
test('V2 commission forecast rejects a route that would reach proactive care or meal threshold',()=>{
 assert.equal(paidWorkWindow({hunger:72,bladder:72,hygiene:44},33),false);
 assert.equal(paidWorkWindow({hunger:77,bladder:10,hygiene:90},32),false);
 assert.equal(paidWorkWindow({hunger:55,bladder:20,hygiene:90},33),true);
 assert.equal(paidWorkWindow({hunger:55,bladder:20,hygiene:45},1,50),false);
 assert.equal(paidWorkWindow({},-1),false);
});
test('forecast is advisory and activated only for V2',()=>{
 const actor={id:'lea',activity:'WAIT'};
 const world={lifeState:()=>({hunger:{lea:72}}),careState:()=>({needs:{lea:{bladder:72,hygiene:44}}})};
 assert.equal(canPlanPaidWork(world,actor,33),true);
 assert.equal(canPlanPaidWork({...world,founderAuthorityState:()=>({ruleVersion:1})},actor,33),true);
 assert.equal(canPlanPaidWork({...world,founderAuthorityState:()=>({ruleVersion:2})},actor,33),false);
});
