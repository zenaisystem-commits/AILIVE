import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {MindService} from '../../mind/service.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {readySocialDialogue} from './cognition-bridge.mjs';

const token='alw-social-dialogue-test-1234567890';
const sha=s=>createHash('sha256').update(s).digest('hex');
const req=async(port,path,body,auth=true)=>{
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{method:body===undefined?'GET':'POST',
  headers:{...(auth?{Authorization:`Bearer ${token}`}:{'Content-Type':'application/json'}),
   ...(body===undefined?{}:{'Content-Type':'application/json'})},
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {status:r.status,...await r.json()};
};
const turn=(sessionTraceId,speakerId,listenerId,traceId,text)=>({sessionTraceId,speakerId,listenerId,
 traceId,text,provider:'gemini',model:'mock-flash',promptHash:sha('prompt'),responseHash:sha(text),inputTokens:11,outputTokens:8});

// Normal P07 rules bring Jonas and Nora together by minute 112 with seed 17.
// This is an observed physical setup, not a fabricated meeting in an API mock.
async function meeting(app){
 app.advance(112);
 assert.equal(app.intents.register(app.world,P07,{kind:'SOCIAL',personId:'jonas',partnerId:'nora',
   traceId:'social-jonas-nora-0001'}).accepted,true);
 app.advance(1);
 const ready=readySocialDialogue(app.world);
 assert.equal(ready?.speakerId,'jonas',JSON.stringify(app.intents.status()));
 return ready;
}

test('real P07 meeting: two actor-scoped LLM voices, verified journal, replay, restart and later context',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-social-e2e-'));const db=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({port:0,token,layoutRevision:'P07',databaseFile:db});
  let port=await app.start();await meeting(app);
  const prompts=[];
  const router={executeTask:async(kind,{prompt})=>{
   prompts.push({kind,prompt});return {source:'live_api',provider:'gemini',model:'mock-flash',
    inputTokens:11,outputTokens:8,text:JSON.stringify(kind==='npc_quick_reply'?{
     text:prompt.includes('"id":"jonas"')?'Nora, wie geht es dir heute?':'Danke, Jonas. Mir geht es ganz gut. Und dir?'
    }:{actionId:'NONE',reason:'Heute will ich das Gespraech erst einmal wirken lassen.'})};
  }};
  const mind=new MindService({port,token,router,enableSocialDialogue:true,decisionInterval:0,
   budgetPath:join(dir,'quota.json'),dailyDecisions:5});
  assert.equal((await mind.step()).spoken,true);
  const first=await req(port,'/api/cognition/social-ready');
  assert.equal(first.dialogue.speakerId,'nora');
  assert.equal(first.dialogue.messages[0].speakerId,'jonas');
  assert.ok(prompts[0].prompt.includes('MEINE_BEZIEHUNG_ZU_PARTNER:'), 'relationship context belongs to current speaker');
  assert.equal((await mind.step()).spoken,true);
  const c=app.world.cognitionState();
  assert.deepEqual(c.utterances.map(t=>t.speakerId),['jonas','nora']);
  assert.equal(c.byKind.CONVERSATION,2);
  assert.equal(c.inputTokens,22);assert.equal(c.outputTokens,16);
  assert.equal(app.intents.status().recent.find(x=>x.kind==='SOCIAL')?.reason,'DIALOGUE_EXCHANGED');
  assert.equal((await req(port,'/api/cognition/social-ready')).dialogue,null);
  const history=await req(port,`/api/cognition/conversation-history?personId=jonas&expectedVersion=${app.world.frame().worldVersion}`);
  assert.deepEqual(history.utterances.map(t=>t.speakerId),['jonas','nora']);
  const third=await req(port,`/api/cognition/conversation-history?personId=mia&expectedVersion=${app.world.frame().worldVersion}`);
  assert.deepEqual(third.utterances,[]);
  assert.equal((await req(port,`/api/cognition/conversation-history?personId=jonas&expectedVersion=${app.world.frame().worldVersion-1}`)).status,409);
  assert.equal((await req(port,'/api/cognition/social-ready',undefined,false)).status,401);
  // Later choice reads ONLY this resident's actually heard lines.
  mind.lastPersonId='jonas';
  for(let attempt=0;attempt<3&&!prompts.some(x=>x.kind==='resident_intention'&&
     x.prompt.includes('MY_HEARD_CONVERSATIONS:')&&x.prompt.includes('Nora, wie geht es dir heute?'));attempt++)
   await mind.step();
  assert.ok(prompts.some(x=>x.kind==='resident_intention'&&x.prompt.includes('MY_HEARD_CONVERSATIONS:')&&
   x.prompt.includes('Nora, wie geht es dir heute?')),'past dialogue must be usable as later personal context');
  const before=app.world.verify();assert.notEqual(before.ok,false);
  await app.stop();app=null;
  app=createSandboxServer({port:0,token,layoutRevision:'P07',databaseFile:db});port=await app.start();
  assert.equal(app.world.verify().stateHash,before.stateHash);
  assert.deepEqual(app.world.cognitionState().utterances.slice(0,2).map(x=>x.speakerId),['jonas','nora']);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('speech is refused without real social appointment, with forged speaker, or unsupported contents',async()=>{
 const app=createSandboxServer({port:0,token,layoutRevision:'P07'});const port=await app.start();
 try{
  const t=turn('no-social-session-123','jonas','nora','faked-speech-123456','Hallo Nora!');
  let r=await req(port,'/api/cognition/speak',{expectedVersion:app.world.frame().worldVersion,
   idempotencyKey:'cognition-control-faked-speech-123456',turn:t});
  assert.equal(r.status,400);assert.equal(r.error,'COGNITION_SPEECH_DENIED');
  await meeting(app);
  r=await req(port,'/api/cognition/speak',{expectedVersion:app.world.frame().worldVersion,
   idempotencyKey:'cognition-control-faked-speech-123457',
   turn:turn('social-jonas-nora-0001','mia','nora','faked-speech-123457','Ich bin gar nicht da!')});
  assert.equal(r.status,400);assert.equal(r.error,'COGNITION_SPEECH_DENIED');
  r=await req(port,'/api/cognition/speak',{expectedVersion:app.world.frame().worldVersion,
   idempotencyKey:'cognition-control-faked-speech-123458',
   turn:turn('social-jonas-nora-0001','jonas','nora','faked-speech-123458','x'.repeat(300))});
  assert.equal(r.status,400);assert.equal(r.error,'COGNITION_SPEECH_DENIED');
  assert.equal(app.world.cognitionState().utterances?.length??0,0);
 }finally{await app.stop();}
});

for(const viaNewDecision of [false,true])test(`cold reopen reconciles two committed turns via ${viaNewDecision?'a new decision':'the normal reconciliation pass'}`,async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-social-reconcile-'));const databaseFile=join(dir,'world.sqlite');let app;
 try{
  const config={port:0,token,layoutRevision:'P07',databaseFile};
  app=createSandboxServer(config);const ready=await meeting(app),trace=ready.sessionTraceId;
  // Reproduce the exact durable boundary inside /api/cognition/speak, before its
  // separate intent-settlement transaction. No synthetic conversation state.
  for(const [speaker,listener,index] of [['jonas','nora',1],['nora','jonas',2]]){
   app.world.cognitionControl({expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:`cognition-control-qa10-turn-${index}`,action:{type:'COGNITION_SPEAK',turn:turn(trace,speaker,listener,`qa10-speech-${index}`,'Guten Morgen!')}});
   if(index===1){const partial=app.world.verify();app.intents.reconcile(app.world,P07);assert.deepEqual(app.world.verify(),partial);assert.equal(readySocialDialogue(app.world)?.speakerId,'nora');}
  }
  assert.equal(app.intents.status().pending.find(x=>x.traceId===trace)?.stage,'ACTIVE');
  assert.equal(readySocialDialogue(app.world),null);
  const before=app.world.verify();await app.stop();app=createSandboxServer(config);
  assert.deepEqual(app.world.verify(),before);
  if(viaNewDecision)assert.equal(app.intents.register(app.world,P07,{kind:'NONE',personId:'jonas',traceId:'qa10-choose-none'}).accepted,true);
  else app.intents.reconcile(app.world,P07);
  const outcome=app.intents.status().recent.find(x=>x.traceId===trace);
  assert.equal(outcome?.stage,'CONFIRMED');assert.equal(outcome?.reason,'DIALOGUE_EXCHANGED');
  assert.equal(app.world.cognitionState().utterances.filter(x=>x.sessionTraceId===trace).length,2);
  const after=app.world.verify();app.intents.reconcile(app.world,P07);assert.deepEqual(app.world.verify(),after);
  await app.stop();app=createSandboxServer(config);assert.deepEqual(app.world.verify(),after);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
