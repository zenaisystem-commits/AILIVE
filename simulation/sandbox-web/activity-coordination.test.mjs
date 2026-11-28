import test from 'node:test';
import assert from 'node:assert/strict';
import {shortStudyReserved,reservedStudyActors,studyStartAllowed} from './activity-coordination.mjs';
import {summarizeMovement} from '../scripts/movement-audit.mjs';
const target={x:10,y:20},actor={id:'nora',localTile:target,localGoal:null,transit:null};
const intent={personId:'nora',kind:'STUDY',stage:'ACTIVE',reason:'STUDY_MINUTE_1_V1',updatedAt:500,target};
test('short activity reservation is actor-scoped, fresh, stationary and physically present',()=>{
 assert.equal(shortStudyReserved(intent,actor,500),true);
 assert.equal(shortStudyReserved(intent,actor,501),true);
 for(const t of [499,502])assert.equal(shortStudyReserved(intent,actor,t),false);
 for(const i of [{...intent,personId:'tim'},{...intent,kind:'ROAM'},{...intent,stage:'REGISTERED'},{...intent,reason:'MOVE_REQUESTED'},{...intent,updatedAt:null}])assert.equal(shortStudyReserved(i,actor,500),false);
 for(const a of [{...actor,localTile:null},{...actor,localGoal:{x:8,y:20}},{...actor,transit:true},{...actor,localTile:{x:11,y:20}}])assert.equal(shortStudyReserved(intent,a,500),false);
 const world={frame:()=>({simMinute:501,residents:[actor,{...actor,id:'tim'}]}),cognitionState:()=>({intentLedger:{pending:{nora:intent,tim:intent}}})};
 assert.deepEqual(reservedStudyActors(world),['nora']);
});
test('host preflight honors all existing canonical blocks including preventive care and protected rest',()=>{
 for(const reason of [null,'CARE','REST','FOOD','BUSY',undefined]){
  const world={constructionWorkerBlock:id=>{assert.equal(id,'nora');return reason;}};
  assert.equal(studyStartAllowed(world,'nora'),reason===null);
 }
});
test('movement attribution uses committed event sequence, not a guessed destination or identical command prefix',()=>{
 const goal=(seq,id,key='supply-auto-nora-10')=>({seq,simMinute:500,type:'LocalMoveRequestedV2',causationId:key,payload:{personId:id,to:target}});
 const events=[goal(11,'nora'),goal(12,'tim'),{seq:13,type:'LocalPositionAdvancedV2',payload:{personId:'nora',outcome:'MOVED'}},{seq:14,type:'LocalPositionAdvancedV2',payload:{personId:'nora',outcome:'WAIT_BLOCKED'}},{seq:15,type:'LocalPositionAdvancedV2',payload:{personId:'tim',outcome:'ARRIVED'}},goal(16,'nora','care-auto-nora-10')];
 const failure=(version)=>({traceId:'x',personId:'nora',version,reason:'STUDY_INTERRUPTED',actor:{goal:target}});
 const result=summarizeMovement(events,[{start:11,end:11}],[failure(11),failure(16),{...failure(10),traceId:'unknown'}]);
 assert.equal(result.counts.PROPERTY_ERRAND.requests,1);assert.equal(result.counts.PROPERTY_ERRAND.steps,1);assert.equal(result.counts.PROPERTY_ERRAND.blocked,1);
 assert.equal(result.counts.HOUSE_SUPPLY.arrivals,1);assert.equal(result.abortLinks[0].route.source,'PROPERTY_ERRAND');assert.equal(result.abortLinks[1].route.source,'CARE');assert.equal(result.abortLinks[2].route,null);
});

test('perception approach is independently attributed and superseded routes are counted',()=>{
 const goal={x:7,y:8};
 const events=[{seq:1,type:'LocalMoveRequestedV2',simMinute:500,causationId:'care-auto-1',payload:{personId:'nora',to:target}},
 {seq:2,type:'LocalPerceptionEvaluatedV2',simMinute:501,causationId:'scheduler-task-4',payload:{personId:'nora',choice:'IGNORE',target:goal}},
 {seq:3,type:'LocalPerceptionEvaluatedV2',simMinute:502,causationId:'scheduler-task-5',payload:{personId:'nora',choice:'APPROACH',target:goal}},
 {seq:4,type:'LocalPositionAdvancedV2',payload:{personId:'nora',outcome:'MOVED'}}];
 const failure={traceId:'nora-study',personId:'nora',version:4,reason:'STUDY_INTERRUPTED',actor:{goal}};
 const result=summarizeMovement(events,[],[failure]);
 assert.equal(result.schemaVersion,2);
 assert.equal(result.routes.length,2);assert.equal(result.counts.CARE.superseded,1);
 assert.equal(result.counts.PERCEPTION_APPROACH.requests,1);assert.equal(result.counts.PERCEPTION_APPROACH.steps,1);
 assert.equal(result.abortLinks[0].route.seq,3);assert.equal(result.abortLinks[0].route.source,'PERCEPTION_APPROACH');
});

