import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {nextLocalPlan,nextLocalStep,applyLocalChange} from '../dist/core/domain-local-space.js';
import {makeHouseSeed,WORLD_ID} from './house-fixture.mjs';
import {selectCanonicalHouseSeed} from './house-seed-compat.mjs';
import {createLivingCore} from '../index.mjs';

function makePlanState(version=4){
 const s=initialDomainState(makeHouseSeed(17,'everyday',version));
 s.simMinute=500;
 s.scheduler.enabled=true;
 for(const id of Object.keys(s.people))s.scheduler.agents[id]={personId:id,contextId:s.people[id].contextId,activity:'WAIT',
  transit:null,needs:{energy:90,social:90,stress:10},updatedAt:500,decisions:0};
 s.scheduler.nextTaskId=102;
 s.queue=[{id:101,personId:'nora',at:500,priority:4,kind:'LOCAL_PLAN'}];
 return s;
}

test('V4 remembers a blocked destination from an actual failed local step',()=>{
 const s=makePlanState();
 const target={...s.localSpace.positions.mia.tile};
 s.localSpace.positions.nora.goal={...target,blockedSteps:7};
 s.queue=[{id:101,personId:'nora',at:501,priority:1,kind:'LOCAL_STEP'}];
 const e=nextLocalStep(s);
 assert.equal(e.payload.outcome,'ABORT_BLOCKED');
 assert.equal(e.payload.blocked.reason,'PRIVATE');
 applyLocalChange(s,e.type,e.payload);
 assert.deepEqual(s.localSpace.navigationFailures.nora,[{target,reason:'PRIVATE',at:501,expiresAt:546}]);
 assert.equal(s.localSpace.positions.nora.goal,null);
});

test('V4 tries a different reachable activity and cools down failed destination',()=>{
 const s=makePlanState();
 const first=nextLocalPlan(s);
 assert.equal(first.payload.choice,'MOVE');
 const target=first.payload.target;
 s.localSpace.navigationFailures.nora=[{target,reason:'AGENT',at:499,expiresAt:544}];
 const retry=nextLocalPlan(s);
 assert.equal(retry.payload.choice,'MOVE');
 assert.notDeepEqual(retry.payload.target,target,'Avoid repeatedly selecting an aborting destination');
 assert.deepEqual(retry.payload.recovery,{decision:'TRY_ALTERNATIVE',failedTarget:target,
  blockedReason:'AGENT',failedAt:499,expiresAt:544});
 assert.deepEqual(s.localSpace.navigationFailures.nora[0].target,target,'Planning is read-only');
 s.queue[0].at=544;s.simMinute=544;
 const later=nextLocalPlan(s);
 assert.deepEqual(later.payload.target,target,'A temporary block expires; destinations are not permanently banned');
 assert.equal(later.payload.recovery,undefined,'Expired failures are not presented as active problems');
});

test('V3 retains historical behavior and does not create recovery state',()=>{
 const s=makePlanState(3);
 assert.equal(s.localSpace.navigationFailures,undefined);
 const first=nextLocalPlan(s);
 assert.equal(first.payload.choice,'MOVE');
 assert.deepEqual(nextLocalPlan(s).payload.target,first.payload.target);
});

test('saved navigation V3 and V2 seeds are selected verbatim; V4 is only for new worlds',()=>{
 for(const version of [2,3]){
  const dir=mkdtempSync(join(tmpdir(),`alw-recovery-v${version}-`));
  const file=join(dir,'world.sqlite');
  let core;
  try{
   core=createLivingCore({databaseFile:file,exclusiveWorldId:WORLD_ID});
   const previous=makeHouseSeed(17,'everyday',version);
   core.createWorld(previous);
   assert.deepEqual(selectCanonicalHouseSeed(file,17,'everyday'),previous);
  }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
 }
 assert.equal(selectCanonicalHouseSeed(':memory:',17,'everyday').localSpace.houseProfile.navigation.schemaVersion,4);
});
