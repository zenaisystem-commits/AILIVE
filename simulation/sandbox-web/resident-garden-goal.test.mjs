import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentGoals} from './resident-goals.mjs';
import {planResidentGoalPilot} from './resident-goal-pilot.mjs';

const actor={id:'mia',hunger:74,bladder:30,hygiene:80,
 traits:{curiosity:7,persistence:8}};
const create=({phase='PLANT',withChoice=true,sourceId='resident',goalId='CULTIVATE',hunger=74,
 pendingIntent=null,outcomes=[]}={})=>{
 const a={...actor,hunger};
 const choices=withChoice?[{id:'GARDEN:mia',kind:'GARDEN',personId:'mia',sourceId,
  phase,worldVersion:52,description:'Real offered work'}]:[];
 const view={personId:'mia',worldVersion:52,simMinute:520,pendingIntent,choices};
 view.goalProjection=projectResidentGoals({actor:a,opportunities:view,simMinute:520});
 return {actor:a,opportunities:view,simMinute:520,goalId,recentOutcomes:outcomes};
};

test('cultivation goal resolves an existing garden offer, not a new action or plot',()=>{
 const context=create();const initial=structuredClone(context);
 const plan=planResidentGoalPilot(context);
 assert.equal(plan.goalId,'CULTIVATE');
 assert.equal(plan.status,'PROPOSED');
 assert.equal(plan.proposal.kind,'GARDEN');
 assert.equal(plan.proposal.phase,'PLANT');
 assert.deepEqual(plan.proposal.steps,['REACH_REAL_PLOT','WORK_AT_PLOT','VERIFY_PLANTED']);
 assert.deepEqual(plan.proposal.intent,{personId:'mia',kind:'GARDEN',traceId:'goalpilot_mia_520_52'});
 assert.ok(!('plotId' in plan.proposal),'only garden policy chooses an authorized plot');
 assert.deepEqual(context,initial,'planning is strictly read-only');
});

test('phases reuse the same domain executor and unsupported phases fail closed',()=>{
 for(const phase of ['PLANT','TEND','HARVEST','DELIVER','SAVE_SEED']){
  const p=planResidentGoalPilot(create({phase}));
  assert.equal(p.status,'PROPOSED',phase);
  assert.equal(p.proposal.phase,phase);
  assert.equal(p.proposal.steps.at(-1),{
   PLANT:'VERIFY_PLANTED',TEND:'VERIFY_TENDED',HARVEST:'VERIFY_STORED',
   DELIVER:'VERIFY_STORED',SAVE_SEED:'VERIFY_SEED_SAVED'}[phase]);
 }
 assert.equal(planResidentGoalPilot(create({phase:'BUILD_HOUSE'})).status,'UNSUPPORTED_GARDEN_PHASE');
});

test('no offer, foreign domain or invented goal action never becomes a garden task',()=>{
 assert.equal(planResidentGoalPilot(create({withChoice:false})).status,'NO_FEASIBLE_GARDEN_ACTION');
 assert.equal(planResidentGoalPilot(create({sourceId:'trade'})).status,'NO_FEASIBLE_GARDEN_ACTION');
 const context=create();
 context.opportunities.goalProjection.goals.find(g=>g.goalId==='CULTIVATE').actionIds=['FAKE_GARDEN:mia'];
 assert.equal(planResidentGoalPilot(context).status,'NO_FEASIBLE_GARDEN_ACTION');
});

test('critical hunger, urgent care and open tasks stop voluntary gardening',()=>{
 assert.equal(planResidentGoalPilot(create({hunger:80})).status,'FOOD_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot({...create(),actor:{...actor,bladder:90}}).status,'CARE_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot(create({pendingIntent:{kind:'GARDEN',stage:'ACTIVE'}})).status,'INTENT_ALREADY_PENDING');
});

test('own, recent verified garden failures cool down only cultivation',()=>{
 const failure={personId:'mia',kind:'GARDEN',stage:'FAILED',updatedAt:515};
 assert.equal(planResidentGoalPilot(create({outcomes:[failure]})).status,'RECENT_GARDEN_FAILURE');
 assert.equal(planResidentGoalPilot(create({outcomes:[{...failure,personId:'lea'}]})).status,'PROPOSED');
 assert.equal(planResidentGoalPilot(create({outcomes:[{...failure,updatedAt:480}]})).status,'PROPOSED');
 assert.equal(planResidentGoalPilot(create({outcomes:[{...failure,stage:'CONFIRMED'}]})).status,'PROPOSED');
});

