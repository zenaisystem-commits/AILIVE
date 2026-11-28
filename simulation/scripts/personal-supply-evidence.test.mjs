import test from 'node:test';
import assert from 'node:assert/strict';
import {createPersonalSupplyEvidence,readStudyOutcomes} from './personal-supply-evidence.mjs';
const entry={traceId:'goalpilot_a',personId:'a',kind:'STUDY',studyObjectId:'house-workbench',stage:'CONFIRMED',reason:'STUDY_COMPLETED_V1',updatedAt:501};
const memory={ownerId:'a',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'event1',perceptionEventId:'perception1',contextId:'work',at:501,topic:'alltag:interesse:werkbank',entities:['landmark-evidence:v1','landmark:house-workbench']};
const world=(minute=501,recent=[entry],memories=[memory])=>({frame:()=>({simMinute:minute,worldVersion:minute}),cognitionState:()=>({intentLedger:{recent}}),npc:id=>{assert.equal(id,'a');return {recall:()=>memories.map(memory=>({memory}))};}});
test('confirmed study correlates only exact-minute own structured experience',()=>{
 assert.deepEqual(readStudyOutcomes(world())[0].memory,{sourceEventId:'event1',perceptionEventId:'perception1'});
 for(const change of [{ownerId:'b'},{at:500},{contextId:'cafe'},{knowledgeType:'REPORTED'},{entities:[]},{status:'UNCONFIRMED'}])assert.equal(readStudyOutcomes(world(501,[entry],[{...memory,...change}]))[0].memory,null);
 assert.equal(readStudyOutcomes(world(501,[entry],[memory,{...memory,sourceEventId:'different'}]))[0].memory,null);
});
test('failed study never counts as confirmed memory, terminal receipts deduplicate',()=>{
 const failed={...entry,traceId:'goalpilot_failed',stage:'EXPIRED',reason:'DEADLINE'};const e=createPersonalSupplyEvidence(500);e.observe(world(501,[entry,failed]));e.observe(world(502,[entry,failed]));assert.equal(e.report().studyOutcomes.length,2);assert.equal(e.report().studyOutcomes[1].memory,null);assert.throws(()=>e.observe(world(504)),/INTERVAL/);
});
test('return checks count first actual reason, reject duplicate and unknown reasons',()=>{
 const e=createPersonalSupplyEvidence(500),row={minute:501,version:501,itemId:'basket',actorId:'a',reason:'SUPPLY_DISPATCH_WINDOW'};e.returnDecision(row);assert.throws(()=>e.returnDecision(row),/INVALID/);assert.throws(()=>e.returnDecision({...row,itemId:'b',reason:'UNKNOWN'}),/INVALID/);e.observe(world());e.returnDecision({...row,minute:502,reason:'RETURN_ACCEPTED'});e.observe(world(502));assert.deepEqual(e.report().basketReturnChecks,{SUPPLY_DISPATCH_WINDOW:1,RETURN_ACCEPTED:1});assert.deepEqual(e.report().basketReturnByActor.a,e.report().basketReturnChecks);
});
