import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentGoals} from './resident-goals.mjs';
import {planResidentGoalPilot} from './resident-goal-pilot.mjs';

const actor={id:'lea',hunger:72,bladder:25,hygiene:90,traits:{curiosity:5}};
const offers=(kinds=['PANTRY'])=>{
 const choices=kinds.map(kind=>({id:`${kind}:lea`,personId:'lea',kind,sourceId:'resident',worldVersion:30}));
 const opportunities={contractVersion:1,personId:'lea',simMinute:500,worldVersion:30,pendingIntent:null,choices};
 return {...opportunities,goalProjection:projectResidentGoals({actor,opportunities,simMinute:500})};
};
const plan=(overrides={})=>planResidentGoalPilot({actor,opportunities:offers(),simMinute:500,...overrides});

test('personal nourishment becomes a bounded existing PANTRY chain, with no world command',()=>{
 const view=offers();const before=structuredClone(view);
 const p=plan({opportunities:view});
 assert.equal(p.status,'PROPOSED');
 assert.equal(p.proposal.kind,'PANTRY');
 assert.deepEqual(p.proposal.steps,['REACH_KNOWN_KITCHEN','TAKE_AVAILABLE_FOOD','EAT_OWNED_FOOD']);
 assert.equal(p.proposal.intent.traceId,'goalpilot_lea_500_30');
 assert.equal(p.proposal.actionId,'PANTRY:lea');
 assert.deepEqual(view,before,'planning must not mutate current offers');
 assert.ok(!('action' in p.proposal),'world commands remain with authorized executor');
});

test('owned food is preferred over visiting the fridge',()=>{
 const p=plan({opportunities:offers(['PANTRY','EAT'])});
 assert.equal(p.status,'PROPOSED');
 assert.equal(p.proposal.kind,'EAT');
 assert.deepEqual(p.proposal.steps,['VERIFY_OWNED_FOOD','EAT_OWNED_FOOD']);
});

test('urgent care and an existing intention take precedence',()=>{
 const care=plan({actor:{...actor,bladder:93}});
 assert.equal(care.status,'CARE_HAS_PRIORITY');
 const pending=offers();pending.pendingIntent={kind:'PANTRY',stage:'ACTIVE'};
 assert.equal(plan({opportunities:pending}).status,'INTENT_ALREADY_PENDING');
 assert.equal(plan({actor:{...actor,hunger:30}}).status,'NO_FOOD_NEED');
});

test('a hungry person without reachable food gets NO plan, never imaginary supply',()=>{
 const none=offers([]);
 const hungry={...actor,hunger:95};
 none.goalProjection=projectResidentGoals({actor:hungry,opportunities:none,simMinute:500});
 const p=plan({actor:hungry,opportunities:none});
 assert.equal(p.status,'NO_FEASIBLE_FOOD_ACTION');
 assert.equal(p.proposal,null);
 assert.equal(none.goalProjection.goals[0].status,'UNMET');
});

test('recent unsuccessful food goal cools down only its actor',()=>{
 const failed={personId:'lea',kind:'PANTRY',stage:'FAILED',updatedAt:490};
 assert.equal(plan({recentOutcomes:[failed]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({recentOutcomes:[{...failed,personId:'mia'}]}).status,'PROPOSED');
 assert.equal(plan({recentOutcomes:[{...failed,updatedAt:440}]}).status,'PROPOSED');
 assert.equal(plan({recentOutcomes:[{...failed,stage:'CONFIRMED'}]}).status,'PROPOSED');
});

test('stale version and foreign actor action are rejected, not registered',()=>{
 const foreign=offers();foreign.choices[0].personId='tim';
 assert.throws(()=>plan({opportunities:foreign}),/CROSS_ACTOR_GOAL_PILOT_ACTION/);
 const stale=offers();stale.goalProjection.worldVersion=29;
 assert.throws(()=>plan({opportunities:stale}),/INVALID_GOAL_PILOT_CONTEXT/);
 const wrong={...actor,id:'mia'};
 assert.throws(()=>plan({actor:wrong}),/INVALID_GOAL_PILOT_CONTEXT/);
});

test('specialist or invented actions cannot enter the food executor',()=>{
 const view=offers();view.choices[0].sourceId='construction';
 assert.equal(plan({opportunities:view}).status,'NO_FEASIBLE_FOOD_ACTION');
 const also=offers();also.goalProjection.goals.find(g=>g.goalId==='NOURISH').actionIds=['INVENTED:lea'];
 assert.equal(plan({opportunities:also}).status,'NO_FEASIBLE_FOOD_ACTION');
});

test('a missing pantry item only cools down that food, not a fresh alternative',()=>{
 const view=offers();view.choices[0].food='apple';
 const failure={personId:'lea',kind:'PANTRY',food:'bread',stage:'INVALIDATED',reason:'PANTRY_EMPTY',updatedAt:499};
 assert.equal(plan({opportunities:view,recentOutcomes:[failure]}).status,'PROPOSED');
 assert.equal(plan({opportunities:view,recentOutcomes:[{...failure,food:'apple'}]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view,recentOutcomes:[{...failure,reason:'PANTRY_UNREACHABLE'}]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view,recentOutcomes:[failure,{...failure,food:'apple'}]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view,recentOutcomes:[failure],actor:{...actor,bladder:95}}).status,'CARE_HAS_PRIORITY');
 assert.equal(plan({recentOutcomes:[failure]}).status,'RECENT_FOOD_FAILURE','no bypass for unspecified food');
});

test('a stale food source does not block a feasible replacement, but other failures still cool down',()=>{
 const view=(kind,food)=>{const v=offers([kind]);v.choices[0].food=food;return v;};
 const stale=(kind,reason)=>({personId:'lea',kind,food:'bread',stage:'INVALIDATED',reason,updatedAt:499});
 const gone=stale('EAT','OWNED_FOOD_GONE'),superseded=stale('PANTRY','PANTRY_SUPERSEDED_BY_OWNED_FOOD');
 assert.equal(plan({opportunities:view('PANTRY','bread'),recentOutcomes:[gone]}).status,'PROPOSED');
 assert.equal(plan({opportunities:view('EAT','apple'),recentOutcomes:[gone]}).status,'PROPOSED');
 assert.equal(plan({opportunities:view('EAT','bread'),recentOutcomes:[gone]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view('EAT','apple'),recentOutcomes:[superseded]}).status,'PROPOSED');
 assert.equal(plan({opportunities:view('PANTRY','apple'),recentOutcomes:[superseded]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view('EAT','apple'),recentOutcomes:[superseded,{...gone,stage:'FAILED'}]}).status,'RECENT_FOOD_FAILURE');
 assert.equal(plan({opportunities:view('EAT','apple'),recentOutcomes:[superseded],actor:{...actor,bladder:95}}).status,'CARE_HAS_PRIORITY');
});
