import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MindService} from './service.mjs';

const perception={
 worldId:'ai-living-world-main',worldVersion:17,simMinute:600,day:1,
 residents:[{id:'lea',name:'Lea',hunger:15,bladder:15,traits:{},room:null,inventory:{},busy:{},activity:'WAIT'}],
 choices:[{id:'REST:lea',kind:'REST',personId:'lea'}],world:{}
};

function mockMind(opportunities){
 const hits=[];let modelCalls=0;
 const fetchImpl=async url=>{
  const p=new URL(url);hits.push(p.pathname);
  const value=p.pathname==='/api/cognition/perceive'?{ok:true,perception}:
   p.pathname==='/api/cognition/opportunities'?{ok:true,opportunities}:null;
  if(!value)throw Error('Unexpected request: '+p.pathname);
  return {ok:true,status:200,json:async()=>value};
 };
 const dir=mkdtempSync(join(tmpdir(),'alw-actor-options-'));
 const quota=join(dir,'quota.json');
 const service=new MindService({port:4242,token:'test-actor-options-123456',fetchImpl,
  budgetPath:quota,router:{executeTask:async()=>{modelCalls++;throw Error('must not call model');}}});
 return {service,quota,hits,cleanup:()=>rmSync(dir,{recursive:true,force:true}),
  get modelCalls(){return modelCalls;}};
}

test('pending intent prevents extra provider call and quota spending',async()=>{
 const fixture=mockMind({contractVersion:1,personId:'lea',worldVersion:17,
  pendingIntent:{kind:'REST',stage:'ACTIVE'},choices:[]});
 try{
  const result=await fixture.service.step();
  assert.deepEqual(result,{source:'intent_pending',personId:'lea'});
  assert.equal(fixture.modelCalls,0);
  assert.equal(existsSync(fixture.quota),false);
  assert.ok(fixture.hits.includes('/api/cognition/opportunities'));
  assert.ok(!fixture.hits.includes('/api/cognition/recall'));
 }finally{fixture.cleanup();}
});

test('cross-actor catalogue is rejected before private recall or spending',async()=>{
 const fixture=mockMind({contractVersion:1,personId:'lea',worldVersion:17,pendingIntent:null,
  choices:[{id:'REST:mia',personId:'mia',kind:'REST',worldVersion:17}]});
 try{
  await assert.rejects(()=>fixture.service.step(),/MIND_OPPORTUNITY_CONTRACT_INVALID/);
  assert.equal(fixture.modelCalls,0);
  assert.equal(existsSync(fixture.quota),false);
  assert.ok(!fixture.hits.includes('/api/cognition/recall'));
 }finally{fixture.cleanup();}
});

test('stale catalogue is rejected before spending',async()=>{
 const fixture=mockMind({contractVersion:1,personId:'lea',worldVersion:16,pendingIntent:null,
  choices:[{id:'REST:lea',personId:'lea',kind:'REST',worldVersion:16}]});
 try{
  await assert.rejects(()=>fixture.service.step(),/MIND_OPPORTUNITY_CONTRACT_INVALID/);
  assert.equal(fixture.modelCalls,0);
  assert.equal(existsSync(fixture.quota),false);
 }finally{fixture.cleanup();}
});
