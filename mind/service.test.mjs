import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';
import {MultiAccountLlmRouter} from './llm-router.mjs';
import {MindService,createMindFromEnvironment} from './service.mjs';

const token='mind-integration-test-123456789';
const makeRouter=(onCall)=>new MultiAccountLlmRouter({configObject:{
 globalSettings:{strictFreeTierOnly:true,fallbackToOfflineRules:true,requestTimeoutMs:2000,autoFallbackToEntireReservoir:false},
 costOptimizations:{persistCacheInSqlite:false,enableResponseCache:false,minSignificanceForLlmCall:0},
 providers:{gemini:{enabled:true,apiFormat:'gemini_interactions',baseUrl:'https://mock.example/interactions',
  models:{mock:{enabled:true,freeTierEligible:true}},
  accounts:[{id:'mock',apiKeyEnv:'MOCK_KEY',tier:'free',allowedTasks:['resident_intention'],dailyRequestLimitHint:4,minuteRequestLimitHint:4}]}},
 taskRouting:{resident_intention:{requireJsonOutput:true,maxOutputTokens:120,cascade:[{provider:'gemini',model:'mock',accountPool:['mock']}]}}
 },env:{MOCK_KEY:'not-a-real-token'},fetchImpl:async(url,options)=>{
  assert.equal(url,'https://mock.example/interactions');
  assert.equal(options.headers['x-goog-api-key'],'not-a-real-token');
  const parsed=JSON.parse(options.body);
  assert.ok(!parsed.input.includes('private-not-shared'));
  onCall?.(parsed.input);
  return {ok:true,status:200,json:async()=>({steps:[{type:'model_output',content:[{type:'text',text:'{"actionId":"ROAM:lea","reason":"Hof erkunden","x":28,"y":12}'}]}]})};
 }});

