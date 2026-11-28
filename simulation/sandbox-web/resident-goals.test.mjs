import test from 'node:test';
import assert from 'node:assert/strict';
import {projectResidentGoals,recentChoiceOutcome} from './resident-goals.mjs';

const options=(kinds,personId='lea',worldVersion=42)=>({
 personId,worldVersion,choices:kinds.map(kind=>({personId,worldVersion,kind,id:`${kind}:${personId}`}))
});
const actor={id:'lea',hunger:20,bladder:20,hygiene:90,
 traits:{curiosity:5,persistence:5,quietPreference:5,initiative:5,disclosure:5}};
const project=(overrides={})=>projectResidentGoals({actor,opportunities:options(['ROAM','REST','SOCIAL','GARDEN']),simMinute:700,...overrides});
const select=(result,id)=>result.goals.find(g=>g.goalId===id);

test('hunger without reachable offered food is an unmet goal, never invented food',()=>{
 const result=project({actor:{...actor,hunger:92},opportunities:options(['ROAM'])});
 assert.deepEqual(select(result,'NOURISH').actionIds,[]);
 assert.equal(select(result,'NOURISH').status,'UNMET');
 assert.ok(select(result,'NOURISH').reasonCodes.includes('NO_FEASIBLE_ACTION_OFFERED'));
 assert.ok(!select(result,'NOURISH').reasonCodes.includes('OWN_VERIFIED_PRACTICE'));
});

test('urgent hunger outweighs ordinary preferences only when an offered meal exists',()=>{
 const result=project({actor:{...actor,hunger:82,traits:{...actor.traits,curiosity:10}},
  opportunities:options(['EAT','ROAM','REST'])});
 assert.equal(result.goals[0].goalId,'NOURISH');
 assert.deepEqual(select(result,'NOURISH').actionIds,['EAT:lea']);
 assert.equal(select(result,'NOURISH').status,'POSSIBLE');
});

test('identical opportunities permit distinct personal motives without changing actions',()=>{
 const offers=options(['ROAM','SOCIAL','REST']);
 const explorer=project({opportunities:offers,actor:{...actor,traits:{curiosity:10,disclosure:0,quietPreference:0}}});
 const connector=project({opportunities:offers,actor:{...actor,traits:{curiosity:0,disclosure:10,quietPreference:0}}});
 assert.equal(explorer.goals[0].goalId,'EXPLORE');
 assert.equal(connector.goals[0].goalId,'CONNECT');
 assert.deepEqual(explorer.goals.flatMap(g=>g.actionIds).sort(),connector.goals.flatMap(g=>g.actionIds).sort());
});

test('only source-linked, personal, confirmed episodes change a matching goal',()=>{
 const m={id:'m',kind:'EPISODE',knowledgeType:'EXPERIENCED',topic:'alltag:garten:ernte',
  sourceEventId:'world:verified-31',at:690,summary:'Private memories must not appear in goal view'};
 const base=select(project(),'CULTIVATE').priority;
 const improved=project({memories:[m]});
 assert.equal(select(improved,'CULTIVATE').priority,base+8);
 assert.ok(select(improved,'CULTIVATE').reasonCodes.includes('OWN_VERIFIED_PRACTICE'));
 for(const invalid of [{...m,knowledgeType:'REPORTED'},{...m,sourceEventId:''},{...m,at:701},
   {...m,topic:'alltag:handel:verkauf'}]){
  assert.equal(select(project({memories:[invalid]}),'CULTIVATE').priority,base);
 }
 assert.ok(!JSON.stringify(improved).includes(m.summary));
});

test('recent failure gives a temporary reason, but cannot suppress urgent nourishment',()=>{
 const outcome={personId:'lea',kind:'GARDEN',stage:'FAILED',updatedAt:695};
 const base=select(project(),'CULTIVATE').priority;
 const recent=select(project({outcomes:[outcome]}),'CULTIVATE');
 assert.equal(recent.priority,base-10);
 assert.ok(recent.reasonCodes.includes('RECENT_VERIFIED_FAILURE'));
 assert.equal(select(project({simMinute:900,outcomes:[outcome]}),'CULTIVATE').priority,base);
 const nourishment=project({actor:{...actor,hunger:80},opportunities:options(['PANTRY']),outcomes:[{
  ...outcome,kind:'PANTRY'}]});
 assert.equal(select(nourishment,'NOURISH').priority,91);
});

test('care precedence is a warning, not a permission to bypass the care system',()=>{
 const goals=project({actor:{...actor,bladder:95},opportunities:options(['SOCIAL','ROAM'])});
 assert.ok(goals.goals.every(g=>g.reasonCodes.includes('CARE_TAKES_PRECEDENCE')));
});

