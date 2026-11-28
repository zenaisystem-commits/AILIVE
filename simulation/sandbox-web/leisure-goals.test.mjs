import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentGoals} from './resident-goals.mjs';
import {planResidentGoalPilot,chooseResidentGoalPilot} from './resident-goal-pilot.mjs';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {accrueDomainNeeds} from '../dist/core/domain-recovery.js';
import {prepareCognitionAction} from '../dist/core/domain-cognition.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {readySocialDialogue} from './cognition-bridge.mjs';
const actor={id:'nora',hunger:30,bladder:20,hygiene:90,energy:55,social:30,traits:{quietPreference:7,disclosure:7}};
const view=(a=actor,eligible=true)=>{const v={personId:a.id,worldVersion:100,simMinute:600,pendingIntent:null,choices:[{id:'REST:nora',personId:a.id,worldVersion:100,sourceId:'resident',kind:'REST',leisureEligible:eligible},{id:'SOCIAL:nora:tim',personId:a.id,worldVersion:100,sourceId:'resident',kind:'SOCIAL',partnerId:'tim',leisureEligible:eligible}]};return {...v,goalProjection:projectResidentGoals({actor:a,opportunities:v,simMinute:600})};};
const plan=(goalId,opts={})=>planResidentGoalPilot({actor,simMinute:600,opportunities:view(),includeLeisure:true,goalId,...opts});
test('leisure requires explicit opt-in and actor-scoped eligible offer; never synthesizes a command',()=>{
 assert.throws(()=>plan('RECOVER',{includeLeisure:false}),/INVALID_GOAL_PILOT_CONTEXT/);
 assert.equal(plan('RECOVER',{opportunities:view(actor,false)}).status,'NO_LEISURE_OPPORTUNITY');
 const rest=plan('RECOVER');assert.equal(rest.proposal.kind,'REST');assert.match(rest.proposal.intent.traceId,/^goalpilot_leisure_rest_/);assert.ok(!('action' in rest.proposal));
 const social=plan('CONNECT');assert.equal(social.proposal.intent.partnerId,'tim');assert.match(social.proposal.intent.traceId,/^goalpilot_leisure_social_/);
 assert.equal(chooseResidentGoalPilot({actor,simMinute:600,opportunities:view()},{includeExploration:true}).status,'NO_VIABLE_GOAL');
 assert.equal(chooseResidentGoalPilot({actor,simMinute:600,opportunities:view()},{includeExploration:true,includeLeisure:true}).status,'PROPOSED');
});
test('acute needs and own recent outcome gate both leisure goals; another resident does not',()=>{
 for(const goal of ['RECOVER','CONNECT']){
  assert.equal(plan(goal,{actor:{...actor,bladder:90}}).status,'CARE_HAS_PRIORITY');
  assert.equal(plan(goal,{actor:{...actor,hunger:90}}).status,'FOOD_HAS_PRIORITY');
 }
 const r={kind:'REST',stage:'CONFIRMED',updatedAt:500,personId:'nora'};
 assert.equal(plan('RECOVER',{recentOutcomes:[r]}).status,'RECENT_LEISURE');
 assert.equal(plan('RECOVER',{recentOutcomes:[{...r,personId:'tim'}]}).status,'PROPOSED');
});
function fixture(kind='REST'){
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,4,'P07',3));
 s.simMinute=600;s.version=100;
 const bed=s.localSpace.config.autonomy.landmarks.find(x=>x.id==='home-bed-nora');
 s.localSpace.positions.nora={contextId:bed.contextId,tile:{x:bed.x,y:bed.y},goal:null};s.people.nora.contextId=bed.contextId;
 s.scheduler.agents.nora={personId:'nora',decisions:0,activity:'WAIT',transit:null,contextId:bed.contextId,needs:{energy:55,social:40,stress:35},updatedAt:600};
 const intent={traceId:`goalpilot_leisure_${kind.toLowerCase()}_nora_599_90`,personId:'nora',kind,stage:'REGISTERED',target:null,partnerId:kind==='SOCIAL'?'tim':null,food:null,reason:null,evidenceVersion:null,simMinute:599,updatedAt:599,createdVersion:90,lifeSeenAt:0,gardenSeenAt:0,workSeenAt:0};
 s.cognition={schemaVersion:1,intentLedger:{pending:{nora:intent},recent:[],counters:{registered:1,confirmed:0,failed:0,expired:0,cancelled:0,invalidated:0}}};
 return {s,intent};
}
function advance(f,stage,reason){const {traceId,personId,kind,target,partnerId,food}=f.intent;return prepareCognitionAction(f.s,{type:'COGNITION_INTENT',actorId:'world',change:{traceId,personId,kind,target,partnerId,food,stage,reason,evidenceVersion:f.s.version}}).payload.entry;}
function step(f,stage,reason){const entry=advance(f,stage,reason);f.intent=entry;f.s.cognition.intentLedger.pending.nora=entry;return entry;}
test('rest requires actual own protected rest, contiguous 30 minutes and an energy gain',()=>{
 const f=fixture();
 assert.throws(()=>advance(f,'CONFIRMED','ARRIVAL_VERIFIED'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 step(f,'ACTIVE','LEISURE_REST_V1_55_0');
 assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V1_55_1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 f.s.simMinute++;assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V1_54_1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 for(let i=1;i<30;i++){f.s.simMinute=600+i;step(f,'ACTIVE',`LEISURE_REST_V1_55_${i}`);}
 f.s.simMinute=630;assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 f.s.scheduler.agents.nora.needs.energy=59;assert.equal(advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V1').stage,'CONFIRMED');
 f.s.localSpace.positions.nora.goal={x:1,y:1};assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
});
test('rest fails away from the owned bed, at night or if urgent care takes priority',()=>{
 for(const change of [f=>{f.s.localSpace.positions.nora.tile={x:1,y:1};},f=>{f.s.simMinute=1400;},f=>{f.s.scheduler.agents.nora.needs.energy=90;}]){const f=fixture();change(f);assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V1_55_0'),/COGNITION_LEISURE_EVIDENCE_DENIED/);}
});
test('social confirmation requires the exact canonically completed own contact; invitation or unrelated contact is not success',()=>{
 const f=fixture('SOCIAL');const r={id:f.intent.traceId,initiatorId:'nora',recipientId:'tim',invitedAt:600,status:'INVITED'};f.s.socialContacts.records[r.id]=r;
 assert.throws(()=>advance(f,'CONFIRMED','LEISURE_CONTACT_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 step(f,'ACTIVE','LEISURE_CONTACT_STARTED_V1');
 for(const status of ['INVITED','ACCEPTED','DECLINED','INTERRUPTED']){r.status=status;assert.throws(()=>advance(f,'CONFIRMED','LEISURE_CONTACT_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);}
 r.status='COMPLETED';r.recipientId='lea';assert.throws(()=>advance(f,'CONFIRMED','LEISURE_CONTACT_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 r.recipientId='tim';assert.equal(advance(f,'CONFIRMED','LEISURE_CONTACT_COMPLETED_V1').stage,'CONFIRMED');
 assert.equal(readySocialDialogue({frame:()=>({residents:[]}),cognitionState:()=>f.s.cognition}),null);
 // Even an explicit speech submission cannot use the separate contact trace as a dialogue session.
 const n=f.s.localSpace.positions.nora;f.s.localSpace.positions.tim={...n,tile:{x:n.tile.x+1,y:n.tile.y}};
 const turn={sessionTraceId:r.id,traceId:'test-speech-0001',speakerId:'nora',listenerId:'tim',text:'Hallo Tim',provider:'gemini',model:'test',promptHash:'a'.repeat(64),responseHash:'b'.repeat(64),inputTokens:1,outputTokens:1};
 assert.throws(()=>prepareCognitionAction(f.s,{type:'COGNITION_SPEAK',actorId:'world',turn}),/COGNITION_SPEECH_DENIED/);
});

test('V2 waits for a delayed canonical accrual, never fabricates energy, and preserves V1',()=>{
 const f=fixture();step(f,'ACTIVE','LEISURE_REST_V2_55_0');
 for(let i=1;i<30;i++){f.s.simMinute=600+i;step(f,'ACTIVE',`LEISURE_REST_V2_55_${i}`);}
 f.s.simMinute=630;
 assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V1_55_30'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 step(f,'ACTIVE','LEISURE_REST_V2_55_30');
 f.s.simMinute=631;f.s.scheduler.agents.nora.updatedAt=630;
 assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V2_55_31'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 f.s.scheduler.agents.nora.updatedAt=600;
 accrueDomainNeeds(f.s,'nora',f.s.scheduler.agents.nora,631);
 assert.equal(f.s.scheduler.agents.nora.needs.energy,59);
 assert.equal(advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2').stage,'CONFIRMED');
 assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 f.s.localSpace.positions.nora.goal={x:1,y:1};assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
});
test('V2 cannot extend beyond 42 protected minutes or skip an observation',()=>{
 const f=fixture();step(f,'ACTIVE','LEISURE_REST_V2_55_0');
 f.s.simMinute=602;assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V2_55_1'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 for(let i=1;i<42;i++){f.s.simMinute=600+i;step(f,'ACTIVE',`LEISURE_REST_V2_55_${i}`);}
 f.s.simMinute=642;assert.throws(()=>advance(f,'ACTIVE','LEISURE_REST_V2_55_42'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
 f.s.scheduler.agents.nora.needs.energy=59;assert.equal(advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2').stage,'CONFIRMED');
 f.s.simMinute=643;assert.throws(()=>advance(f,'CONFIRMED','LEISURE_REST_COMPLETED_V2'),/COGNITION_LEISURE_EVIDENCE_DENIED/);
});
