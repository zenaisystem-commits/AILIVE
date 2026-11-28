/** Versioned, private Studio settings. No user-supplied shell arguments or URLs. */
import {getSetting,saveSetting} from '../alpha-local-settings.mjs';
const name='STUDIO_PROFILE';
export const defaultSettings=()=>({schema:1,offlineTick:1000,sandboxTick:1000,geminiModel:'gemini-3.1-flash-lite',geminiDaily:60,geminiDayMicro:50000,geminiMonthMicro:1000000,radiumMicro:250000,worldProfile:'V1',mindProvider:'GEMINI',ollamaModel:'llama3',enableSocialDialogue:false,eventDrivenTrigger:false});
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateSettings(value){
 const keys=Object.keys(defaultSettings());
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k))||value.schema!==1||![1000,10000,60000].includes(value.offlineTick)||![1000,10000,60000].includes(value.sandboxTick)||!['gemini-3.1-flash-lite','gemini-3.5-flash-lite'].includes(value.geminiModel)||!integer(value.geminiDaily,1,100)||!integer(value.geminiDayMicro,0,10000000)||!integer(value.geminiMonthMicro,0,100000000)||!integer(value.radiumMicro,0,2000000)||!['V1','V2'].includes(value.worldProfile)||!['GEMINI','OLLAMA'].includes(value.mindProvider)||typeof value.ollamaModel!=='string'||value.ollamaModel.length<1||value.ollamaModel.length>64||typeof value.enableSocialDialogue!=='boolean'||typeof value.eventDrivenTrigger!=='boolean')throw Error('INVALID_STUDIO_SETTINGS');
 return Object.fromEntries(keys.map(k=>[k,value[k]]));
}
export function loadStudioSettings(root){try{return validateSettings(JSON.parse(getSetting(root,name)));}catch(e){if(e.code==='ENOENT')return null;throw Error('INVALID_STUDIO_SETTINGS');}}
export function saveStudioSettings(root,value){saveSetting(root,name,JSON.stringify(validateSettings(value)));}
export function budgetEnv(value){return {ALW_ALPHA_GEMINI_MODEL:value.geminiModel,ALW_ALPHA_GEMINI_DAILY:String(value.geminiDaily),ALW_ALPHA_GEMINI_DAY_MICROUSD:String(value.geminiDayMicro),ALW_ALPHA_GEMINI_MONTH_MICROUSD:String(value.geminiMonthMicro),ALW_DEVELOPER_BUDGET_USD:String(value.radiumMicro/1e6)};}
export function menuProfileEnv(action,value){
 if(action==='live')return {...(value?budgetEnv(value):{}),ALW_AUTO_TICK_MS:'60000',...(value?.worldProfile==='V2'?{ALW_ALPHA_HOME_V2:'1'}:{}),...(value?.mindProvider==='OLLAMA'?{ALW_MIND_PROVIDER:'ollama',ALW_OLLAMA_MODEL:value.ollamaModel??'llama3'}:{}),...(value?.enableSocialDialogue?{ALW_SOCIAL_DIALOGUE:'1'}:{}),...(value?.eventDrivenTrigger?{ALW_MIND_EVENT_DRIVEN:'1'}:{})};
 if(value&&['offline','sandbox'].includes(action))return {ALW_AUTO_TICK_MS:String(action==='offline'?value.offlineTick:value.sandboxTick)};
 return {};
}
