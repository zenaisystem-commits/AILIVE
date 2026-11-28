import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {MindService} from '../../mind/service.mjs';
import {readySocialDialogue} from './cognition-bridge.mjs';

const token='social-followup-mind-1234567890';
const speakers=[];
function routerForStory({invalidReference=false}={}){
 return {executeTask:async(task,{prompt})=>{
  if(task==='npc_quick_reply'){
   const me=JSON.parse(prompt.split('ICH:')[1].split('\n')[0]);
   speakers.push({id:me.id,prompt});
   const previous=prompt.includes('FRUEHER_GEHOERTE_AUSSAGEN:')?JSON.parse(prompt.split('FRUEHER_GEHOERTE_AUSSAGEN:')[1].split('\n')[0]):[];
   return {source:'live_api',provider:'gemini',model:'controlled-llm',inputTokens:25,outputTokens:12,text:JSON.stringify({text:
    me.id==='lea'?'Nora, ich mache mir Sorgen, dass Mia zu viel allein arbeitet.':
    me.id==='nora'&&previous.some(x=>x.speakerId==='lea')?'Lea, lass uns zusammen überlegen, wie wir Mia unterstützen können.':
    me.id==='nora'?'Vielleicht frage ich Mia, ob ich ihr helfen kann.':'Ja, wir können Mia gemeinsam fragen, wie es ihr geht.'})};
  }
  if(task==='resident_intention'){
   const actor=JSON.parse(prompt.split('MY_PERSONAL_STATE:')[1].split('\n')[0]);
   const heard=JSON.parse(prompt.split('MY_HEARD_CONVERSATIONS:')[1].split('\n')[0]);
   const remembered=heard.find(t=>t.listenerId===actor.id&&t.speakerId==='lea'&&t.text.includes('Mia'));
   const actions=JSON.parse(prompt.split('AVAILABLE:')[1].split('\n')[0]);
   const social=actions.find(a=>a.id==='SOCIAL:nora:lea');
   return {source:'live_api',provider:'gemini',model:'controlled-llm',inputTokens:33,outputTokens:16,
    text:JSON.stringify({actionId:actor.id==='nora'&&remembered&&social?social.id:'NONE',
     reason:remembered?'Ich möchte Lea fragen, wie wir Mia gemeinsam helfen können.':'Ich habe noch keinen Anlass.',
     heardTurnId:remembered?(invalidReference?'talk-999999999':remembered.id):null})};
  }
  throw Error(`Unexpected mock provider task ${task}`);
 }};
}
async function meeting(app){
 app.advance(112);
 assert.equal(app.intents.register(app.world,P07,{kind:'SOCIAL',personId:'lea',partnerId:'nora',traceId:'social-lea-nora-0001'}).accepted,true);
 app.advance(1);
 assert.equal(readySocialDialogue(app.world)?.speakerId,'lea');
}
async function makeMind(app,dir,opts={}){
 const port=app.portA8??await app.start();
 return new MindService({port,token,router:routerForStory(opts),enableSocialDialogue:true,
  decisionInterval:0,budgetPath:join(dir,'budget.json'),dailyDecisions:15});
}
test('follow-up: heard quote -> chosen real social intent -> journal, replay, then subsequent conversation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-a8-followup-'));const db=join(dir,'world.sqlite');let app;
 try{
  app=createSandboxServer({port:0,token,layoutRevision:'P07',databaseFile:db});
  const port=await app.start();app.portA8=port;
  await meeting(app);
  const mind=await makeMind(app,dir);
  assert.equal((await mind.step()).spoken,true);
  assert.equal((await mind.step()).spoken,true);
  assert.equal(readySocialDialogue(app.world),null);
  const heard=app.world.cognitionState().utterances.find(t=>t.listenerId==='nora'&&t.speakerId==='lea');
  assert.ok(heard,'Nora must have heard Lea');
  mind.lastPersonId='mia';
  const response=await mind.step();
  assert.equal(response.accepted,true,JSON.stringify(response));
  assert.equal(response.chosen,'SOCIAL:nora:lea',JSON.stringify(response));
  const record=app.world.cognitionState().recent.findLast(r=>r.kind==='INTENTION');
  assert.match(record.summary,new RegExp(`Gesprächsbezug ${heard.id}`));
  const pending=app.intents.status().pending.find(e=>e.personId==='nora');
  assert.equal(pending?.kind,'SOCIAL');assert.equal(pending?.partnerId,'lea');
  // The host, not the model, must execute movement and determine actual co-location.
  let socialReady=null;
  for(let i=0;i<4&&!socialReady;i++){app.advance(1);socialReady=readySocialDialogue(app.world);}
  assert.equal(socialReady?.speakerId,'nora','physical second appointment with Lea must be confirmed by world');
  assert.equal((await mind.step()).spoken,true);
  const NoraStatement=speakers.findLast(s=>s.id==='nora');
  assert.ok(NoraStatement?.prompt.includes('FRUEHER_GEHOERTE_AUSSAGEN:'),'speaker must retrieve prior heard conversation');
  assert.ok(NoraStatement?.prompt.includes('Lea') || NoraStatement?.prompt.includes('lea'));
  assert.equal((await mind.step()).spoken,true);
  const utterances=app.world.cognitionState().utterances;
  assert.deepEqual(utterances.map(x=>x.speakerId),['lea','nora','nora','lea']);
  assert.match(utterances[2].text,/Lea, lass uns zusammen überlegen/);
  assert.equal(app.intents.status().recent.findLast(x=>x.kind==='SOCIAL')?.reason,'DIALOGUE_EXCHANGED');
  const before=app.world.verify(); assert.notEqual(before.ok,false);
  await app.stop();app=null;
  app=createSandboxServer({port:0,token,layoutRevision:'P07',databaseFile:db});const restartedPort=await app.start();
  const restarted=await fetch(`http://127.0.0.1:${restartedPort}/api/cognition/conversation-history?personId=nora&expectedVersion=${app.world.frame().worldVersion}`,
   {headers:{Authorization:`Bearer ${token}`}}).then(r=>r.json());
  assert.equal(restarted.ok,true);
  assert.deepEqual(restarted.utterances.map(x=>x.speakerId),['lea','nora','nora','lea']);
  assert.equal(app.world.verify().stateHash,before.stateHash);
  assert.deepEqual(app.world.cognitionState().utterances.map(x=>x.speakerId),['lea','nora','nora','lea']);
  assert.match(app.world.cognitionState().recent.findLast(x=>x.kind==='INTENTION')?.summary??'',/Gesprächsbezug talk-/);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('A/B control: without a heard conversation the mind has no invented follow-up motive',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-a8-no-dialogue-'));let app;
 try{
  app=createSandboxServer({port:0,token,layoutRevision:'P07'});const port=await app.start();app.portA8=port;
  const mind=await makeMind(app,dir);
  mind.lastPersonId='mia';
  const res=await mind.step();
  assert.equal(res.accepted,true,JSON.stringify(res));
  assert.equal(res.chosen,'NONE');
  assert.equal(app.intents.status().pending.length,0);
  assert.doesNotMatch(app.world.cognitionState().recent.findLast(x=>x.kind==='INTENTION').summary,/Gesprächsbezug/);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('forged heard reference cannot authorize an otherwise valid social action',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-a8-forged-'));let app;
 try{
  app=createSandboxServer({port:0,token,layoutRevision:'P07'});const port=await app.start();app.portA8=port;
  await meeting(app);
  const mind=await makeMind(app,dir,{invalidReference:true});
  assert.equal((await mind.step()).spoken,true);
  assert.equal((await mind.step()).spoken,true);
  mind.lastPersonId='mia';
  const res=await mind.step();
  assert.equal(res.accepted,false);assert.equal(res.reason,'INVALID_HEARD_REFERENCE');
  assert.equal(app.intents.status().pending.length,0);
  assert.equal(app.world.cognitionState().recent.findLast(x=>x.kind==='INTENTION').outcome,'REJECTED');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
