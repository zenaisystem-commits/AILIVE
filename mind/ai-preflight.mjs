#!/usr/bin/env node
/** No-world preflight for Gemini resident Mind. No HTTP except with --live. */
import {readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MultiAccountLlmRouter} from './llm-router.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
if(args.length!==1||!['--check','--mock','--live'].includes(args[0])){
 console.error('Usage: node mind/ai-preflight.mjs --check|--mock|--live');process.exit(2);
}
const mode=args[0];
const cfg=JSON.parse(readFileSync(join(root,'providers.config.json'),'utf8'));
// Diagnostics must neither write the user's Mind quota nor touch a world save.
cfg.costOptimizations={...cfg.costOptimizations,persistCacheInSqlite:false,enableResponseCache:false};
const provider=cfg.providers?.gemini;
if(!provider?.enabled)throw Error('GEMINI_DISABLED_IN_CONFIG');
const eligible=provider.accounts.filter(a=>a.enabled!==false&&(process.env[a.apiKeyEnv]||
  (a.apiKeyEnv==='GEMINI_API_KEY_1'&&process.env.GEMINI_API_KEY)));
console.log(`Gemini-Mind · konfigurierte Konten: ${provider.accounts.length}, Schlüssel erkannt: ${eligible.length} (Werte werden nicht ausgegeben)`);
if(mode==='--check'){
 console.log('CHECK: nur Konfiguration geprüft; keine API-Anfrage, kein Test einer realen Verbindung.');
 process.exit(0);
}
const fakeKey='preflight-test-only';
const account=mode==='--mock'?{...provider.accounts[0],apiKeyEnv:'ALW_PREFLIGHT_FAKE_KEY'}:eligible[0];
if(!account){
 console.error('LIVE NICHT GESTARTET: Kein GEMINI_API_KEY oder GEMINI_API_KEY_1/_2/_3 gefunden.');
 process.exit(2);
}
const selectedModel='gemini-3.5-flash-lite';
// Exactly one account, one model, one endpoint. Live preflight may cost tokens.
const testCfg={
 globalSettings:{...cfg.globalSettings,autoFallbackToEntireReservoir:false,fallbackToOfflineRules:false,
  requestTimeoutMs:20000},
 costOptimizations:{...cfg.costOptimizations,minSignificanceForLlmCall:0},
 providers:{gemini:{...provider,accounts:[account],models:{[selectedModel]:provider.models[selectedModel]}}},
 taskRouting:{resident_intention:{maxOutputTokens:96,requireJsonOutput:true,temperature:0.1,
  cascade:[{provider:'gemini',model:selectedModel,accountPool:[account.id]}]}}
};
const env=mode==='--mock'?{ALW_PREFLIGHT_FAKE_KEY:fakeKey}:process.env;
let calls=0;
const mockFetch=async(url,options)=>{
 calls++;
 if(url!=='https://generativelanguage.googleapis.com/v1beta/interactions'||
  options.headers['x-goog-api-key']!==fakeKey||JSON.parse(options.body).store!==false)
  throw Error('MOCK_REQUEST_CONTRACT_INVALID');
 return {ok:true,status:200,json:async()=>({
  steps:[{type:'model_output',content:[{type:'text',text:'{"actionId":"NONE","reason":"Diagnose erfolgreich","idea":"Einen Spaziergang planen"}'}]}],
  usage:{input_tokens:24,output_tokens:20}
 })};
};
const router=new MultiAccountLlmRouter({configObject:testCfg,env,fetchImpl:mode==='--mock'?mockFetch:globalThis.fetch});
const result=await router.executeTask('resident_intention',{
 prompt:'Antworte ausschließlich mit JSON: {"actionId":"NONE","reason":"Diagnose erfolgreich","idea":"Ich möchte meine Welt erkunden"}. Keine Weltaktionen ausführen.',
 requireJson:true,significance:1,cacheScope:{worldId:'preflight',personId:'diagnostic',worldVersion:'0',sensitive:true}
});
if(result.source!=='live_api'){
 console.error(`FEHLER: Kein erfolgreicher Provider-Aufruf (${result.source}); Details zu Schlüsseln werden nicht ausgegeben.`);
 process.exit(1);
}
let decision;
try{decision=JSON.parse(result.text);}catch{decision=null;}
if(decision?.actionId!=='NONE'||typeof decision.reason!=='string'){
 console.error('FEHLER: Antwort hat nicht das erwartete JSON-Format oder actionId ist nicht NONE.');process.exit(1);
}
console.log(`${mode==='--mock'?'MOCK':'LIVE'} OK: Gemini=${result.model}, JSON=${decision.actionId}, inputTokens=${result.inputTokens??'unbekannt'}, outputTokens=${result.outputTokens??'unbekannt'}, HTTP-Aufrufe=${mode==='--mock'?calls:'maximal 1'}.`);
console.log('Dieser Test erzeugt weder Spielstand noch Weltaktion.');
