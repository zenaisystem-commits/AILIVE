import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MultiAccountLlmRouter} from './llm-router.mjs';
import {MindService} from './service.mjs';
import {createSandboxServer} from '../simulation/sandbox-web/server.mjs';

const cfg=(format,endpoint)=>({
 globalSettings:{strictFreeTierOnly:true,autoFallbackToEntireReservoir:false,fallbackToOfflineRules:false,requestTimeoutMs:2000},
 costOptimizations:{persistCacheInSqlite:false,enableResponseCache:false,minSignificanceForLlmCall:0},
 providers:{gemini:{enabled:true,apiFormat:format,baseUrl:endpoint,
  models:{'gemini-3.5-flash-lite':{enabled:true,freeTierEligible:true}},
  accounts:[{id:'gemini_acc_1',apiKeyEnv:'GEMINI_API_KEY_1',tier:'free',allowedTasks:['resident_intention']}]}},
 taskRouting:{resident_intention:{requireJsonOutput:true,maxOutputTokens:120,
  cascade:[{provider:'gemini',model:'gemini-3.5-flash-lite',accountPool:['gemini_acc_1']}]}}
});

test('Interactions sends stateless JSON request with header-only key and returns measured usage',async()=>{
 const calls=[];
 const router=new MultiAccountLlmRouter({configObject:cfg('gemini_interactions','https://generativelanguage.googleapis.com/v1beta/interactions'),
  env:{GEMINI_API_KEY_1:'test-secret-header-only'},fetchImpl:async(url,opts)=>{
   calls.push({url,opts});
   return {ok:true,status:200,json:async()=>({steps:[{type:'model_output',content:[{type:'text',text:'{"actionId":"NONE","reason":"ruhig"}'}]}],
    status:'completed',usage:{total_input_tokens:321,total_output_tokens:19}})};
  }});
 const r=await router.executeTask('resident_intention',{prompt:'Gedanke',requireJson:true});
 assert.equal(calls.length,1);
 assert.equal(calls[0].url.includes('test-secret'),false);
 assert.equal(calls[0].opts.headers['x-goog-api-key'],'test-secret-header-only');
 assert.equal(JSON.parse(calls[0].opts.body).store,false);
 assert.equal(JSON.parse(calls[0].opts.body).response_format.mime_type,'application/json');
 assert.equal(r.source,'live_api');assert.equal(r.inputTokens,321);assert.equal(r.outputTokens,19);
});

test('Native Gemini fallback uses header not query key, JSON MIME, all text parts and provider usage',async()=>{
 const calls=[];
 const router=new MultiAccountLlmRouter({configObject:cfg('gemini_native','https://generativelanguage.googleapis.com/v1beta/models'),
  env:{GEMINI_API_KEY_1:'private-gemini-test-key'},fetchImpl:async(url,opts)=>{
   calls.push({url,opts});
   return {ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'{"actionId":'},{text:'"NONE","reason":"okay"}'}]}}],
    usageMetadata:{promptTokenCount:51,candidatesTokenCount:15}})};
  }});
 const r=await router.executeTask('resident_intention',{prompt:'Gedanke',requireJson:true});
 assert.equal(calls.length,1);
 assert.ok(calls[0].url.endsWith('/gemini-3.5-flash-lite:generateContent'));
 assert.ok(!calls[0].url.includes('key='));
 assert.equal(calls[0].opts.headers['x-goog-api-key'],'private-gemini-test-key');
 assert.equal(JSON.parse(calls[0].opts.body).generationConfig.responseMimeType,'application/json');
 assert.equal(JSON.parse(r.text).actionId,'NONE');
 assert.equal(r.inputTokens,51);assert.equal(r.outputTokens,15);
});

test('non-executable personal idea and real token usage are journaled and replayed, not executed',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-mind-intention-'));let app;
 const token='alw-ai-idea-test-token-123456';
 const db=join(dir,'world.sqlite');
 try{
  app=createSandboxServer({databaseFile:db,port:0,token});const port=await app.start();
  const mind=new MindService({port,token,budgetPath:join(dir,'mind-quota.json'),dailyDecisions:1,
   router:{executeTask:async()=>({source:'live_api',provider:'gemini',model:'gemini-3.5-flash-lite',
    text:'{"actionId":"NONE","reason":"Ich denke nach","idea":"Ich möchte eine kleine Werkstatt eröffnen"}',
    inputTokens:424,outputTokens:59})}});
  const res=await mind.step();assert.equal(res.accepted,true);assert.equal(res.chosen,'NONE');
  let cognition=app.world.cognitionState();assert.equal(cognition.recorded,1);
  assert.equal(cognition.inputTokens,424);assert.equal(cognition.outputTokens,59);
  assert.match(cognition.recent[0].summary,/eigene Idee: Ich möchte eine kleine Werkstatt eröffnen/);
  assert.equal(app.intents.status().pending.length,0,'an idea is not an executable intent');
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,port:0,token});await app.start();
  cognition=app.world.cognitionState();assert.equal(cognition.recorded,1);
  assert.equal(cognition.inputTokens,424);
  assert.equal(cognition.outputTokens,59);
  assert.equal(app.intents.status().pending.length,0);
 } finally {if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('incomplete Gemini interaction is rejected without fabricated success',async()=>{
 const router=new MultiAccountLlmRouter({configObject:cfg('gemini_interactions','https://generativelanguage.googleapis.com/v1beta/interactions'),
  env:{GEMINI_API_KEY_1:'test-secret-header-only'},fetchImpl:async()=>({ok:true,status:200,json:async()=>({status:'incomplete',
   steps:[{type:'model_output',content:[{type:'text',text:'{\"actionId\":\"NONE\"}'}]}]})})});
 const r=await router.executeTask('resident_intention',{prompt:'test',requireJson:true});
 assert.equal(r.source,'exhausted');
});
