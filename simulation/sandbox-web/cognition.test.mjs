import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createSandboxServer} from './server.mjs';
import {prepareCognitionAction,applyCognitionEvent,validateCognition} from '../dist/core/domain-cognition.js';
import {authorizeDomain} from '../dist/core/domain-v2.js';

const token='cognition-test-token-123456789';
const sha=(s)=>createHash('sha256').update(s).digest('hex');
const call=async(port,path,body,method)=>{
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{method:method??(body?'POST':'GET'),
  headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
};
const record=(over={})=>({traceId:'trace-abcdef12',personId:'lea',kind:'INTENTION',provider:'gemini',model:'gemini-3.5-flash-lite',
 promptHash:sha('prompt'),responseHash:sha('response'),inputTokens:321,outputTokens:40,summary:'Lea möchte im Hof das Beet vorbereiten.',outcome:'ACCEPTED',...over});

test('mind records are journaled, counted, replay-safe and survive a restart of the same world',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-cognition-'));const databaseFile=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({databaseFile,port:0,token});let port=await app.start();
  const perceive=await call(port,'/api/cognition/perceive');
  assert.equal(perceive.status,200);
  assert.equal(perceive.data.perception.residents.length,6);
  assert.ok(perceive.data.perception.residents.every(r=>r.room&&typeof r.hunger==='number'));
  assert.ok(perceive.data.perception.choices.some(c=>c.kind==='ROAM'));
  const before=app.world.snapshot().worldVersion;
  const rec=await call(port,'/api/cognition/record',{idempotencyKey:'cognition-control-test-0001',record:record()});
  assert.equal(rec.status,200,JSON.stringify(rec.data));
  assert.equal(rec.data.record.id,`cog-${before+1}`);
  assert.equal(rec.data.record.simMinute,480);
  const dup=await call(port,'/api/cognition/record',{idempotencyKey:'cognition-control-test-0001',record:record()});
  assert.equal(dup.data.receipt.duplicate,true);
  const bad=await call(port,'/api/cognition/record',{idempotencyKey:'cognition-control-test-0002',record:record({provider:'rules',traceId:'trace-rules-0001'})});
  assert.equal(bad.status,400);assert.equal(bad.data.error,'COGNITION_INVALID_RECORD');
  const rules=await call(port,'/api/cognition/record',{idempotencyKey:'cognition-control-test-0003',
    record:record({provider:'rules',model:null,promptHash:null,responseHash:null,inputTokens:0,outputTokens:0,traceId:'trace-rules-0001',kind:'FALLBACK'})});
  assert.equal(rules.status,200,JSON.stringify(rules.data));
  const feed=app.world.events({after:0,limit:500}).items.filter(e=>e.type==='CognitionRecordedV1');
  assert.equal(feed.length,2);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile,port:0,token});port=await app.start();
  const state=(await call(port,'/api/cognition/state')).data.cognition;
  assert.equal(state.recorded,2);assert.equal(state.byKind.INTENTION,1);assert.equal(state.byKind.FALLBACK,1);
  assert.equal(state.byProvider.gemini,1);assert.equal(state.inputTokens,321);
  assert.ok(app.world.verify().ok!==false);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('intentions are validated against feasible options and executed through the canonical path',async()=>{
 const app=createSandboxServer({port:0,token});const port=await app.start();
 try{
  const unknown=await call(port,'/api/cognition/intent',{intent:{personId:'ghost',kind:'ROAM',traceId:'trace-00000001',target:{x:1,y:1}}});
  assert.equal(unknown.data.accepted,false);assert.equal(unknown.data.reason,'UNKNOWN_PERSON');
  const unreachable=await call(port,'/api/cognition/intent',{intent:{personId:'lea',kind:'ROAM',traceId:'trace-00000002',target:{x:0,y:0}}});
  assert.equal(unreachable.data.accepted,false);
  // Lea's own room is private; Mia's room is not reachable for her -> rejected honestly.
  const foreign=await call(port,'/api/cognition/intent',{intent:{personId:'lea',kind:'ROAM',traceId:'trace-00000003',target:{x:16,y:10}}});
  assert.equal(foreign.data.accepted,false,JSON.stringify(foreign.data));
  const ok=await call(port,'/api/cognition/intent',{intent:{personId:'lea',kind:'ROAM',traceId:'trace-00000004',target:{x:28,y:12}}});
  assert.equal(ok.data.accepted,true,JSON.stringify(ok.data));
  // SOCIAL: approach another resident; the target tile is adjacent and re-validated at execution.
  const option=(await call(port,'/api/cognition/choices')).data.choices.find(c=>c.kind==='SOCIAL'&&c.personId!=='lea');
  assert.ok(option,'a SOCIAL option must exist for a free resident');
  const social=await call(port,'/api/cognition/intent',{intent:{personId:option.personId,kind:'SOCIAL',partnerId:option.partnerId,traceId:'trace-00000005'}});
  assert.equal(social.data.accepted,true,JSON.stringify(social.data));
  assert.equal((await call(port,'/api/cognition/state')).data.intents.pending.length,2);
  const none=await call(port,'/api/cognition/intent',{intent:{personId:option.personId,kind:'NONE',traceId:'trace-00000006'}});
  assert.equal(none.data.accepted,true);
  assert.equal((await call(port,'/api/cognition/state')).data.intents.pending.length,1);
  const hb=await call(port,'/api/cognition/heartbeat',{active:true});
  assert.equal(hb.data.intents.mindActive,true);
  let state=await call(port,'/api/state');
  const r=await call(port,'/api/advance',{minutes:5,expectedVersion:state.data.world.version});
  assert.equal(r.status,200);
  const status=r.data.world.ai;
  assert.equal(status.counters.executed,0,'A movement request is not an arrival');
  assert.equal(status.pending[0]?.stage,'ACTIVE','Movement is still in progress');
  const lea=r.data.world.residents.find(x=>x.id==='lea');
  assert.ok(lea.localGoal||lea.localTile.x!==8||lea.localTile.y!==11,'Lea must have started moving');
  assert.equal((await call(port,'/api/cognition/state')).data.intents.pending.length,1);
 }finally{await app.stop();}
});