test('invalid requested goals and mixed resident offers cannot register',()=>{
 assert.throws(()=>planResidentGoalPilot(create({goalId:'BUILDER'})),/INVALID_GOAL_PILOT_CONTEXT/);
 const context=create();context.opportunities.choices[0].personId='lea';
 assert.throws(()=>planResidentGoalPilot(context),/CROSS_ACTOR_GOAL_PILOT_ACTION/);
});

test('AUTO uses goal priority but cannot choose gardening during critical hunger',async()=>{
 const {chooseResidentGoalPilot}=await import('./resident-goal-pilot.mjs');
 const context=create({hunger:80});
 const result=chooseResidentGoalPilot(context);
 assert.equal(result.status,'NO_VIABLE_GOAL');
 assert.equal(result.proposal,null);
 assert.ok(result.checked.some(x=>x.goalId==='CULTIVATE'&&x.status==='FOOD_HAS_PRIORITY'));
});

test('AUTO selects food first when available, garden after basic need is satisfied',async()=>{
 const {chooseResidentGoalPilot}=await import('./resident-goal-pilot.mjs');
 const c=create({hunger:72});
 c.opportunities.choices.push({id:'PANTRY:mia',personId:'mia',kind:'PANTRY',
  sourceId:'resident',worldVersion:52});
 c.opportunities.goalProjection=projectResidentGoals({actor:c.actor,
  opportunities:c.opportunities,simMinute:c.simMinute});
 const food=chooseResidentGoalPilot(c);
 assert.equal(food.goalId,'NOURISH');
 assert.equal(food.proposal.kind,'PANTRY');
 const relaxed=create({hunger:30});
 const garden=chooseResidentGoalPilot(relaxed);
 assert.equal(garden.goalId,'CULTIVATE');
 assert.equal(garden.proposal.kind,'GARDEN');
});

test('verified completed planting adjusts only the gardener’s future CULTIVATE motive',()=>{
 const base=create({hunger:30});
 const select=outcomes=>projectResidentGoals({actor:base.actor,
  opportunities:base.opportunities,outcomes,simMinute:520}).goals.find(g=>g.goalId==='CULTIVATE');
 const success={personId:'mia',kind:'GARDEN',stage:'CONFIRMED',reason:'GARDEN_PLANTED',
  evidenceVersion:301,updatedAt:510};
 const initial=select([]),learned=select([success]);
 assert.equal(learned.priority,initial.priority+5);
 assert.ok(learned.reasonCodes.includes('OWN_VERIFIED_CULTIVATION_RESULT'));
 for(const falsePositive of [
  {...success,personId:'lea'}, {...success,kind:'WORK'},
  {...success,stage:'ACTIVE'}, {...success,evidenceVersion:null},
  {...success,reason:'GARDEN_JOB_ASSIGNED'}, {...success,updatedAt:521},
  {...success,updatedAt:-3000}
 ])assert.equal(select([falsePositive]).priority,initial.priority);
 assert.equal(select([success,success]).priority,learned.priority,'one achievement cannot be double counted');
});

test('an independently verified harvest memory and an intent receipt are not double scored',()=>{
 const c=create({hunger:30});
 const memory={id:'garden-event-1',kind:'EPISODE',knowledgeType:'EXPERIENCED',
  sourceEventId:'world:301',topic:'alltag:garten:ernte',at:515};
 const outcome={personId:'mia',kind:'GARDEN',stage:'CONFIRMED',reason:'GARDEN_STORED',
  evidenceVersion:301,updatedAt:515};
 const base=projectResidentGoals({actor:c.actor,opportunities:c.opportunities,simMinute:520});
 const both=projectResidentGoals({actor:c.actor,opportunities:c.opportunities,
  memories:[memory],outcomes:[outcome],simMinute:520});
 const a=base.goals.find(g=>g.goalId==='CULTIVATE');
 const b=both.goals.find(g=>g.goalId==='CULTIVATE');
 assert.equal(b.priority,a.priority+8);
 assert.deepEqual(b.reasonCodes.includes('OWN_VERIFIED_CULTIVATION_RESULT'),false);
});
