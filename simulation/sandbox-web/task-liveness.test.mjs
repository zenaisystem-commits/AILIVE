import test from 'node:test';
import assert from 'node:assert/strict';
import {gardenLeaseExpired,projectGardenLiveness} from './task-liveness.mjs';
import {dispatchGarden} from './garden-policy.mjs';
const job={actorId:'lea',plotId:'p',phase:'PLANT',assignedAt:10,observedAt:20,workedMinutes:2,carried:0};
test('partial work lease expires only after 720 minutes without observation; delivery protected',()=>{
 assert.equal(gardenLeaseExpired(job,739),false);
 assert.equal(gardenLeaseExpired(job,740),true);
 assert.equal(gardenLeaseExpired({...job,phase:'DELIVER'},10000),false);
 assert.equal(gardenLeaseExpired({...job,observedAt:null},730),true);
});
function fixture(minute=740){
 const actions=[];
 const garden={advanced:{jobs:[job]},plots:[{id:'p',x:2,y:2}]};
 const frame={simMinute:minute,worldVersion:55,residents:[{id:'lea',localTile:{x:2,y:2},localGoal:null,contextId:'park'}]};
 const world={frame:()=>frame,gardenState:()=>garden,lifeState:()=>({hunger:{lea:95},supply:{task:null}}),careState:()=>({needs:{lea:{bladder:20,hygiene:90}}}),waterState:()=>null,livelihoodState:()=>null,activityAuditState:()=>({actors:{lea:{energy:25,activity:'WAIT',rest:null}}}),npc:()=>({submit:({action})=>actions.push(action)})};
 return {world,actions};
}
test('advanced stale lease is released through canonical action despite hunger, not by changing state',()=>{
 const {world,actions}=fixture();dispatchGarden(world,{}, {allowNewAssignments:false});
 assert.deepEqual(actions,[{type:'GARDEN_RELEASE',actorId:'lea'}]);assert.equal(job.workedMinutes,2);
});
test('normal need interruption retains partially completed job before expiration',()=>{
 const {world,actions}=fixture(739);dispatchGarden(world,{}, {allowNewAssignments:false});assert.deepEqual(actions,[]);
});
test('observer reports canonical age, partial work and concurrent hunger without mutation',()=>{
 const {world,actions}=fixture();const [r]=projectGardenLiveness(world);assert.equal(r.ageMinutes,730);assert.equal(r.unobservedMinutes,720);assert.equal(r.workedMinutes,2);assert.deepEqual(r.blocks,['FOOD']);assert.equal(r.leaseExpired,true);assert.deepEqual(actions,[]);
});

test('physical recovery requirement pauses advanced plot work without losing its credited minutes',()=>{
 const {world,actions}=fixture(30);
 world.lifeState=()=>({hunger:{lea:20},supply:{task:null}});
 world.activityAuditState=()=>({actors:{lea:{energy:20,recoveryRequired:true,activity:'WAIT',rest:null}}});
 dispatchGarden(world,{}, {allowNewAssignments:false});
 assert.deepEqual(actions,[]);assert.equal(job.workedMinutes,2);
 assert.ok(projectGardenLiveness(world)[0].blocks.includes('REST_REQUIRED'));
 world.activityAuditState=()=>({actors:{lea:{energy:72,recoveryRequired:false,activity:'WAIT',rest:null}}});
 dispatchGarden(world,{}, {allowNewAssignments:false});
 assert.deepEqual(actions,[{type:'GARDEN_STEP',actorId:'lea'}]);
});

// DEV68f3b2: real supply projection, not the garden projection.
import {projectSupplyLiveness} from './task-liveness.mjs';
test('supply projection reports phase, cargo and exact milestone ages without mutation',()=>{
 const life={simMinute:750,supply:{task:{actorId:'lea',phase:'COLLECT',food:'bread',quantity:0,startedAt:10,pickedAt:null}}};
 const world={lifeState:()=>life},before=structuredClone(life);
 assert.deepEqual(projectSupplyLiveness(world),{actorId:'lea',phase:'COLLECT',food:'bread',quantity:0,ageMinutes:740,sinceMilestoneMinutes:740});
 assert.deepEqual(life,before);
 life.supply.task={...life.supply.task,phase:'DELIVER',quantity:4,pickedAt:700};
 assert.deepEqual(projectSupplyLiveness(world),{actorId:'lea',phase:'DELIVER',food:'bread',quantity:4,ageMinutes:740,sinceMilestoneMinutes:50});
});
test('absent supply task yields null without fabricating a task',()=>{
 assert.equal(projectSupplyLiveness({lifeState:()=>null}),null);
 assert.equal(projectSupplyLiveness({lifeState:()=>({supply:{task:null}})}),null);
});