test('old multi-account router -> external mind -> validated intent -> journal -> canonical movement',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-rebuild-'));
 let app,serverPort,calls=0;
 try{
  app=createSandboxServer({databaseFile:join(dir,'world.sqlite'),port:0,token});serverPort=await app.start();
  const router=makeRouter(()=>{calls++});
  const service=new MindService({port:serverPort,token,router,budgetPath:join(dir,'quota.json'),dailyDecisions:2});
  const decision=await service.step();
  assert.equal(decision.source,'live_api');assert.equal(decision.accepted,true,JSON.stringify(decision));
  assert.equal(decision.chosen,'ROAM:lea');
  assert.equal(calls,1);
  let state=app.world.cognitionState();assert.equal(state.recorded,1);
  assert.equal(state.byKind.INTENTION,1);assert.equal(state.byProvider.gemini,1);
  assert.equal(state.recent[0].promptHash.length,64);
  assert.equal(app.intents.status().pending.length,1);
  assert.equal((await service.step()).source,'not_due');
  const before=app.world.snapshot().simMinute;
  let status=await fetch(`http://127.0.0.1:${serverPort}/api/state`).then(r=>r.json());
  const response=await fetch(`http://127.0.0.1:${serverPort}/api/advance`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({minutes:5,expectedVersion:status.world.version})});
  assert.equal(response.status,200,JSON.stringify(await response.json()));
  assert.equal(app.world.snapshot().simMinute,before+5);
  assert.equal(app.intents.status().counters.executed,0,'Accepted move is not finished');
  assert.equal(app.intents.status().pending[0].stage,'ACTIVE');
  assert.ok(app.world.verify().ok!==false);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:join(dir,'world.sqlite'),port:0,token});await app.start();
  assert.equal(app.world.cognitionState().recorded,1);
  assert.equal(app.world.cognitionState().intentLedger.pending.lea.stage,'ACTIVE','Intent survives restart');
  assert.equal(app.world.snapshot().simMinute,before+5);
  assert.equal(JSON.parse(readFileSync(join(dir,'quota.json'),'utf8')).used,1);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('no API key -> no mind activation, no external model request',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-mind-no-key-'));
 try{
  const configPath=join(dir,'providers.config.json');
  const config=JSON.parse(readFileSync(join(import.meta.dirname,'providers.config.json'),'utf8'));
  config.costOptimizations.sqliteCachePath='quota.sqlite';
  writeFileSync(configPath,JSON.stringify(config));
  const r=createMindFromEnvironment({port:4242,token,env:{ALW_AI_ENABLED:'1'},configPath});
  assert.equal(r.enabled,false);assert.equal(r.available,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('rejected LLM action never becomes a world command',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-reject-'));let app;
 try{
  app=createSandboxServer({port:0,token});const port=await app.start();
  const router={executeTask:async()=>({source:'live_api',provider:'gemini',model:'mock',text:'{"actionId":"DELETE_WORLD","reason":"no"}'})};
  const service=new MindService({port,token,router,budgetPath:join(dir,'quota.json')});
  const res=await service.step();assert.equal(res.accepted,false);
  assert.equal(app.intents.status().pending.length,0);
  assert.equal(app.world.cognitionState().byKind.INTENTION,1);
  assert.equal(app.world.cognitionState().recent[0].outcome,'REJECTED');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('unknown model provider must never register an executable intention',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-unsupported-provider-'));let app;
 try{
  app=createSandboxServer({port:0,token});const port=await app.start();
  const before=app.world.verify();
  const service=new MindService({port,token,budgetPath:join(dir,'quota.json'),router:{
   executeTask:async()=>({source:'live_api',provider:'untrusted_provider',model:'mock',
     text:'{"actionId":"ROAM:lea","reason":"foo","x":28,"y":12}'})
  }});
  const result=await service.step();
  assert.equal(result.source,'unsupported_provider');
  assert.equal(app.intents.status().pending.length,0,'unsupported provider may not register a task');
  assert.equal(app.world.cognitionState().recorded,0,'unsupported provider may not journal an accepted decision');
  assert.deepEqual(app.world.verify(),before,'no canonical mutation may be committed');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('multi-account Gemini failover selects the second configured credential after 429',async()=>{
 const cfg=JSON.parse(readFileSync(join(import.meta.dirname,'providers.config.json'),'utf8'));
 cfg.providers.gemini.baseUrl='https://mock.example/interactions';
 cfg.costOptimizations.persistCacheInSqlite=false;
 cfg.providers.gemini.accounts[0].dailyRequestLimitHint=2;
 const keys=[];
 const router=new MultiAccountLlmRouter({configObject:cfg,
  env:{GEMINI_API_KEY_1:'account-one',GEMINI_API_KEY_2:'account-two'},
  fetchImpl:async(_url,req)=>{
   keys.push(req.headers['x-goog-api-key']);
   if(keys.length===1)return {ok:false,status:429};
   return {ok:true,status:200,json:async()=>({steps:[{type:'model_output',content:[{type:'text',text:'{"actionId":"NONE","reason":"okay"}'}]}]})};
  }});
 const result=await router.executeTask('resident_intention',{prompt:'Waehle eine Aktion',requireJson:true});
 assert.equal(result.source,'live_api');assert.equal(result.accountId,'gemini_acc_2');
 assert.deepEqual(keys,['account-one','account-two']);
});

test('daily decision gate blocks a model call without touching the world',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-quota-'));let app,calls=0;
 try{
  app=createSandboxServer({port:0,token});const port=await app.start();
  const service=new MindService({port,token,router:{executeTask:async()=>{calls++;throw Error('must not call');}},
    budgetPath:join(dir,'quota.json'),dailyDecisions:0});
  assert.equal((await service.step()).source,'budget_exhausted');
  assert.equal(calls,0);assert.equal(app.world.cognitionState().recorded,0);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});


test('mind budget fails closed on corrupt or unreadable quota records',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-budget-guard-'));let app,calls=0;
 try{
  app=createSandboxServer({port:0,token});const port=await app.start();
  const path=join(dir,'quota.json');
  const service=new MindService({port,token,
   router:{executeTask:async()=>{calls++;throw Error('provider must never be contacted');}},
   budgetPath:path,dailyDecisions:20});
  for(const invalid of ['{broken','{"day":"2026-11-19","used":-1}',
   '{"day":"2026-11-19","used":"0"}', '{"day":"not-a-date","used":0}']){
   writeFileSync(path,invalid);
   await assert.rejects(service.step(),/MIND_BUDGET_INVALID/);
   assert.equal(calls,0,'invalid quota must never reach the API provider');
   assert.equal(app.world.cognitionState().recorded,0);
  }
  writeFileSync(path,JSON.stringify({day:'2020-01-01',used:20}));
  assert.equal(service.quota().used,0,'valid previous day can reset');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