test('domain invariants: only the trusted host may record; rings and counters stay consistent',()=>{
 const state={version:15,simMinute:480,people:{lea:{id:'lea',contextId:'home',kind:'NPC'}},localSpace:{config:{schemaVersion:9}}};
 assert.throws(()=>authorizeDomain(state,{type:'COGNITION_RECORD',actorId:'lea',record:record()},'npc'),e=>e.code==='POLICY_DENIED');
 let e=prepareCognitionAction(state,{type:'COGNITION_OPEN',actorId:'world'});
 applyCognitionEvent(state,e.type,e.payload);validateCognition(state);
 assert.throws(()=>prepareCognitionAction(state,{type:'COGNITION_OPEN',actorId:'world'}),/COGNITION_ALREADY_OPEN/);
 assert.throws(()=>prepareCognitionAction(state,{type:'COGNITION_RECORD',actorId:'world',record:record({summary:''})}),/COGNITION_INVALID_RECORD/);
 assert.throws(()=>prepareCognitionAction(state,{type:'COGNITION_RECORD',actorId:'world',record:record({promptHash:'nope'})}),/COGNITION_INVALID_RECORD/);
 assert.throws(()=>prepareCognitionAction(state,{type:'COGNITION_RECORD',actorId:'world',record:record({personId:'ghost'})}),/COGNITION_INVALID_RECORD/);
 for(let i=0;i<70;i++){
  e=prepareCognitionAction(state,{type:'COGNITION_RECORD',actorId:'world',record:record({traceId:`trace-${String(i).padStart(8,'0')}`})});
  applyCognitionEvent(state,e.type,e.payload);state.version++;validateCognition(state);
 }
 assert.equal(state.cognition.recorded,70);assert.equal(state.cognition.recent.length,60);
 assert.throws(()=>prepareCognitionAction(state,{type:'COGNITION_RECORD',actorId:'world',record:record({traceId:'trace-00000069'})}),/COGNITION_DUPLICATE_TRACE/);
 state.cognition.recorded=3;
 assert.throws(()=>validateCognition(state),/COGNITION_STATE_INVALID/);
});

