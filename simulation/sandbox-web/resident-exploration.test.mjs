import test from 'node:test';
import assert from 'node:assert/strict';
import {householdExperience} from '../dist/core/house-experience.js';
import {projectResidentGoals} from './resident-goals.mjs';
import {planResidentGoalPilot,chooseResidentGoalPilot} from './resident-goal-pilot.mjs';
const actor={id:'nora',hunger:45,bladder:20,hygiene:90,traits:{curiosity:8}};
const target={x:5,y:5},alternative={x:10,y:10};
const context=(overrides={})=>{
 const a={...actor,...overrides.actor};
 const v={personId:a.id,worldVersion:100,simMinute:700,pendingIntent:null,choices:[
  {id:`ROAM:${a.id}`,kind:'ROAM',personId:a.id,sourceId:'resident',worldVersion:100,
   explorationTargets:[{...target,steps:4},{...alternative,steps:7}]}]};
 v.goalProjection=projectResidentGoals({actor:a,opportunities:v,simMinute:700});
 return {actor:a,opportunities:v,simMinute:700,goalId:'EXPLORE',...overrides, ...('actor' in overrides?{actor:a}:{})};
};
const own={personId:'nora',kind:'ROAM',target,stage:'CONFIRMED',reason:'ARRIVAL_VERIFIED',updatedAt:550,evidenceVersion:90};
test('OPEN chooses an existing exploration offer, legacy AUTO does not',()=>{
 const c=context(),before=structuredClone(c);
 assert.equal(chooseResidentGoalPilot(c).status,'NO_VIABLE_GOAL');
 const p=chooseResidentGoalPilot(c,{includeExploration:true});
 assert.equal(p.goalId,'EXPLORE');assert.deepEqual(p.proposal.intent.target,target);
 assert.deepEqual(c,before);
});
test('verified personal arrival changes later destination; foreign or unproved arrival does not',()=>{
 for(const [e,expected] of [[own,alternative],[{...own,personId:'lea'},target],[{...own,evidenceVersion:null},target],[{...own,evidenceVersion:101},target],[{...own,updatedAt:701},target]]){
  const p=planResidentGoalPilot(context({recentOutcomes:[e]}));assert.deepEqual(p.proposal.intent.target,expected);
 }
});
test('arrival cooldown, failed target, urgent needs, low curiosity and pending intentions prevent inappropriate roaming',()=>{
 assert.equal(planResidentGoalPilot(context({recentOutcomes:[{...own,updatedAt:680}]})).status,'RECENT_EXPLORATION');
 assert.deepEqual(planResidentGoalPilot(context({recentOutcomes:[{...own,stage:'FAILED'}]})).proposal.intent.target,alternative);
 for(const [a,status] of [[{hunger:80},'FOOD_HAS_PRIORITY'],[{bladder:90},'CARE_HAS_PRIORITY'],[{hygiene:30},'CARE_HAS_PRIORITY'],[{traits:{curiosity:1}},'LOW_EXPLORATION_MOTIVE']])
  assert.equal(planResidentGoalPilot(context({actor:a})).status,status);
 const c=context();c.opportunities.pendingIntent={kind:'GARDEN',stage:'ACTIVE'};assert.equal(planResidentGoalPilot(c).status,'INTENT_ALREADY_PENDING');
});
test('invalid, unavailable or already visited targets cannot be fabricated by the planner',()=>{
 const c=context();c.opportunities.choices[0].explorationTargets=[{...target,steps:0},{x:-1,y:5,steps:4},{...alternative,steps:21}];
 assert.equal(planResidentGoalPilot(c).status,'NO_FEASIBLE_EXPLORATION');
 c.opportunities.choices[0].explorationTargets=[{...target,steps:4}];
 assert.equal(planResidentGoalPilot({...c,recentOutcomes:[own]}).status,'NO_FEASIBLE_EXPLORATION');
 c.opportunities.choices[0].sourceId='construction';assert.equal(planResidentGoalPilot(c).status,'NO_FEASIBLE_EXPLORATION');
});

