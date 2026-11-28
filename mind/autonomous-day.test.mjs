import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
import {MindService} from './service.mjs';

const token='autonomous-day-test-operator-123456';
const api=async(port,path,body)=>{
 const response=await fetch(`http://127.0.0.1:${port}${path}`,{
  method:body===undefined?'GET':'POST',
  headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json();
 assert.equal(response.status,200,JSON.stringify(data));
 return data;
};

test('proactive model pantry goal -> real path -> finite TAKE and EAT -> journal and next perception after restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-day-'));let app;
 try{
  const db=join(dir,'world.sqlite');
  app=createSandboxServer({port:0,token,databaseFile:db});let port=await app.start();
  const initial=app.world.lifeState(),hungerBefore=initial.hunger.lea,stockBefore=initial.fridge.stock.bread;
  assert.ok(hungerBefore<78,'Lea can eat proactively before emergency rule');
  let prompts=[];
  const mind=new MindService({port,token,budgetPath:join(dir,'quota.json'),router:{
   executeTask:async(_kind,{prompt})=>{prompts.push(prompt);
    return {source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"PANTRY:lea","reason":"Ich bin hungrig und kenne den gemeinsamen Vorrat."}'};
   }
  },dailyDecisions:2});
  const choice=await mind.step();
  assert.equal(choice.accepted,true,JSON.stringify(choice));
  assert.equal(choice.chosen,'PANTRY:lea');
  assert.ok(prompts[0].includes('"id":"lea"'));
  assert.ok(prompts[0].includes('KNOWN_SHARED_RESOURCES'));
  const goals=JSON.parse(prompts[0].match(/^PERSONAL_GOALS:(.+)$/m)?.[1]??'null');
  assert.ok(Array.isArray(goals)&&goals.length>0);
  assert.ok(goals.every(g=>typeof g.goalId==='string'&&Array.isArray(g.actionIds)&&
    !('summary' in g)&&!('memory' in g)));
  assert.ok(!prompts[0].includes('"inventory":{"bread":0,"apple":0},"sameRoom"'), 'no other resident inventory in persona prompt');
  // Advance authoritative time, not a synthetic inventory mutation.
  for(let i=0;i<3;i++){
   const before=await api(port,'/api/state');
   await api(port,'/api/advance',{minutes:60,expectedVersion:before.world.version});
   const life=app.world.lifeState();
   if(life.history.some(x=>x.actorId==='lea'&&x.kind==='EAT'))break;
  }
  const history=app.world.lifeState().history.filter(x=>x.actorId==='lea');
  const take=history.find(x=>x.kind==='TAKE'),eat=history.find(x=>x.kind==='EAT');
  assert.ok(take,JSON.stringify({history,ai:app.intents.status()}));
  assert.ok(eat,JSON.stringify({history,ai:app.intents.status()}));
  assert.ok(eat.minute>=take.minute);
  assert.ok(app.world.lifeState().fridge.stock.bread<stockBefore);
  assert.ok(eat.hungerAfter<hungerBefore+5);
  assert.ok(app.intents.status().recent.some(x=>x.kind==='PANTRY'&&x.result==='CONFIRMED'&&x.reason==='FOOD_EATEN'));
  assert.ok(app.world.verify().ok!==false);
  const minute=app.world.snapshot().simMinute;
  await app.stop();app=null;
  app=createSandboxServer({port:0,token,databaseFile:db});port=await app.start();
  const p=(await api(port,'/api/cognition/perceive')).perception;
  assert.equal(p.simMinute,minute);
  assert.ok(p.recentFood.some(x=>x.actorId==='lea'&&x.kind==='EAT'&&x.minute===eat.minute));
  assert.ok(p.recentDecisions.some(x=>x.personId==='lea'&&x.outcome==='ACCEPTED'));
  assert.ok(p.recentOutcomes.some(x=>x.personId==='lea'&&x.kind==='PANTRY'&&x.stage==='CONFIRMED'),
    'next decisions can observe the actual outcome instead of only the accepted proposal');
  assert.ok(app.world.verify().ok!==false);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('unavailable food cannot produce an invented canonical meal',async()=>{
 const app=createSandboxServer({port:0,token});const port=await app.start();
 try{
  const offer=(await api(port,'/api/cognition/choices')).choices.find(x=>x.id==='PANTRY:lea');
  assert.ok(offer);
  const res=await api(port,'/api/cognition/intent',{intent:{personId:'lea',kind:'PANTRY',traceId:'pantry-test-locked'}});
  assert.equal(res.accepted,true);
  assert.equal(app.world.lifeState().history.filter(e=>e.actorId==='lea').length,0);
  assert.equal((await api(port,'/api/cognition/state')).intents.pending[0].kind,'PANTRY');
 }finally{await app.stop();}
});

test('each available resident gets an individual decision without sharing neighbors’ inventories',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-rotation-'));const app=createSandboxServer({port:0,token});
 try{
  const port=await app.start(),visited=[],prompts=[];
  const {perception}=await api(port,'/api/cognition/perceive');
  const eligible=perception.residents.filter(r=>(r.bladder==null||r.bladder<73)&&
   perception.choices.some(c=>c.personId===r.id)).map(r=>r.id);
  assert.ok(eligible.length>1&&eligible.length<perception.residents.length,
   'The paused fixture must include both available and care-blocked residents');
  const mind=new MindService({port,token,decisionInterval:0,dailyDecisions:7,
   budgetPath:join(dir,'quota.json'),router:{executeTask:async(_kind,{prompt})=>{
    prompts.push(prompt);
    const identity=JSON.parse(prompt.match(/^MY_PERSONAL_STATE:(.+)$/m)?.[1]??'null');
    visited.push(identity?.id);
    const available=JSON.parse(prompt.match(/^AVAILABLE:(.+)$/m)?.[1]??'[]');
    assert.ok(available.every(c=>c.personId===identity.id));
    return {source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"NONE","reason":"Ich warte ab."}'};
   }}});
  for(const _ of eligible)assert.equal((await mind.step()).accepted,true);
  assert.deepEqual(new Set(visited),new Set(eligible));
  assert.ok(prompts.every(x=>!x.includes('VISIBLE_PROFILES')));
  assert.equal(app.world.cognitionState().recorded,eligible.length);
  assert.ok(app.world.cognitionState().recent.every(x=>x.personId!==null));
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('EAT without owned food is rejected by the live validation gate',async()=>{
 const app=createSandboxServer({port:0,token});
 try{
  const port=await app.start();
  const before=app.world.lifeState().history.length;
  const rejected=await api(port,'/api/cognition/intent',{intent:{personId:'lea',kind:'EAT',traceId:'eat-without-food-12'}});
  assert.equal(rejected.accepted,false);
  assert.equal(rejected.reason,'NOT_FEASIBLE_NOW');
  assert.equal(app.world.lifeState().history.length,before);
 }finally{await app.stop();}
});

test('slow provider cannot cause overlapping requests or duplicate daily quota consumption',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-inflight-'));const app=createSandboxServer({port:0,token});
 let release;
 try{
  const port=await app.start();let calls=0;
  const mind=new MindService({port,token,budgetPath:join(dir,'quota.json'),router:{
   executeTask:async()=>{calls++;await new Promise(resolve=>{release=resolve;});
    return {source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"NONE","reason":"ok"}'};}
  }});
  const first=mind.step();
  while(!release)await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(await mind.step(),{source:'in_flight'});
  assert.equal(calls,1);
  release();assert.equal((await first).accepted,true);
  assert.equal(mind.quota().used,1);
  assert.equal(app.world.cognitionState().recorded,1);
 }finally{if(release)release();await app.stop();rmSync(dir,{recursive:true,force:true});}
});
