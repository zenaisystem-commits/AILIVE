import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedLifeEvidence} from './integrated-life-evidence.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {alphaHomeOptions,ALPHA_HOME_ID} from '../sandbox-web/alpha-home-profile.mjs';
const actor={activity:'WAIT',contextId:'home',tile:{x:1,y:1},goal:null,transit:false};
const snap=(minute,a=actor,b=actor,version=minute)=>({minute,version,actors:{a,b}});
const diag=(n,a='PENDING_INTENT',b='PLANNER_REACHED')=>({requestedMinutes:n,goalPilotVisits:{[`a:${a}`]:n,[`b:${b}`]:n},goalPilotDecisions:{'b:CONNECT:NO_LEISURE_OPPORTUNITY':n},workshopPilotDecisions:{NO_ELIGIBLE_VOLUNTEER:n},optionalTaskSelections:{NONE:n}});
test('exclusive time and goal visits are separate, unknown wait is not leisure',()=>{
 const e=createIntegratedLifeEvidence(snap(0));e.observe(snap(1,{...actor,tile:{x:2,y:1}},actor));e.drain(diag(1));const r=e.report();assert.equal(r.actors.a.occupation.TRAVEL,1);assert.equal(r.actors.b.occupation.WAIT_UNKNOWN,1);assert.equal(r.actors.a.goalVisits.PENDING_INTENT,1);assert.equal(r.actors.b.goalVisits.PLANNER_REACHED,1);assert.equal(r.goalChecks['b:CONNECT:NO_LEISURE_OPPORTUNITY'],1);
});
test('multiple diagnostic drains are cumulative, zero drain does not duplicate observations',()=>{
 const e=createIntegratedLifeEvidence(snap(0));e.observe(snap(1));e.drain(diag(1));e.observe(snap(2));e.drain(diag(1,'CONTACT_COMMITMENT','RESERVED_BY_WORKSHOP'));e.drain(diag(0));const r=e.report();assert.equal(r.observedMinutes,2);assert.equal(r.actors.a.goalVisits.CONTACT_COMMITMENT,1);assert.equal(r.actors.b.goalVisits.RESERVED_BY_WORKSHOP,1);assert.equal(r.optionalSelections.NONE,2);r.actors.a.occupation.WAIT_UNKNOWN=900;assert.equal(e.report().actors.a.occupation.WAIT_UNKNOWN,2);
});
test('gaps, reversed version and roster changes rejected without observation',()=>{
 const e=createIntegratedLifeEvidence(snap(0));assert.throws(()=>e.observe(snap(2)),/SNAPSHOT_ORDER/);assert.throws(()=>e.observe(snap(1,actor,actor,-1)),/SNAPSHOT_ORDER/);assert.throws(()=>e.observe({minute:1,version:1,actors:{a:actor}}),/SNAPSHOT_ORDER/);assert.equal(e.report().observedMinutes,0);
});
test('missing or invalid visit counts fail closed, incomplete measurement never reported',()=>{
 const e=createIntegratedLifeEvidence(snap(0));e.observe(snap(1));assert.throws(()=>e.report(),/COVERAGE/);assert.throws(()=>e.drain({...diag(1),goalPilotVisits:{'a:PENDING_INTENT':1}}),/GOAL_VISIT_COVERAGE/);assert.throws(()=>e.drain({...diag(1),goalPilotVisits:{'a:FAKE':1,'b:PLANNER_REACHED':1}}),/INVALID_GOAL_VISIT/);assert.throws(()=>e.drain({...diag(1),goalPilotDecisions:{x:-1}}),/INVALID_DIAGNOSTIC_COUNT/);e.drain(diag(1));assert.equal(e.report().dispatcherMinutes,1);
});
test('actual alpha host accounts for every resident once per minute; drain does not write world', {timeout:30000},async()=>{
 const app=createSandboxServer({port:0,databaseFile:':memory:',seed:17,...alphaHomeOptions()});
 try{const e=createIntegratedLifeEvidence(app.world.activityAuditState());for(let i=0;i<5;i++){app.advance(1);e.observe(app.world.activityAuditState());}const proof=app.world.verify();e.drain(app.performanceDiagnostics());e.drain(app.performanceDiagnostics());assert.deepEqual(app.world.verify(),proof);const r=e.report();assert.equal(r.observedMinutes,5);for(const a of Object.values(r.actors)){assert.equal(Object.values(a.occupation).reduce((x,y)=>x+y),5);assert.equal(Object.values(a.goalVisits).reduce((x,y)=>x+y),5);}}finally{await app.stop();}
});