test('stale pantry intent releases only at a free boundary, with no invented meal',async()=>{
 const {IntentQueue}=await import('./cognition-bridge.mjs');
 const intent={personId:'lea',traceId:'goalpilot_lea_480_10',kind:'PANTRY',food:'bread',stage:'ACTIVE',simMinute:480};
 const actor={id:'lea',localTile:{x:1,y:1},localGoal:{x:2,y:2}};
 const life={fridge:{stock:{bread:0,apple:2}},residents:{lea:{inventory:{bread:0,apple:0}}},hunger:{lea:72},history:[]};
 const world={frame:()=>({residents:[actor],simMinute:500,worldVersion:100}),lifeState:()=>life,careState:()=>null,waterState:()=>null,gardenState:()=>null,livelihoodState:()=>null,cognitionState:()=>({intentLedger:{pending:{lea:intent}}})};
 const q=new IntentQueue();q.bind(world);const outcomes=[];q.settle=(...args)=>outcomes.push(args);
 q.reconcile(world,{});assert.equal(outcomes.length,0,'movement remains owned by the world');
 actor.localGoal=null;life.residents.lea.inventory.bread=1;q.reconcile(world,{});assert.equal(outcomes.length,0,'owned food remains edible');
 life.residents.lea.inventory.bread=0;life.hunger.lea=55;q.reconcile(world,{});assert.equal(outcomes.pop()[2],'NEED_SATISFIED_BY_OTHER_MEANS');
 life.hunger.lea=72;q.reconcile(world,{});assert.deepEqual(outcomes.pop(),[intent,'INVALIDATED','PANTRY_EMPTY',100]);
 life.fridge.stock.apple=0;q.reconcile(world,{});assert.equal(outcomes.pop()[2],'PANTRY_EMPTY','missing all food does not leave stale intent pending');
 assert.equal(intent.food,'bread');assert.deepEqual(life.history,[]);
});

test('stale owned-food and superseded pantry intentions wait for a free decision boundary',async()=>{
 const {IntentQueue}=await import('./cognition-bridge.mjs');
 const intent={personId:'lea',traceId:'qa9-food-busy-test',kind:'EAT',food:'bread',stage:'REGISTERED',simMinute:480};
 const actor={id:'lea',localTile:{x:1,y:1},localGoal:{x:2,y:2}};
 const life={fridge:{stock:{bread:3,apple:2}},residents:{lea:{inventory:{bread:0,apple:1}}},hunger:{lea:72},history:[]};
 let water={task:{actorId:'lea'}};
 const world={frame:()=>({residents:[actor],simMinute:500,worldVersion:100}),lifeState:()=>life,careState:()=>null,waterState:()=>water,gardenState:()=>null,livelihoodState:()=>null,cognitionState:()=>({intentLedger:{pending:{lea:intent}}})};
 const q=new IntentQueue();q.bind(world);const outcomes=[];q.settle=(...args)=>outcomes.push(args);
 q.reconcile(world,{});assert.equal(outcomes.length,0);
 actor.localGoal=null;q.reconcile(world,{});assert.equal(outcomes.length,0,'active supply work still owns the decision boundary');
 water=null;q.reconcile(world,{});assert.deepEqual(outcomes.pop(),[intent,'INVALIDATED','OWNED_FOOD_GONE',100]);
 intent.kind='PANTRY';intent.stage='ACTIVE';actor.localGoal={x:3,y:3};q.reconcile(world,{});assert.equal(outcomes.length,0);
 actor.localGoal=null;q.reconcile(world,{});assert.deepEqual(outcomes.pop(),[intent,'INVALIDATED','PANTRY_SUPERSEDED_BY_OWNED_FOOD',100]);
 life.residents.lea.inventory.bread=1;q.reconcile(world,{});assert.equal(outcomes.length,0,'the exact selected food still remains valid');
});