test('private remembered location changes a later choice even after the recent intent ring is empty',()=>{
 const c=context();c.opportunities.choices[0].rememberedPlaces=[target];
 const p=planResidentGoalPilot(c);assert.deepEqual(p.proposal.intent.target,alternative);
 assert.ok(p.proposal.reasonCodes.includes('AVOID_REMEMBERED_PLACES'));
 c.opportunities.choices[0].rememberedPlaces=[{x:-1,y:5},{x:5,y:NaN}];
 assert.deepEqual(planResidentGoalPilot(c).proposal.intent.target,target);
});

test('landmark episode uses sight, context and ownership, not the global map; legacy arrivals stay unchanged',()=>{
 const e={type:'CognitionIntentChangedV1',payload:{entry:{reason:'EXPLORATION_ARRIVAL_V1',stage:'CONFIRMED',kind:'ROAM',personId:'nora',target:{x:2,y:2}}}};
 const s={localSpace:{positions:{nora:{contextId:'work',tile:{x:2,y:2}}},doors:{gate:false},config:{width:12,height:12,blocked:[{x:3,y:2}],doors:[{id:'gate',x:2,y:3}],perception:{radiusTiles:5},privateRooms:[{personId:'lea',x:0,y:0,w:2,h:2}],autonomy:{landmarks:[
  {id:'visible-point',x:2,y:1,contextId:'work'},
  {id:'behind-wall',x:4,y:2,contextId:'work'},
  {id:'behind-door',x:2,y:4,contextId:'work'},
  {id:'other-context',x:2,y:1,contextId:'cafe'},
  {id:'foreign-private',x:1,y:1,contextId:'work'},
  {id:'too-far',x:9,y:2,contextId:'work'}]}}}};
 const m=householdExperience(e,s);assert.equal(m.topic,'alltag:erkundung:2:2');assert.match(m.summary,/visible-point/);assert.deepEqual(m.landmarkIds,['visible-point']);
 for(const id of ['behind-wall','behind-door','other-context','foreign-private','too-far'])assert.ok(!m.summary.includes(id),id);
 assert.equal(householdExperience({...e,payload:{entry:{...e.payload.entry,reason:'ARRIVAL_VERIFIED'}}},s),null);
 assert.equal(householdExperience({...e,payload:{entry:{...e.payload.entry,stage:'FAILED'}}},s),null);
});

