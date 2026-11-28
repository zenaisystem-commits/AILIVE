import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
import {alphaHomeOptions,ALPHA_HOME_ID} from '../simulation/sandbox-web/alpha-home-profile.mjs';
import {MindService} from '../mind/service.mjs';
import {prepareAlphaSave} from '../simulation/sandbox-web/alpha-home-save.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const operator='operator-test-token-01234567890',mindToken='mind-private-test-token-01234567890';
test('Gemini observation scopes model writes separately from operator; records a real host decision',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-gemini-'));
 const save=prepareAlphaSave(dir);
 const app=createSandboxServer({databaseFile:save.db,requireNewWorld:true,...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID,observationOnly:true,observationMindToken:mindToken,token:operator,port:0,autoTickMs:60000,operationsView:()=>({test:true})});
 try{
 const port=await app.start();
 const request=async(path,token,body)=>fetch(`http://127.0.0.1:${port}${path}`,{method:body===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 for(const [path,body] of [['/api/clock',{running:false}],['/api/advance',{minutes:1}],['/api/settlement/construction/propose',{}],['/api/cognition/speak',{}]])assert.equal((await request(path,mindToken,body)).status,403,path);
 assert.equal((await request('/api/cognition/heartbeat',operator,{active:true})).status,403);
 assert.equal((await request('/api/cognition/perceive',mindToken)).status,200);
 assert.equal((await request('/api/verify',mindToken)).status,403);
 assert.equal((await request('/api/alpha/operations',mindToken)).status,403);assert.equal((await request('/api/alpha/operations',operator)).status,200);
 let calls=0;
 const mind=new MindService({port,token:mindToken,enableBeliefEvidence:true,residentOnly:true,budgetPath:join(dir,'quota.json'),dailyDecisions:1,router:{executeTask:async()=>{calls++;return {source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"NONE","reason":"Testentscheidung"}'};}}});
 const result=await mind.step();assert.equal(result.source,'live_api',JSON.stringify(result));assert.equal(result.accepted,true);assert.equal(calls,1);assert.equal(app.world.cognitionState().recent.at(-1).provider,'gemini');
 assert.equal(app.world.verify().ok!==false,true);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('Alpha cost guard and compact Gemini prompt run through a real host with mock network',async()=>{
 const {createAlphaGeminiMind}=await import('../mind/service.mjs');
 const dir=mkdtempSync(join(tmpdir(),'alw-gemini-budget-world-'));const save=prepareAlphaSave(dir);
 const app=createSandboxServer({databaseFile:save.db,requireNewWorld:true,...alphaHomeOptions(),alphaHomeProfile:ALPHA_HOME_ID,observationOnly:true,observationMindToken:mindToken,token:operator,port:0,autoTickMs:60000});
 try{const port=await app.start();let calls=0;const events=[];
 const mind=createAlphaGeminiMind({port,token:mindToken,dataDir:join(dir,'mind'),env:{GEMINI_API_KEY:'fake-key'},onUsage:x=>events.push(x),fetchImpl:async(url,options)=>{
  if(String(url).startsWith('http://127.0.0.1:'))return fetch(url,options);
  calls++;const body=JSON.parse(options.body);assert.equal(body.model,'gemini-3.1-flash-lite');assert.equal(body.generation_config.thinking_level,'minimal');assert.equal(body.generation_config.max_output_tokens,128);assert.equal(body.store,false);assert.ok(!body.input.includes('TRADE_PROPOSE heisst'));assert.ok(body.input.includes('MY_VERIFIED_MEMORIES:'));assert.ok(body.input.includes('AVAILABLE:'));
  return {ok:true,status:200,json:async()=>({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'{"actionId":"NONE","reason":"Test"}'}]}],usage:{total_input_tokens:100,total_output_tokens:20,total_thought_tokens:10}})};
 }});const result=await mind.step();assert.equal(result.source,'live_api',JSON.stringify(result));assert.equal(result.accepted,true);assert.equal(calls,1);assert.equal(events[0].microUSD,70);assert.equal(events[0].thoughtTokens,10);assert.equal(mind.alphaBudgetStatus().day.calls,1);assert.equal(mind.alphaBudgetStatus().day.micro,70);assert.ok(app.world.verify().ok!==false);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});
