import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rankResidentChoices} from './decision-priorities.mjs';
import {MindService} from './service.mjs';

const actor={id:'lea',hunger:65,bladder:30,traits:{curiosity:7,quietPreference:4,disclosure:6}};
const choices=['GARDEN','WORK','ROAM','REST','EAT'].map(kind=>({id:`${kind}:lea`,kind,personId:'lea'}));
const memory={id:'owned',kind:'EPISODE',knowledgeType:'EXPERIENCED',
  topic:'alltag:garten:ernte',summary:'Ich habe Ernte eingelagert.',sourceEventId:'ai-living-world-main:78',at:590};

test('confirmed personal experience changes elective priority, but rumors and old events do not',()=>{
  const base=rankResidentChoices({actor,choices,simMinute:600,world:{balanceCents:50000}});
  const learned=rankResidentChoices({actor,choices,memories:[memory],simMinute:600,world:{balanceCents:50000}});
  const g=arr=>arr.choices.find(c=>c.kind==='GARDEN');
  assert.equal(g(learned).priority,g(base).priority+8);
  assert.ok(g(learned).priorityReasons.includes('eigene bestätigte Erfahrung'));
  const rumor=rankResidentChoices({actor,choices,memories:[{...memory,knowledgeType:'REPORTED'}],simMinute:600,world:{balanceCents:50000}});
  assert.equal(g(rumor).priority,g(base).priority);
  const ancient=rankResidentChoices({actor,choices,memories:[{...memory,at:100}],simMinute:3000,world:{balanceCents:50000}});
  assert.equal(g(ancient).priority,g(base).priority);
  assert.deepEqual(choices,['GARDEN','WORK','ROAM','REST','EAT'].map(kind=>({id:`${kind}:lea`,kind,personId:'lea'})),'input is immutable');
});

test('verified recent failure reduces retry priority, later expires',()=>{
  const failed={personId:'lea',kind:'GARDEN',stage:'FAILED',updatedAt:590};
  const score=outcomes=>rankResidentChoices({actor,choices,outcomes,simMinute:600}).choices.find(c=>c.kind==='GARDEN').priority;
  assert.equal(score([failed]),score([])-12);
  assert.equal(rankResidentChoices({actor,choices,outcomes:[failed],simMinute:800}).choices.find(c=>c.kind==='GARDEN').priority,
    rankResidentChoices({actor,choices,simMinute:800}).choices.find(c=>c.kind==='GARDEN').priority);
});

test('confirmed sales affect the choice of a market shift for a resident with multiple roles',()=>{
  const shift={id:'MARKET_VOLUNTEER:lea:markt-hofmitte',kind:'MARKET_VOLUNTEER',personId:'lea',steps:8};
  const worker={...actor,role:{kind:'BUILDER'},marketExperience:{kind:'TRADER',sales:3}};
  const sale={...memory,topic:'alltag:handel:verkauf'};
  const rank=memories=>rankResidentChoices({actor:worker,choices:[shift],memories,simMinute:600}).choices[0];
  assert.equal(rank([sale]).priority,rank([]).priority+8);
  assert.ok(rank([sale]).priorityReasons.includes('eigene bestätigte Verkäufe'));
});

test('the scoped opportunity result steers only the matching retry and supersedes older failures',()=>{
 const social=partnerId=>({personId:'lea',kind:'SOCIAL',partnerId,id:'SOCIAL:lea:'+partnerId});
 const mia=social('mia'),tim=social('tim');
 const failure={personId:'lea',kind:'SOCIAL',partnerId:'mia',stage:'FAILED',updatedAt:590};
 const rank=recentOutcome=>rankResidentChoices({actor,choices:[{...mia,recentOutcome},{...tim,recentOutcome:null}],
  outcomes:[failure],simMinute:600}).choices;
 const discouraged=rank(failure);
 assert.equal(discouraged[0].partnerId,'tim');
 assert.equal(discouraged[0].priority-discouraged[1].priority,12);
 const recovered=rank({stage:'CONFIRMED',updatedAt:599});
 assert.equal(recovered[0].priority,recovered[1].priority);
});

test('hunger safety outranks and removes optional intentions even with strong memories',()=>{
  const hungry=rankResidentChoices({actor:{...actor,hunger:76},choices,memories:[memory],simMinute:600});
  assert.equal(hungry.foodFirst,true);
  assert.deepEqual(hungry.choices.map(c=>c.kind),['EAT']);
  const noFood=rankResidentChoices({actor:{...actor,hunger:90},choices:choices.filter(c=>c.kind!=='EAT'),simMinute:600});
  assert.equal(noFood.foodFirst,false,'no imagined meal if food is unavailable');
  assert.ok(noFood.choices.length>0);
});

test('mind rejects elective model proposal while a feasible urgent meal has priority',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-priorities-'));
  const paths=[];let prompt='';
  const p={worldId:'ai-living-world-main',worldVersion:24,simMinute:600,day:1,
    residents:[{...actor,hunger:76,name:'Lea',room:null,inventory:{bread:1},busy:{},activity:'idle'}],
    choices,world:{fridge:{bread:4},balanceCents:25000}};
  const fetchImpl=async url=>{
    const route=new URL(url);paths.push(route.pathname);
    const response=route.pathname==='/api/cognition/perceive'?{ok:true,perception:p}:
      route.pathname==='/api/cognition/opportunities'?{ok:true,opportunities:{
        contractVersion:1,personId:'lea',worldVersion:24,pendingIntent:null,
        choices:choices.map(c=>({...c,worldVersion:24,sourceId:'resident'}))}}:
      route.pathname==='/api/cognition/recall'?{ok:true,personId:'lea',worldVersion:24,memories:[memory]}:
      route.pathname==='/api/cognition/record'?{ok:true,record:{id:'recorded'}}:
      route.pathname==='/api/cognition/heartbeat'?{ok:true}:null;
    if(!response)throw Error(`No world endpoint allowed: ${url}`);
    return {ok:true,status:200,json:async()=>response};
  };
  const service=new MindService({port:4242,token:'test-priority-secret-12345',fetchImpl,
    budgetPath:join(dir,'quota.json'),router:{executeTask:async(_kind,{prompt:input})=>{
      prompt=input;return {source:'live_api',provider:'gemini',model:'mock',
        text:JSON.stringify({actionId:'ROAM:lea',reason:'lieber spazieren',x:20,y:20})};
    }}});
  try{
    const result=await service.step();
    assert.equal(result.accepted,false);
    assert.ok(prompt.includes('FOOD_FIRST:true'));
    const available=JSON.parse(prompt.split('AVAILABLE:')[1].split('\n')[0]);
    assert.deepEqual(available.map(c=>c.kind),['EAT']);
    assert.ok(!paths.includes('/api/cognition/intent'),'unsafe proposal must not be executed');
    assert.ok(paths.includes('/api/cognition/record'),'rejection still has an audit record');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
