import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {householdExperience} from '../dist/core/house-experience.js';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {queueExperience} from '../dist/core/domain-memory.js';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {createSandboxServer} from './server.mjs';

const event=(type,payload={},affectedIds=['lea'])=>({type,payload,affectedIds,eventId:'ai-living-world-main:2'});

test('verified household receipts map to owned memories; attempts and incomplete work do not',()=>{
  const cases=[
    [event('LifeFoodChangedV1',{entry:{kind:'EAT',actorId:'lea',food:'apple'}}),'alltag:mahlzeit:apple'],
    [event('GardenChangedV1',{record:{type:'ATE',actorId:'lea'}}),'alltag:mahlzeit:garten'],
    [event('GardenChangedV1',{record:{type:'STORED',actorId:'lea',quantity:4}}),'alltag:garten:ernte'],
    [event('WaterChangedV1',{entry:{kind:'DEPOSITED',actorId:'lea',quantity:10}}),'alltag:wasser:geliefert'],
    [event('LivelihoodCompletedV1',{atMinute:481}),'alltag:arbeit:bezahlt'],
    [event('LivelihoodCompletedV2',{atMinute:481}),'alltag:arbeit:bezahlt']
  ];
  for(const [source,topic] of cases){
    const m=householdExperience(source);assert.equal(m.ownerId,'lea');assert.equal(m.topic,topic);
    assert.ok(m.importance>0&&m.importance<=100);
  }
  for(const source of [
    event('LifeFoodChangedV1',{entry:{kind:'TAKE',actorId:'lea',food:'bread'}}),
    event('GardenChangedV1',{record:{type:'PICKED',actorId:'lea',quantity:4}}),
    event('WaterChangedV1',{entry:{kind:'INTERRUPTED',actorId:'lea'}}),
    event('LivelihoodMinuteConfirmedV1',{atMinute:481}),
    event('LivelihoodMinuteConfirmedV2',{atMinute:481}),
    event('CognitionIntentChangedV1',{entry:{status:'FAILED'}})
  ])assert.equal(householdExperience(source),null);
});

test('new memory rule is explicit; old V4 seed keeps its original semantics',()=>{
  const latest=makeHouseSeed(17),previous=makeHouseSeed(17,'everyday',4,1);
  assert.equal(latest.memory.ruleVersion,3);assert.equal(previous.memory.ruleVersion,1);
  const food=event('LifeFoodChangedV1',{entry:{kind:'EAT',actorId:'lea',food:'bread'}});
  for(const [seed,expected] of [[latest,1],[previous,0]]){
    const state=initialDomainState(seed);
    queueExperience(state,structuredClone(state),food);
    assert.equal(state.memory.pending.length,expected);
    if(expected){
      const memory=state.memory.pending[0].draft;
      assert.equal(memory.sourceEventId,food.eventId);
      assert.equal(memory.ownerId,'lea');
      assert.deepEqual(memory.evidenceIds,[food.eventId]);
      assert.equal(memory.knowledgeType,'EXPERIENCED');
    }
  }
});

test('an existing V4 database with memory V1 reopens without migration',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-memory-prev-v4-'));
  const databaseFile=join(dir,'world.sqlite');
  let core=createLivingCore({databaseFile});let app;
  try{
    const old=makeHouseSeed(17,'everyday',4,1);core.createWorld(old);core.close();core=null;
    app=createSandboxServer({databaseFile,port:0,seed:17,token:'memory-compatibility-test-123'});
    await app.start();
    assert.ok(app.world.verify().stateHash,'Historical V4 journal must verify without migration');
  }finally{if(app)await app.stop();if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});

test('a confirmed real meal creates a private, replayable memory in the same world',async()=>{
  const app=createSandboxServer({port:0,seed:73,token:'memory-verified-meal-test-123'});
  const port=await app.start();
  try{
    const url=`http://127.0.0.1:${port}/api/advance`;
    let meals=[];
    for(let i=0;i<3&&!meals.length;i++){
      const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer memory-verified-meal-test-123','Content-Type':'application/json'},
        body:JSON.stringify({minutes:60,expectedVersion:app.world.frame().worldVersion})});
      assert.equal(response.status,200,JSON.stringify(await response.json()));
      meals=app.world.lifeState().history.filter(x=>x.kind==='EAT');
    }
    assert.ok(meals.length>0,'A confirmed meal must exist before checking its memory');
    const meal=meals[0];
    const own=app.world.npc(meal.actorId).recall({limit:32}).map(x=>x.memory).filter(x=>x.topic.startsWith('alltag:mahlzeit:'));
    assert.ok(own.length>0);
    const source=own[0].sourceEventId;
    assert.ok(own[0].evidenceIds.includes(source));
    assert.equal(own[0].knowledgeType,'EXPERIENCED');
    assert.equal(own[0].outcome,'COMPLETED');
    assert.ok(!app.world.npc('nora').recall({limit:32}).some(x=>x.memory.id===own[0].id),'No foreign memories');
    assert.ok(app.world.verify().stateHash,'Complete journal replay must remain valid');
  }finally{await app.stop();}
});
