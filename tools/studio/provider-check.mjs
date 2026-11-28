/** Metadata-only probe; no generation, project data, redirects, or returned provider body. */
import {getSetting} from '../alpha-local-settings.mjs';
const endpoints=Object.freeze({GEMINI:'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',RADIUM:'https://api.radium.cloud/v1/models',OPENAI:'https://api.openai.com/v1/models',ANTHROPIC:'https://api.anthropic.com/v1/models?limit=1',OPENROUTER:'https://openrouter.ai/api/v1/key',OLLAMA:'http://127.0.0.1:11434/api/tags'});
export async function checkProvider({root,provider,env,fetchImpl=fetch}){
 if(!Object.hasOwn(endpoints,provider))throw Error('INVALID_PROVIDER');
 if(provider==='OLLAMA'){
  const url=env?.OLLAMA_BASE_URL?`${String(env.OLLAMA_BASE_URL).replace(/\/$/,'')}/api/tags`:endpoints.OLLAMA;
  try{
   const r=await fetchImpl(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(4000)});
   if(r.body)await r.body.cancel().catch(()=>{});
   return {provider,status:r.ok?'reachable':'http_error',http:r.status,localZeroCost:true};
  }catch{return {provider,status:'network_error',localZeroCost:true};}
 }
 let key=env[provider+'_API_KEY'];
 if(!key){try{key=getSetting(root,provider);}catch(e){if(e.code!=='ENOENT')throw Error('UNSAFE_LOCAL_SETTINGS');}}
 if(!key)return {provider,status:'missing'};
 if(typeof key!=='string'||key.length>4096||/[\x00-\x20\x7f]/.test(key))return {provider,status:'invalid'};
 const headers=provider==='GEMINI'?{'x-goog-api-key':key}:['OPENAI','OPENROUTER'].includes(provider)?{Authorization:'Bearer '+key}:{'x-api-key':key,'anthropic-version':'2023-06-01'};
 try{
  const r=await fetchImpl(endpoints[provider],{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(8000)});
  if(r.body)await r.body.cancel().catch(()=>{});
  const status=r.ok?'reachable':r.status===401||r.status===403?'denied':r.status===404||r.status===405?'unsupported':r.status===429?'limited':'http_error';
  return {provider,status,http:r.status};
 }catch{return {provider,status:'network_error'};}
}