test('a fresh V2 rest protects only its own stationary resident from optional peer approaches',async()=>{
 const {restObservationReserved}=await import('./activity-coordination.mjs');
 const rest={personId:'nora',kind:'REST',stage:'ACTIVE',traceId:'goalpilot_leisure_rest_nora_480_55',reason:'LEISURE_REST_V2_55_30',updatedAt:500};
 assert.equal(restObservationReserved(rest,actor,501),true);
 for(const i of [{...rest,personId:'tim'},{...rest,reason:'LEISURE_REST_V1_55_29'},{...rest,reason:'MOVE_REQUESTED'},{...rest,stage:'REGISTERED'}])assert.equal(restObservationReserved(i,actor,501),false);
 assert.equal(restObservationReserved(rest,actor,502),false);
 assert.equal(restObservationReserved(rest,{...actor,localGoal:target},501),false);
});

test('own rest arrival and fresh recovery share the personal reservation projection',async()=>{
 const {restCommitmentReserved,reservedPersonalActors}=await import('./activity-coordination.mjs');
 const rest={personId:'nora',kind:'REST',stage:'ACTIVE',traceId:'goalpilot_leisure_rest_nora_480_55',reason:'MOVE_REQUESTED',simMinute:480,updatedAt:480};
 const audit={rest:'DAY_RECOVERY',energy:56,task:null,care:null,action:false,contact:false};
 assert.equal(restCommitmentReserved(rest,actor,500,audit),true);
 for(const a of [{...audit,rest:null},{...audit,task:'WATER'},{...audit,care:{}},{...audit,action:true},{...audit,contact:true},{...audit,energy:68}])assert.equal(restCommitmentReserved(rest,actor,500,a),false);
 assert.equal(restCommitmentReserved(rest,{...actor,localGoal:target},500,audit),false);
 assert.equal(restCommitmentReserved(rest,actor,571,audit),false);
 const w={frame:()=>({simMinute:500,residents:[actor,{...actor,id:'tim'}]}),cognitionState:()=>({intentLedger:{pending:{nora:rest}}}),activityAuditState:()=>({actors:{nora:audit}})};
 assert.deepEqual(reservedPersonalActors(w),[]);
 assert.deepEqual(reservedPersonalActors(w,{includeRest:true}),['nora']);
 assert.deepEqual(reservedPersonalActors(w,{includeRest:true,eligible:()=>false}),[]);
});

test('GOODLIFE arrival protection is opt-in, exact, bounded, and never bypasses care',async()=>{
 const {studyArrivalReserved,reservedPersonalActors}=await import('./activity-coordination.mjs');
 const arrived={...intent,traceId:'goalpilot_nora_480_55',reason:'MOVE_REQUESTED',simMinute:480,updatedAt:481};
 assert.equal(studyArrivalReserved(arrived,actor,500),true);
 for(const i of [{...arrived,traceId:'other'},{...arrived,personId:'tim'},{...arrived,stage:'REGISTERED'},{...arrived,updatedAt:501},{...arrived,reason:'STUDY_INTERRUPTED'}])assert.equal(studyArrivalReserved(i,actor,500),false);
 assert.equal(studyArrivalReserved(arrived,actor,511),false);
 assert.equal(studyArrivalReserved(arrived,{...actor,localGoal:target},500),false);
 assert.equal(studyArrivalReserved(arrived,{...actor,localTile:{x:11,y:20}},500),false);
 let block=null;
 const w={frame:()=>({simMinute:500,residents:[actor]}),cognitionState:()=>({intentLedger:{pending:{nora:arrived}}}),constructionWorkerBlock:()=>block};
 assert.deepEqual(reservedPersonalActors(w),[]);
 assert.deepEqual(reservedPersonalActors(w,{includeStudyArrival:true}),['nora']);
 assert.deepEqual(reservedPersonalActors(w,{includeStudyArrival:true,eligible:()=>false}),[]);
 block='CARE';assert.deepEqual(reservedPersonalActors(w,{includeStudyArrival:true}),[]);
});
