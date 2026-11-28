import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
import {MindService} from './service.mjs';

const token='memory-context-test-123456789';
const auth={Authorization:`Bearer ${token}`};

// No model call or complete world suite is necessary to validate this private bridge.
test('authenticated recall is actor-scoped and tied to a world version',async()=>{
  const app=createSandboxServer({port:0,token});
  const port=await app.start();
  try{
    const base=`http://127.0.0.1:${port}`;
    const version=app.world.frame().worldVersion;
    const url=`${base}/api/cognition/recall?personId=lea&expectedVersion=${version}`;
    assert.equal((await fetch(url)).status,401);
    const res=await fetch(url,{headers:auth});
    assert.equal(res.status,200);
    const data=await res.json();
    assert.equal(data.personId,'lea');
    assert.equal(data.worldVersion,version);
    assert.ok(Array.isArray(data.memories)&&data.memories.length<=5);
    assert.equal((await fetch(`${base}/api/cognition/recall?personId=ghost&expectedVersion=${version}`,{headers:auth})).status,404);
    assert.equal((await fetch(`${base}/api/cognition/recall?personId=lea&expectedVersion=${version+1}`,{headers:auth})).status,409);
    assert.equal((await fetch(`${base}/api/cognition/recall?personId=lea`,{headers:auth})).status,400);
    const shared=await fetch(`${base}/api/cognition/perceive`,{headers:auth}).then(r=>r.json());
    assert.ok(!('memories' in shared.perception.residents[0]),'Shared perception must never contain private memories');
  }finally{await app.stop();}
});

test('mind passes only the selected actor memories into its model prompt',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-memory-prompt-'));
  const quotaPath=join(dir,'quota.json');
  const hits=[];let prompt='';
  const perception={worldId:'ai-living-world-main',worldVersion:12,simMinute:600,day:1,
    residents:[{id:'lea',name:'Lea',hunger:20,traits:{},busy:{},inventory:{},room:null,activity:'idle'},
      {id:'mia',name:'Mia',hunger:20,traits:{},busy:{},inventory:{},room:null,activity:'idle'}],
    choices:[{id:'REST:lea',personId:'lea',kind:'REST',description:'Ruhe'},
      {id:'REST:mia',personId:'mia',kind:'REST',description:'Ruhe'}],
    world:{fridge:null,balanceCents:0,garden:null,livelihood:null,water:null}};
  const fetchImpl=async(url,opts)=>{
    const route=new URL(url);hits.push(route.pathname);
    let response;
    if(route.pathname==='/api/cognition/perceive')response={ok:true,perception};
    else if(route.pathname==='/api/cognition/opportunities'){
      assert.equal(route.searchParams.get('personId'),'lea');
      assert.equal(route.searchParams.get('expectedVersion'),'12');
      response={ok:true,opportunities:{contractVersion:1,personId:'lea',worldVersion:12,
        pendingIntent:null,choices:perception.choices.filter(c=>c.personId==='lea')
          .map(c=>({...c,worldVersion:12,sourceId:'resident',actionCategory:'SUPPLY'}))}};
    }
    else if(route.pathname==='/api/cognition/recall'){
      assert.equal(route.searchParams.get('personId'),'lea');
      assert.equal(route.searchParams.get('expectedVersion'),'12');
      response={ok:true,personId:'lea',worldVersion:12,memories:[{id:'own-mem',at:590,
        topic:'alltag:mahlzeit:brot',summary:'Ich habe Brot gegessen.',kind:'EPISODE',knowledgeType:'EXPERIENCED',importance:35,sourceEventId:'event-1'}]};
    }else if(route.pathname==='/api/cognition/record')response={ok:true,record:{id:'recorded'}};
    else if(route.pathname==='/api/cognition/heartbeat')response={ok:true};
    else throw Error(`Unexpected request ${url}`);
    return {ok:true,status:200,json:async()=>response};
  };
  const router={executeTask:async(_task,body)=>{prompt=body.prompt;return {source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"NONE","reason":"Ich bin satt."}'};}};
  const service=new MindService({port:4242,token,router,fetchImpl,budgetPath:quotaPath,dailyDecisions:2});
  service.lastWorldId=perception.worldId;
  service.lastPersonId='mia'; // explicit rotation: next actor is Lea
  try{
    const result=await service.step();
    assert.equal(result.accepted,true);
    assert.ok(prompt.includes('MY_VERIFIED_MEMORIES:'));
    assert.ok(prompt.includes('Ich habe Brot gegessen.'));
    assert.ok(!prompt.includes('private-not-shared'));
    assert.ok(hits.includes('/api/cognition/recall'));
    assert.ok(!hits.includes('/api/cognition/intent'),'NONE is not an executable command');
    const exhausted=await service.step();
    assert.equal(exhausted.source,'not_due');
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('stale memory read never triggers paid model call or consumes quota',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'alw-memory-stale-'));
  const quotaPath=join(dir,'quota.json');let calls=0;
  const fetchImpl=async(url)=>{
    const route=new URL(url);
    if(route.pathname==='/api/cognition/perceive')return {ok:true,status:200,json:async()=>({ok:true,perception:{
      worldId:'ai-living-world-main',worldVersion:3,simMinute:500,day:1,residents:[{id:'lea',hunger:10}],
      choices:[{id:'REST:lea',personId:'lea',kind:'REST'}],world:{}
    }})};
    if(route.pathname==='/api/cognition/opportunities')return {ok:true,status:200,
      json:async()=>({ok:true,opportunities:{contractVersion:1,personId:'lea',worldVersion:3,
        pendingIntent:null,choices:[{id:'REST:lea',kind:'REST',personId:'lea',worldVersion:3}]}})};
    if(route.pathname==='/api/cognition/recall')return {ok:false,status:409,json:async()=>({ok:false,error:'STALE_VERSION'})};
    throw Error('Unexpected call');
  };
  const service=new MindService({port:4242,token,fetchImpl,budgetPath:quotaPath,router:{executeTask:async()=>{calls++;}}});
  try{
    await assert.rejects(()=>service.step(),/MIND_HOST_409_STALE_VERSION/);
    assert.equal(calls,0);
    assert.equal(existsSync(quotaPath),false);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
