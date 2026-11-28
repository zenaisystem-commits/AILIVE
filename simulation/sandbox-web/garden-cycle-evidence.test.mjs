import test from 'node:test';
import assert from 'node:assert/strict';
import {projectGardenCycleEvidence} from './garden-cycle-evidence.mjs';

const start=100, ripe=2980;
const rec=(type,minute,plotId='y-garden-1',actorId='mia',quantity=1)=>
 ({id:`garden-${minute}`,type,minute,plotId,actorId,quantity});
const plot=(id='y-garden-1')=>({id,plantedAt:null,tendedAt:null,harvested:1});
function fixture(records,extra={}){return {plots:[plot()],job:null,records,seeds:5,harvested:4,stored:4,consumed:0,...extra};}

test('full real chronology requires physical planting, tending, picking and storage',()=>{
 const records=[rec('PLANTED',100),rec('TENDED',131,undefined,'lea'),
  rec('PICKED',ripe,undefined,'tim',4),rec('STORED',ripe+45,undefined,'nora',4)];
 const original=structuredClone(records);
 const proof=projectGardenCycleEvidence(fixture(records),ripe+45);
 assert.equal(proof.completedCycles,1);
 assert.equal(proof.historyComplete,true);
 assert.equal(proof.cycles[0].yieldUnits,4);
 assert.deepEqual(proof.cycles[0].receiptIds,{planted:'garden-100',tended:'garden-131',picked:'garden-2980',stored:'garden-3025'});
 assert.deepEqual(proof.cycles[0].actors,{planted:'mia',tended:'lea',picked:'tim',stored:'nora'});
 assert.deepEqual(records,original);
});

test('a picked harvest without delivered goods is not a complete cycle',()=>{
 const garden=fixture([rec('PLANTED',100),rec('TENDED',131),rec('PICKED',ripe,undefined,'mia',4)],
  {stored:0,job:{plotId:'y-garden-1',phase:'DELIVER',actorId:'mia'}});
 const projected=projectGardenCycleEvidence(garden,ripe+5);
 assert.equal(projected.completedCycles,0);
 assert.equal(projected.activeCycles,1);
 assert.equal(projected.live[0].state,'DELIVERING');
});

test('no milestone can be invented from a scheduled garden job or expected ripeness',()=>{
 const projected=projectGardenCycleEvidence(fixture([],{
  plots:[{id:'y-garden-1',plantedAt:100,tendedAt:131,harvested:0}],
  job:{plotId:'y-garden-1',phase:'HARVEST',actorId:'mia'}}),ripe+10);
 assert.equal(projected.completedCycles,0);
 assert.equal(projected.cycles.length,0);
 assert.equal(projected.live[0].state,'HARVESTING');
});

test('a harvest before biological growth or missing tending is never accepted',()=>{
 assert.throws(()=>projectGardenCycleEvidence(fixture([
  rec('PLANTED',100),rec('TENDED',131),rec('PICKED',ripe-1,undefined,'mia',4)]),ripe),
 /INVALID_GARDEN_HARVEST_SEQUENCE/);
 assert.throws(()=>projectGardenCycleEvidence(fixture([
  rec('PLANTED',100),rec('PICKED',ripe,undefined,'mia',4)]),ripe),
 /INVALID_GARDEN_HARVEST_SEQUENCE/);
});

test('a different plot cannot complete another plot’s partial crop',()=>{
 const records=[rec('PLANTED',100),rec('TENDED',140),
  rec('PICKED',ripe,'y-garden-2','tim',4)];
 const garden=fixture(records,{plots:[plot('y-garden-1'),plot('y-garden-2')]});
 assert.throws(()=>projectGardenCycleEvidence(garden,ripe),/ORPHAN_GARDEN_MILESTONE/);
});

test('archived history is visibly partial, not a fabricated complete crop',()=>{
 const garden=fixture([rec('PICKED',ripe,undefined,'tim',4),rec('STORED',ripe+1,undefined,'tim',4)],
  {archived:{count:400,lastMinute:ripe-1}});
 const projected=projectGardenCycleEvidence(garden,ripe+1);
 assert.equal(projected.historyComplete,false);
 assert.equal(projected.archivedRecords,400);
 assert.equal(projected.completedCycles,0);
});

test('waiting to tend and growing are distinguished from an actual harvest',()=>{
 const garden=fixture([rec('PLANTED',100),rec('TENDED',131)],{
  plots:[{id:'y-garden-1',plantedAt:100,tendedAt:131,harvested:0}],harvested:0,stored:0});
 assert.equal(projectGardenCycleEvidence(garden,132).live[0].state,'GROWING');
 assert.equal(projectGardenCycleEvidence(garden,ripe).live[0].state,'HARVEST_READY');
 assert.equal(projectGardenCycleEvidence(garden,ripe).completedCycles,0);
});

test('an entirely retained four-stage crop remains proven after unrelated older archive',()=>{
 const records=[rec('PLANTED',100),rec('TENDED',131),
  rec('PICKED',ripe,undefined,'tim',4),rec('STORED',ripe+45,undefined,'lea',4)];
 const proof=projectGardenCycleEvidence(fixture(records,{
  archived:{count:400,lastMinute:99}}),ripe+45);
 assert.equal(proof.historyComplete,false,'older records are still not reconstructed');
 assert.equal(proof.archivedRecords,400);
 assert.equal(proof.completedCycles,1,'all four retained receipts prove this crop independently');
 assert.equal(proof.cycles[0].storedAt,ripe+45);
});

test('two crops on a plot cannot overlap while the first harvest is undelivered',()=>{
 const records=[rec('PLANTED',100),rec('TENDED',131),
  rec('PICKED',ripe,undefined,'tim',4),rec('PLANTED',ripe+1)];
 assert.throws(()=>projectGardenCycleEvidence(fixture(records),ripe+1),
  /OVERLAPPING_GARDEN_CYCLES/);
});

test('replayed garden records require unique nonempty receipt IDs',()=>{
 const records=[rec('PLANTED',100),rec('TENDED',131)];
 assert.throws(()=>projectGardenCycleEvidence(fixture([
  records[0],{...records[1],id:records[0].id}]),200),
  /INVALID_GARDEN_EVIDENCE_RECEIPT/);
 assert.throws(()=>projectGardenCycleEvidence(fixture([
  {...records[0],id:''}]),200),/INVALID_GARDEN_EVIDENCE_RECEIPT/);
});
