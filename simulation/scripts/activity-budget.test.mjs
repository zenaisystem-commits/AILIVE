import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyMinute,createActivityBudget,CATEGORIES} from './activity-budget.mjs';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {IntentQueue} from '../sandbox-web/cognition-bridge.mjs';
const actor={activity:'WAIT',contextId:'home',tile:{x:1,y:1},goal:null,transit:false};
const sample=(minute,actors)=>({minute,version:minute,actors});
test('exclusive categories: motion, blocked route, actual care, reservations, rest and unknown wait',()=>{
 const cases=[
  [{...actor,goal:{x:3,y:1}},{...actor,tile:{x:2,y:1}},'TRAVEL'],
  [{...actor,goal:{x:3,y:1}},actor,'WAIT_ROUTE'],
  [{...actor,care:{phase:'RESERVED'}},actor,'WAIT_CARE'],
  [{...actor,care:{phase:'IN_USE'}},actor,'CARE'],
  [{...actor,rest:'REST_WINDOW'},actor,'REST_WINDOW'],
  [{...actor,rest:'DAY_RECOVERY'},actor,'DAY_RECOVERY'],
  [{...actor,task:'PRACTICE'},actor,'PRACTICE'],
  [{...actor,task:'WATER'},actor,'SUPPLY'],
  [{...actor,task:'GARDEN'},actor,'GARDEN'],
  [{...actor,task:'PAID_WORK'},actor,'WORK'],
  [{...actor,contact:true},actor,'SOCIAL_COMMITMENT'],
  [{...actor,intent:{kind:'STUDY',stage:'ACTIVE',reason:'STUDY_MINUTE_1_V1'}},actor,'STUDY'],
  [{...actor,intent:{kind:'STUDY',stage:'REGISTERED'}},actor,'WAIT_INTENT'],
  [actor,actor,'WAIT_UNKNOWN'],[null,actor,'UNKNOWN']];
 for(const [a,b,want] of cases)assert.equal(classifyMinute(a,b),want);
});
test('minute budget is contiguous, exclusive, actor scoped and reconstructable',()=>{
 const b=createActivityBudget(sample(480,{a:actor,b:actor}),['a','b']);
 b.observe(sample(481,{a:actor,b:actor}));b.observe(sample(482,{a:actor,b:{...actor,tile:{x:2,y:1}}}));
 b.observe(sample(483,{a:actor,b:{...actor,tile:{x:2,y:1}}}));
 assert.throws(()=>b.observe(sample(485,{})),/NONCONTIGUOUS/);
 const r=b.report();assert.equal(r.minutes,3);
 assert.deepEqual(r.actors.a.segments,[{category:'WAIT_UNKNOWN',startMinute:480,endMinute:483}]);
 assert.equal(r.actors.b.counts.TRAVEL,1);assert.equal(r.actors.b.counts.WAIT_UNKNOWN,2);
 for(const a of Object.values(r.actors)){assert.equal(Object.values(a.counts).reduce((x,y)=>x+y,0),3);assert.deepEqual(Object.keys(a.counts),CATEGORIES);}
 r.actors.a.counts.WAIT_UNKNOWN=99;assert.equal(b.report().actors.a.counts.WAIT_UNKNOWN,3);
});
test('audit snapshots and buffer are read-only, opt-in and do not change canonical replay',{timeout:30000},async()=>{
 const opts={port:0,databaseFile:':memory:',seed:17,layoutRevision:'P07',memoryRuleVersion:4,goalPilotPersonIds:['nora'],goalPilotGoalId:'OPEN_CURIOUS'};
 const a=createSandboxServer(opts),b=createSandboxServer({...opts,auditStudy:true});
 try{
  for(let i=0;i<10;i++){const before=b.world.frame();const snapshot=b.world.activityAuditState();assert.equal(snapshot.minute,before.simMinute);assert.equal(Object.keys(snapshot.actors).length,6);snapshot.actors.nora.activity='fake';
   const evidence=b.world.studyAuditState({personId:'nora',kind:'STUDY',studyObjectId:'house-workbench',target:{x:1,y:1}});
   assert.equal(evidence.constructionBlock,b.world.constructionWorkerBlock('nora'));assert.deepEqual(b.world.frame(),before);
   a.advance(1);b.advance(1);b.intents.drainStudyFailures();}
  assert.deepEqual(a.world.verify(),b.world.verify());assert.deepEqual(a.world.frame(),b.world.frame());
 }finally{await a.stop();await b.stop();}
});
test('failure diagnostic captures prior canonical context, not later state; overflow explicit',()=>{
 const intent={traceId:'goalpilot_nora_123',personId:'nora',kind:'STUDY',stage:'ACTIVE',reason:'MOVE_REQUESTED',target:{x:1,y:2}};
 let pending={nora:intent};let v=12;
 const world={cognitionState:()=>({intentLedger:{pending,recent:[]}}),frame:()=>({worldVersion:v}),studyAuditState:()=>({version:v,constructionBlock:'CARE'}),cognitionControl:()=>{pending={};v++;}};
 const q=new IntentQueue({auditStudy:true});q.bind(world);q.settle(intent,'CANCELLED','STUDY_EVIDENCE_UNAVAILABLE');
 assert.deepEqual(q.drainStudyFailures(),{records:[{traceId:intent.traceId,personId:'nora',stage:'CANCELLED',reason:'STUDY_EVIDENCE_UNAVAILABLE',version:12,constructionBlock:'CARE'}],dropped:0});
 assert.deepEqual(q.drainStudyFailures(),{records:[],dropped:0});
 for(let i=0;i<513;i++)q.appendStudyFailure({i});const r=q.drainStudyFailures();assert.equal(r.records.length,512);assert.equal(r.dropped,1);
 const off=new IntentQueue();off.bind(world);assert.equal(off.captureStudyFailure(intent,'FAILED','X'),null);
});

test('offline baseline comparison rejects changed hashes, duplicate time and missing abort evidence',async()=>{
 const {compareActivityAudit}=await import('./compare-activity-audit.mjs');
 const initial=sample(480,{nora:actor});const b=createActivityBudget(initial,['nora']);b.observe(sample(481,{nora:actor}));
 const baseline={seed:17,mode:'open-curious',minutes:1,configuration:{},proof:{stateHash:'a'},outcomes:[{personId:'nora',kind:'STUDY',stage:'CANCELLED',reason:'STUDY_INTERRUPTED',minute:481,objectId:'house-pantry'}]};
 const after={...structuredClone(baseline),initial,final:sample(481,{nora:actor}),timeBudget:b.report(),restarted:true,studyFailuresDropped:0,studyFailures:[{...baseline.outcomes[0]}]};
 assert.equal(compareActivityAudit(baseline,after).status,'PASS');
 const changed=structuredClone(after);changed.proof.stateHash='b';assert.throws(()=>compareActivityAudit(baseline,changed));
 const duplicate=structuredClone(after);duplicate.timeBudget.actors.nora.segments.push({...duplicate.timeBudget.actors.nora.segments[0]});assert.throws(()=>compareActivityAudit(baseline,duplicate));
 const missing=structuredClone(after);missing.studyFailures=[];assert.throws(()=>compareActivityAudit(baseline,missing),/missing STUDY audit/);
});
