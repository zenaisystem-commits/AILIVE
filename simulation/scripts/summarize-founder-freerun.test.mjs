import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeFounderRun} from './summarize-founder-freerun.mjs';
const sample=(elapsed,stock,hunger,credit)=>({elapsed,hunger:{lea:hunger},foodStock:{apple:stock},foodConsumed:{apple:elapsed/60},money:{balanceCents:60000-elapsed,reservedCents:0,projectReservedCents:0,workIncomeCents:0,exportIncomeCents:0},water:{well:60,tank:20,deposited:0,recharged:0,catchment:null},garden:{harvested:0,exported:0},work:{completed:0,available:2,active:{id:'c',creditedMinutes:credit}},construction:[]});
test('integrity and lived outcome are independent; sampled stalls are lower bounds',()=>{const r=summarizeFounderRun({seed:17,profile:'v2',result:'PASS_INTEGRITY',minutes:180,reopens:[{}],samples:[sample(0,2,65,0),sample(60,0,90,0),sample(120,0,99,2),sample(180,0,100,2)]});assert.equal(r.complete,true);assert.equal(r.food.fridgeEmptySamples,3);assert.equal(r.hunger.peakObserved,100);assert.equal(r.hunger.samplesAtLeast90ByResident.lea,3);assert.equal(r.work.longestObservedUnchangedCreditMinutes,60);assert.equal(r.household.changeCents,-180);});
test('failed or partial run cannot count as a completed run',()=>{assert.equal(summarizeFounderRun({result:'FAIL',minutes:120,samples:[sample(0,1,50,0),sample(60,0,80,0)]}).complete,false);assert.equal(summarizeFounderRun({result:'FAIL',minutes:120,samples:[]}).observedMinutes,0);});

test('daily deltas and plot evidence distinguish planting from ripeness and missing observations',()=>{const a=sample(0,10,50,0),b=sample(1440,5,50,0),c=sample(1500,4,50,0);Object.assign(a,{simMinute:480});Object.assign(b,{simMinute:1920});Object.assign(c,{simMinute:1980});b.work.completed=2;c.work.completed=3;b.money.workIncomeCents=4800;c.money.workIncomeCents=7200;b.garden.plots=[{id:'p',plantedAt:600,tendedAt:900,readyAt:2040}];c.garden.plots=b.garden.plots;const r=summarizeFounderRun({result:'FAIL',minutes:2880,samples:[a,b,c]});assert.deepEqual(r.dayWindows.map(w=>[w.fullDay,w.workCompleted,w.workIncomeCents]),[[true,2,4800],[false,1,2400]]);assert.deepEqual(r.plotEvidence.everPlanted,['p']);assert.equal(r.plotEvidence.ripeSamples,0);assert.equal(r.complete,false);assert.equal(summarizeFounderRun({samples:[a]}).plotEvidence,null);});

test('garden cycle reports stocks, consumption, export, carry and sampled replanting separately',()=>{
 const a=sample(0,5,60,0),b=sample(60,5,60,0),c=sample(120,5,60,0);
 for(const [s,t] of [[a,480],[b,540],[c,600]])s.simMinute=t;
 Object.assign(a.garden,{seeds:4,stored:0,consumed:0,jobs:[],plots:[{id:'p',plantedAt:100,tendedAt:200,readyAt:500,harvested:0}]});
 Object.assign(b.garden,{harvested:3,seeds:4,stored:0,consumed:0,jobs:[{phase:'DELIVER',carried:3}],plots:[{id:'p',plantedAt:null,tendedAt:null,readyAt:null,harvested:1}]});
 Object.assign(c.garden,{harvested:3,seeds:3,stored:1,consumed:1,exported:1,jobs:[],plots:[{id:'p',plantedAt:590,tendedAt:null,readyAt:900,harvested:1}]});
 const r=summarizeFounderRun({result:'PASS_INTEGRITY',minutes:120,samples:[a,b,c]});
 assert.deepEqual(r.gardenCycle,{harvestedUnits:3,consumedUnits:1,exportedUnits:1,endingStoredUnits:1,endingCarriedUnits:0,openingSeeds:4,endingSeeds:3,plotCycles:[{id:'p',observedPlantingTimes:[100,590],harvestCount:1,observedReplanting:true,endingRipe:false}]});
 assert.equal(summarizeFounderRun({samples:[sample(0,1,50,0)]}).gardenCycle,null);
});

test('newcomer supply observation distinguishes absent cottage, empty stocks, and sampled requests',()=>{
 const a=sample(0,5,60,0),b=sample(60,5,60,0),c=sample(120,5,60,0);
 a.cottage=null;b.cottage={residentId:'tessa',stock:{bread:0,apple:0},request:{id:'r1'}};
 c.cottage={residentId:'tessa',stock:{bread:4,apple:0},delivered:{bread:4,apple:0}};
 const r=summarizeFounderRun({samples:[a,b,c]});
 assert.deepEqual(r.newcomer,{observedSamples:3,occupiedSamples:2,residentIds:['tessa'],observedRequestIds:['r1'],emptyStockSamples:1,endingCottage:c.cottage});
 assert.equal(summarizeFounderRun({samples:[sample(0,1,50,0)]}).newcomer,null);
});