test('workshop discovery must be an owned, confirmed canonical exploration in the actual workshop',async()=>{
 const {recallWorkshopDiscovery}=await import('./cognition-bridge.mjs');
 const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');
 const memory={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:42',perceptionEventId:'world:43',contextId:'work',at:600,topic:'alltag:erkundung:66:8',summary:'Ich war bei (66,8) im Bereich work. Sichtbare Orientierungspunkte: house-workbench.'};
 const recall=(m,practice=[])=>({recall:({query})=>(query==='erkundung'?[m]:practice).map(memory=>({memory}))});
 assert.deepEqual(recallWorkshopDiscovery(recall(memory),HOUSE_LAYOUT,'nora',700),{at:600});
 for(const m of [{...memory,ownerId:'mia'},{...memory,knowledgeType:'REPORTED'},{...memory,status:'UNCONFIRMED'},{...memory,perceptionEventId:null},{...memory,at:701},{...memory,at:-2200},{...memory,summary:memory.summary.replace('house-workbench','house-workbench-fake')},{...memory,summary:'house-workbench'},{...memory,topic:'alltag:erkundung:66:18',summary:memory.summary.replace('66,8','66,18')}])
   assert.equal(recallWorkshopDiscovery(recall(m),HOUSE_LAYOUT,'nora',700),null);
 const done={...memory,topic:'alltag:arbeit:bezahlt',at:650};
 assert.equal(recallWorkshopDiscovery(recall(memory,[done]),HOUSE_LAYOUT,'nora',700),null);
 assert.deepEqual(recallWorkshopDiscovery(recall(memory,[{...done,ownerId:'mia'}]),HOUSE_LAYOUT,'nora',700),{at:600});
});

test('OPEN only tries offered work after a personal discovery; curiosity changes selection, not rights',()=>{
 const c=context();
 const work={id:'WORK:nora',kind:'WORK',personId:'nora',worldVersion:100,sourceId:'resident'};
 c.opportunities.choices.push(work);
 const recompute=()=>c.opportunities.goalProjection=projectResidentGoals({actor:c.actor,opportunities:c.opportunities,simMinute:700});
 recompute();assert.equal(chooseResidentGoalPilot(c,{includeExploration:true}).goalId,'EXPLORE');
 work.discoveryPractice=true;recompute();
 const plan=chooseResidentGoalPilot(c,{includeExploration:true});assert.equal(plan.goalId,'EARN');assert.equal(plan.proposal.intent.kind,'WORK');
 assert.ok(plan.proposal.reasonCodes.includes('DISCOVERED_WORK_OPPORTUNITY'));
 assert.equal(chooseResidentGoalPilot(c).status,'NO_VIABLE_GOAL');
 assert.equal(planResidentGoalPilot({...c,goalId:'EARN',reservedKinds:['WORK']}).status,'SHARED_WORK_RESERVED');
 assert.equal(planResidentGoalPilot({...c,goalId:'EARN',actor:{...c.actor,hunger:80}}).status,'FOOD_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot({...c,goalId:'EARN',actor:{...c.actor,bladder:90}}).status,'CARE_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot({...c,goalId:'EARN',recentOutcomes:[{personId:'nora',kind:'WORK',stage:'FAILED',updatedAt:690}]}).status,'RECENT_WORK_FAILURE');
 c.actor.traits={curiosity:2};recompute();assert.equal(planResidentGoalPilot({...c,goalId:'EARN'}).status,'NO_DISCOVERED_WORK_OPPORTUNITY');
 c.actor.traits={curiosity:8};work.sourceId='construction';recompute();assert.equal(planResidentGoalPilot({...c,goalId:'EARN'}).status,'NO_DISCOVERED_WORK_OPPORTUNITY');
});


test('unpaid study is an independent OPEN motive, not a commission or an invented skill',()=>{
 const c=context();const study={id:'STUDY:nora',kind:'STUDY',sourceId:'resident',personId:'nora',worldVersion:100,studyTarget:target};
 c.opportunities.choices.push(study);
 const recompute=()=>c.opportunities.goalProjection=projectResidentGoals({actor:c.actor,opportunities:c.opportunities,simMinute:700});
 recompute();const choice=chooseResidentGoalPilot(c,{includeExploration:true});assert.equal(choice.goalId,'STUDY');assert.equal(choice.proposal.intent.kind,'STUDY');assert.deepEqual(choice.proposal.intent.target,target);assert.equal(chooseResidentGoalPilot(c).status,'NO_VIABLE_GOAL');
 assert.equal(planResidentGoalPilot({...c,goalId:'STUDY',actor:{...c.actor,hunger:80}}).status,'FOOD_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot({...c,goalId:'STUDY',actor:{...c.actor,bladder:90}}).status,'CARE_HAS_PRIORITY');
 assert.equal(planResidentGoalPilot({...c,goalId:'STUDY',recentOutcomes:[{personId:'nora',kind:'STUDY',stage:'FAILED',updatedAt:699}]}).status,'RECENT_STUDY');
 study.sourceId='construction';recompute();assert.equal(planResidentGoalPilot({...c,goalId:'STUDY'}).status,'NO_STUDY_OPPORTUNITY');
 study.sourceId='resident';study.studyTarget={x:NaN,y:2};recompute();assert.equal(planResidentGoalPilot({...c,goalId:'STUDY'}).status,'NO_STUDY_OPPORTUNITY');
});


test('structured landmark references, not localized text, control remembered discovery',async()=>{
 const {recallWorkshopDiscovery}=await import('./cognition-bridge.mjs');
 const {landmarkEvidenceEntities}=await import('../dist/core/house-experience.js');
 const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');
 const m={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:42',perceptionEventId:'world:43',contextId:'work',at:600,topic:'alltag:erkundung:66:8',summary:'Translated observation.',entities:landmarkEvidenceEntities(['house-workbench'])};
 const recall=memory=>({recall:({query})=>query==='erkundung'?[{memory}]:[]});
 assert.deepEqual(recallWorkshopDiscovery(recall(m),HOUSE_LAYOUT,'nora',700),{at:600});
 for(const variant of [{...m,ownerId:'mia'},{...m,kind:'REPORT'},{...m,knowledgeType:'REPORTED'},{...m,perceptionEventId:null},{...m,entities:landmarkEvidenceEntities([]),summary:'Ich war bei (66,8) im Bereich work. Sichtbare Orientierungspunkte: house-workbench.'},{...m,entities:landmarkEvidenceEntities(['house-workbench-fake'])}])assert.equal(recallWorkshopDiscovery(recall(variant),HOUSE_LAYOUT,'nora',700),null);
});

test('shared study catalogue handles distinct landmarks and rejects unrelated or repeated experience',async()=>{
 const {recallStudyCandidates}=await import('./cognition-bridge.mjs');
 const {STUDY_CAPABILITIES_V1,structuredStudyDiscovery}=await import('../dist/core/study-capabilities.js');
 const {landmarkEvidenceEntities}=await import('../dist/core/landmark-evidence.js');
 const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');
 const base={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:42',perceptionEventId:'world:43',at:600,summary:'Localized text is irrelevant.'};
 const recall=(records,studies=[])=>({recall:({query})=>(query==='erkundung'?records:studies).map(memory=>({memory}))});
 for(const c of STUDY_CAPABILITIES_V1){
  const mark=HOUSE_LAYOUT.points.find(p=>p.id===c.id);
  const m={...base,contextId:c.contextId,topic:`alltag:erkundung:${mark.x}:${mark.y}`,entities:landmarkEvidenceEntities([c.id])};
  const expected={x:mark.x,y:mark.y};
  assert.deepEqual(structuredStudyDiscovery(m,'nora',700,c.id),expected);
  assert.deepEqual(recallStudyCandidates(recall([m]),HOUSE_LAYOUT,'nora',700).map(x=>x.objectId),[c.id]);
  for(const bad of [{...m,ownerId:'mia'},{...m,contextId:'invalid'},{...m,entities:[]},{...m,at:701},{...m,perceptionEventId:null},{...m,knowledgeType:'REPORTED'}])
   assert.deepEqual(recallStudyCandidates(recall([bad]),HOUSE_LAYOUT,'nora',700),[]);
  assert.deepEqual(recallStudyCandidates(recall([m],[{...m,topic:c.topic,at:650}]),HOUSE_LAYOUT,'nora',700),[]);
  assert.equal(recallStudyCandidates(recall([m],[{...m,topic:c.topic,at:650,ownerId:'mia'}]),HOUSE_LAYOUT,'nora',700).length,1);
  assert.deepEqual(recallStudyCandidates(recall([m]),{...HOUSE_LAYOUT,points:[]},'nora',700),[]);
 }
});

test('curiosity V2 ranks a short visible novel-object approach; legacy keeps its ordinary distance floor',()=>{
 const c=context(); const offer=c.opportunities.choices[0];
 offer.explorationTargets.push({x:6,y:5,steps:1,novelObjectCount:1});
 assert.deepEqual(planResidentGoalPilot(c).proposal.intent.target,target);
 offer.curiosityV2=true;
 const p=planResidentGoalPilot(c);assert.deepEqual(p.proposal.intent.target,{x:6,y:5});
 assert.ok(p.proposal.reasonCodes.includes('CURRENTLY_VISIBLE_UNRECORDED_OBJECT'));
 assert.deepEqual(planResidentGoalPilot({...c,recentOutcomes:[{...own,stage:'FAILED'}]}).proposal.intent.target,alternative);
 assert.equal(planResidentGoalPilot({...c,recentOutcomes:[{...own,updatedAt:690}]}).status,'RECENT_EXPLORATION');
});

test('novel approaches are generic, sight-bound and based only on own structured discoveries',async()=>{
 const {visibleNovelExplorationTargets}=await import('./cognition-bridge.mjs');
 const {STUDY_CAPABILITIES_V1}=await import('../dist/core/study-capabilities.js');
 const {landmarkEvidenceEntities}=await import('../dist/core/landmark-evidence.js');
 for(const c of STUDY_CAPABILITIES_V1){
  const mark={id:c.id,contextId:c.contextId,x:5,y:3};
  const origin={x:3,y:3};
  const layout={width:12,height:12,obstacles:[],doors:[],floors:[{id:'shared',kind:'shared',contextId:c.contextId,x:0,y:0,w:12,h:12}],sharedRooms:[],privateRooms:[]};
  const snapshot={simMinute:700,residents:[{id:'nora',contextId:c.contextId,localTile:origin}],localDoors:{}};
  const local={doors:{},config:{width:12,height:12,blocked:[],doors:[],perception:{radiusTiles:7},autonomy:{landmarks:[mark]}}};
  const own={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:42',perceptionEventId:'world:43',at:600,contextId:c.contextId,topic:'alltag:erkundung:3:3',entities:landmarkEvidenceEntities([c.id])};
  const opts={snapshot,layout,care:null,personId:'nora',local,records:[]};
  const targets=visibleNovelExplorationTargets(opts);assert.ok(targets.length>0,c.id);assert.ok(targets.every(t=>t.steps>=1&&t.steps<=4&&t.novelObjectCount===1));
  assert.deepEqual(visibleNovelExplorationTargets({...opts,records:[own]}),[]);
  assert.deepEqual(visibleNovelExplorationTargets({...opts,records:[{...own,ownerId:'mia'}]}),targets);
  assert.deepEqual(visibleNovelExplorationTargets({...opts,local:{...local,config:{...local.config,blocked:[{x:4,y:3}]}}}),[]);
  assert.deepEqual(visibleNovelExplorationTargets({...opts,snapshot:{...snapshot,residents:[{...snapshot.residents[0],contextId:'elsewhere'}]}}),[]);
  assert.deepEqual(visibleNovelExplorationTargets({...opts,layout:{...layout,floors:[{...layout.floors[0],kind:'private',residentId:'mia'}]}}),[]);
 }
});

test('curiosity V2 keeps alternative genuine observation places for a single object',async()=>{
 const {recallStudyCandidates}=await import('./cognition-bridge.mjs');
 const {landmarkEvidenceEntities}=await import('../dist/core/landmark-evidence.js');
 const {HOUSE_LAYOUT}=await import('./settlement-layout.mjs');
 const m={ownerId:'nora',kind:'EPISODE',status:'CONFIRMED',knowledgeType:'EXPERIENCED',outcome:'COMPLETED',sourceEventId:'world:42',perceptionEventId:'world:43',contextId:'work',at:600,topic:'alltag:erkundung:66:8',entities:landmarkEvidenceEntities(['house-workbench'])};
 const n={...m,at:601,topic:'alltag:erkundung:66:9',sourceEventId:'world:44'};
 const npc={recall:({query})=>query==='erkundung'?[{memory:m},{memory:n}]:[]};
 assert.equal(recallStudyCandidates(npc,HOUSE_LAYOUT,'nora',700).length,1);
 assert.equal(recallStudyCandidates(npc,HOUSE_LAYOUT,'nora',700,7,{allTargets:true}).length,2);
});