test('retry guidance is limited to the same partner and revises after a confirmed encounter',()=>{
 const offered=partnerId=>({id:'visit-'+partnerId,kind:'SOCIAL',personId:'lea',worldVersion:42,partnerId});
 const mia=offered('mia'),tim=offered('tim');
 const failed={kind:'SOCIAL',personId:'lea',partnerId:'mia',updatedAt:690,stage:'FAILED'};
 const success={...failed,stage:'CONFIRMED',updatedAt:697,evidenceVersion:41};
 const goals=(choices,outcomes)=>project({opportunities:{personId:'lea',worldVersion:42,choices},outcomes});
 assert.equal(recentChoiceOutcome(tim,[failed],700),null);
 assert.equal(recentChoiceOutcome(mia,[failed],700).stage,'FAILED');
 assert.equal(select(goals([mia,tim],[failed]),'CONNECT').priority,select(goals([mia,tim],[]),'CONNECT').priority);
 assert.equal(select(goals([mia],[failed]),'CONNECT').priority,select(goals([mia],[]),'CONNECT').priority-10);
 assert.equal(recentChoiceOutcome(mia,[failed,{...success,evidenceVersion:null}],700).stage,'FAILED');
 assert.equal(recentChoiceOutcome(mia,[failed,success],700).stage,'CONFIRMED');
 assert.equal(select(goals([mia],[failed,success]),'CONNECT').priority,select(goals([mia],[]),'CONNECT').priority);
 const roam={...mia,kind:'ROAM',target:{x:1,y:2}};
 const blocked={...failed,kind:'ROAM',target:{x:1,y:2}};
 assert.equal(recentChoiceOutcome(roam,[blocked],700).stage,'FAILED');
 assert.equal(recentChoiceOutcome({...roam,target:{x:2,y:2}},[blocked],700),null);
 assert.equal(recentChoiceOutcome({...roam,target:null},[blocked],700),null);
});

test('cross-actor or stale actions are rejected, source objects remain untouched',()=>{
 const original=options(['REST']);const before=structuredClone(original);
 project({opportunities:original});
 assert.deepEqual(original,before);
 assert.throws(()=>project({opportunities:options(['REST'],'mia')}),/INVALID_RESIDENT_GOAL_CONTEXT/);
 assert.throws(()=>project({opportunities:{...original,choices:[{...original.choices[0],worldVersion:43}]}}),
  /CROSS_ACTOR_OR_STALE_GOAL_ACTION/);
 assert.throws(()=>project({opportunities:{...original,choices:[{...original.choices[0],personId:'mia'}]}}),
  /CROSS_ACTOR_OR_STALE_GOAL_ACTION/);
});

test('community votes are motive-neutral; YES/NO are both preserved',()=>{
 const offers={personId:'lea',worldVersion:42,choices:[
  {id:'TRADE_VOTE:lea:p1:YES',personId:'lea',kind:'TRADE_VOTE',worldVersion:42,vote:'YES'},
  {id:'TRADE_VOTE:lea:p1:NO',personId:'lea',kind:'TRADE_VOTE',worldVersion:42,vote:'NO'}]};
 const view=project({opportunities:offers});
 assert.deepEqual(select(view,'PARTICIPATE').actionIds,['TRADE_VOTE:lea:p1:NO','TRADE_VOTE:lea:p1:YES']);
 assert.equal(view.goals.length,1);
});

test('real garden lifecycle opportunities increase completion priority without inventing them',()=>{
 const actor={id:'mia',hunger:32,bladder:10,hygiene:90,traits:{curiosity:6}};
 const base={personId:'mia',worldVersion:99,simMinute:1300,pendingIntent:null,choices:[]};
 const offered=phase=>{const context={...base,choices:[{id:'GARDEN:mia',personId:'mia',kind:'GARDEN',
  sourceId:'resident',phase,worldVersion:99}]};return projectResidentGoals({actor,opportunities:context,simMinute:1300});};
 const score=phase=>offered(phase).goals.find(g=>g.goalId==='CULTIVATE');
 assert.equal(score('TEND').priority-score('PLANT').priority,8);
 assert.equal(score('HARVEST').priority-score('PLANT').priority,14);
 assert.equal(score('DELIVER').priority-score('PLANT').priority,18);
 assert.ok(score('HARVEST').reasonCodes.includes('CONTINUE_GARDEN_HARVEST'));
 assert.equal(projectResidentGoals({actor,opportunities:base,simMinute:1300}).goals
  .some(g=>g.goalId==='CULTIVATE'),false,'no hidden garden offer may be invented');
});
