import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePurposeAudit} from './compare-purpose-audit.mjs';
const base={status:'OBSERVED',restarted:true,studyFailuresDropped:0,seed:17,minutes:1,mode:'open-coordinated',configuration:{coordinateActivities:true},initial:{minute:480,actors:{nora:{}}},final:{minute:481,receipts:[]},timeBudget:{minutes:1,actors:{nora:{counts:{TRAVEL:1}}}},outcomes:[],memories:{},movementAudit:{schemaVersion:1,counts:{PROPERTY_ERRAND:{requests:1}},routes:[],abortLinks:[]},proof:{stateHash:'a'}};
const pilot={...structuredClone(base),mode:'open-purpose',configuration:{coordinateActivities:true,purposeDrivenProperty:true},proof:{stateHash:'b'},movementAudit:{schemaVersion:2,counts:{},routes:[],abortLinks:[]}};
test('paired comparison requires matched seed, duration, starting snapshot and flags, not matching outcomes',()=>{
 const result=comparePurposeAudit(base,pilot);assert.equal(result.status,'COMPARED');assert.equal(result.base.propertyRequests,1);assert.equal(result.pilot.propertyRequests,0);assert.equal(result.base.perceptionRequests,null);assert.equal(result.pilot.perceptionRequests,0);
 for(const change of [{seed:41},{minutes:2},{initial:{...pilot.initial,minute:479}},{configuration:{...pilot.configuration,enableWorkLearning:false}},{restarted:false}])assert.throws(()=>comparePurposeAudit(base,{...pilot,...change}));
});
test('practice attribution uses the exact receipt study event and earlier own landmark evidence',()=>{
 const report=structuredClone(pilot);report.final.receipts=[{purpose:'PRACTICE',actorId:'nora',id:'job',recipeId:'assembly:candle-set',startedAt:500,minute:506,workedMinutes:6,studyEventId:'study-1'}];
 report.memories.nora=[{topic:'alltag:erkundung:1:1',sourceEventId:'discover',at:490,entities:['landmark:house-workbench']},{topic:'alltag:interesse:werkbank',sourceEventId:'study-1',at:499,entities:['landmark:house-workbench']},{topic:'alltag:interesse:werkbank',sourceEventId:'other',at:500}];
 const p=comparePurposeAudit(base,report).pilot.practice[0];assert.equal(p.observation.sourceEventId,'study-1');assert.equal(p.priorDiscovery.sourceEventId,'discover');
 report.memories.nora[1].sourceEventId='different';assert.equal(comparePurposeAudit(base,report).pilot.practice[0].observation,null);
});
