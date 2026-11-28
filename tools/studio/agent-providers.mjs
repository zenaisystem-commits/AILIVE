/** Fixed upstreams, no arbitrary URL, tool execution or automatic provider fallback. */
import {getSetting,saveSetting} from '../alpha-local-settings.mjs';
import {config} from '../developer-agent/config.mjs';
export const agentProviders=Object.freeze(['RADIUM','GEMINI','OPENAI','ANTHROPIC','OPENROUTER']);
export const defaultAgentProfile=()=>({provider:'RADIUM',model:'tycho-1.0',inputPerMillion:0.1,outputPerMillion:1.5,rounds:2});
export function validateAgentProfile(p){
 if(!p||typeof p!=='object'||Object.keys(p).length!==5||!agentProviders.includes(p.provider)||typeof p.model!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,159}$/.test(p.model)||(/^sk[-_]/i.test(p.model)||/^AIza/.test(p.model))||p.model.includes('..')||p.model.includes('//')||p.provider!=='OPENROUTER'&&p.model.includes('/')||![2,3].includes(p.rounds)||![p.inputPerMillion,p.outputPerMillion].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000))throw Error('INVALID_AGENT_PROFILE');
 if(p.provider==='RADIUM'){const spec=config.radium.models[p.model];if(!spec||p.inputPerMillion<spec.inputPer1M||p.outputPerMillion<spec.outputPer1M)throw Error('INVALID_AGENT_PROFILE');}
 return {provider:p.provider,model:p.model,inputPerMillion:p.inputPerMillion,outputPerMillion:p.outputPerMillion,rounds:p.rounds};
}
export const agentRoles=Object.freeze(['planner','researcher','developer','reviewer']);
export function validateStudioAgentProfile(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('INVALID_AGENT_PROFILE');
 const {roles,...base}=p;const value=validateAgentProfile(base);
 if(roles===undefined)return value;
 if(!roles||typeof roles!=='object'||Array.isArray(roles)||Object.keys(roles).length!==agentRoles.length||!agentRoles.every(r=>Object.hasOwn(roles,r)))throw Error('INVALID_AGENT_PROFILE');
 return {...value,roles:Object.fromEntries(agentRoles.map(r=>[r,roles[r]===null?null:validateAgentProfile(roles[r])]))};
}
export function roleProfiles(p){const value=validateStudioAgentProfile(p);const {roles,...base}=value;return roles?agentRoles.map(role=>({role,profile:roles[role]??base})):[];}
export function loadAgentProfile(root){try{return validateStudioAgentProfile(JSON.parse(getSetting(root,'STUDIO_AGENT_PROFILE')));}catch(e){if(e.code==='ENOENT')return null;throw Error('INVALID_AGENT_PROFILE');}}
export function saveAgentProfile(root,p,env={}){const value=validateStudioAgentProfile(p);const models=[value.model,...roleProfiles(value).map(r=>r.profile.model)];for(const name of agentProviders){const key=agentKey(root,name,env);let saved;try{saved=getSetting(root,name);}catch(e){if(e.code!=='ENOENT')throw e;}if([key,saved].some(k=>k&&models.some(m=>m.includes(k))))throw Error('INVALID_AGENT_PROFILE');}saveSetting(root,'STUDIO_AGENT_PROFILE',JSON.stringify(value));}
export function agentKey(root,provider,env={}){if(!agentProviders.includes(provider))throw Error('INVALID_AGENT_PROFILE');let key=env[provider+'_API_KEY'];if(!key)try{key=getSetting(root,provider);}catch(e){if(e.code!=='ENOENT')throw e;}return typeof key==='string'&&key.length>=10&&key.length<=4096&&!/[\x00-\x20\x7f]/.test(key)?key:null;}
export function requestSpec(profile,key,system,prompt,max){const p=validateAgentProfile(profile);const headers={'Content-Type':'application/json'};let url,body;
 if(p.provider==='GEMINI'){url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.model)}:generateContent`;headers['x-goog-api-key']=key;body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:max,responseMimeType:'application/json'}};}
 else if(['RADIUM','ANTHROPIC'].includes(p.provider)){url=p.provider==='RADIUM'?'https://api.radium.cloud/v1/messages':'https://api.anthropic.com/v1/messages';headers['x-api-key']=key;headers['anthropic-version']='2023-06-01';body={model:p.model,max_tokens:max,system,messages:[{role:'user',content:prompt}]};}
 else {url=p.provider==='OPENAI'?'https://api.openai.com/v1/chat/completions':'https://openrouter.ai/api/v1/chat/completions';headers.Authorization='Bearer '+key;body={model:p.model,messages:[{role:'system',content:system},{role:'user',content:prompt}],...(p.provider==='OPENAI'?{max_completion_tokens:max,store:false}:{max_tokens:max,provider:{allow_fallbacks:false}})};}
 return {url,headers,body};}
async function boundedJson(response){if(!response.body)throw Error('INVALID_PROVIDER_RESPONSE');const reader=response.body.getReader();let bytes=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>262144)throw Error('INVALID_PROVIDER_RESPONSE');chunks.push(Buffer.from(value));}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}finally{await reader.cancel().catch(()=>{});}}
export async function completeAgent({profile,key,system,prompt,max=2048,fetchImpl=fetch}){const {url,headers,body}=requestSpec(profile,key,system,prompt,max);const r=await fetchImpl(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(30000)});if(!r.ok){await r.body?.cancel().catch(()=>{});throw Error('AGENT_HTTP_'+r.status);}const d=await boundedJson(r);let text,stop;
 if(profile.provider==='GEMINI'){const c=d.candidates?.[0];text=c?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');stop=c?.finishReason;if(stop!=='STOP')throw Error('INVALID_PROVIDER_RESPONSE');}
 else if(['RADIUM','ANTHROPIC'].includes(profile.provider)){text=d.content?.filter(x=>x.type==='text').map(x=>x.text).join('');stop=d.stop_reason;if(stop!=='end_turn')throw Error('INVALID_PROVIDER_RESPONSE');}
 else {const c=d.choices?.[0];text=c?.message?.content;stop=c?.finish_reason;if(stop!=='stop')throw Error('INVALID_PROVIDER_RESPONSE');}
 if(typeof text!=='string'||!text||Buffer.byteLength(text)>16000)throw Error('INVALID_PROVIDER_RESPONSE');return text;
}
