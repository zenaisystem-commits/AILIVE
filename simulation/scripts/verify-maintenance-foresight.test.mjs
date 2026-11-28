import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMaintenanceTrace} from './verify-maintenance-foresight.mjs';
test('counts first reasons, global gates and route passes separately',()=>{const r=summarizeMaintenanceTrace([{phase:'GATE',gate:'TOOL_JOB',actors:[]},{phase:'GATE',gate:'OPEN',actors:[{reason:'FOOD'},{reason:'MOVEMENT'}]},{phase:'GATE',gate:'OPEN',actors:[{reason:null}]},{phase:'ROUTES',eligibleIds:['lea'],candidates:[]}]);assert.deepEqual(r,{passes:3,gates:{TOOL_JOB:1,OPEN:2},openWithoutEligible:1,openWithEligible:1,firstReasons:{FOOD:1,MOVEMENT:1,ELIGIBLE:1},computerRoutePasses:1,routeCandidateCount:0,unreachableCandidateCount:1});});
