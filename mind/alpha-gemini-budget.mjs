/** Alpha-only dispatch budget; no prompts, keys or responses persisted. */
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
export const ALPHA_MODELS=Object.freeze({'gemini-3.1-flash-lite':{input:.25,output:1.5},'gemini-3.5-flash-lite':{input:.30,output:2.5}});
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function alphaGeminiSettings(env=process.env){
 const model=env.ALW_ALPHA_GEMINI_MODEL??'gemini-3.1-flash-lite',daily=Number(env.ALW_ALPHA_GEMINI_DAILY??60),dayMicro=Number(env.ALW_ALPHA_GEMINI_DAY_MICROUSD??50000),monthMicro=Number(env.ALW_ALPHA_GEMINI_MONTH_MICROUSD??1000000);
 if(!Object.hasOwn(ALPHA_MODELS,model)||!integer(daily,1,100)||!integer(dayMicro,0,10000000)||!integer(monthMicro,0,100000000))throw Error('INVALID_ALPHA_GEMINI_BUDGET');
 return {model,daily,dayMicro,monthMicro};
}
const pacificDay=now=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
const metric=(raw,...keys)=>keys.map(k=>raw?.[k]).find(v=>integer(v,0,100000000))??null;
export function createAlphaBudget({file,settings,fetchImpl=globalThis.fetch,now=Date.now,onUsage=()=>{}}){
 mkdirSync(dirname(file),{recursive:true,mode:0o700});
 const db=new DatabaseSync(file);db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS alpha_requests(id INTEGER PRIMARY KEY, day TEXT NOT NULL, at INTEGER NOT NULL, model TEXT NOT NULL, micro INTEGER NOT NULL CHECK(micro>=0), status TEXT NOT NULL, input_tokens INTEGER, output_tokens INTEGER, thought_tokens INTEGER); CREATE INDEX IF NOT EXISTS alpha_requests_day ON alpha_requests(day);');
 const rate=ALPHA_MODELS[settings.model];
 const sum=prefix=>db.prepare('SELECT count(*) AS calls, coalesce(sum(micro),0) AS micro FROM alpha_requests WHERE day LIKE ?').get(prefix+'%');
 function reserve(body){
  const at=now(),day=pacificDay(at),month=day.slice(0,7),max=body.generation_config?.max_output_tokens;
  if(body.model!==settings.model||typeof body.input!=='string'||!integer(max,1,160)||body.store!==false||body.tools)throw Error('ALPHA_API_PAYLOAD_FORBIDDEN');
  // Conservative local estimate (UTF-8 bytes + protocol and output allowance), not a billing guarantee.
  const micro=Math.ceil((Buffer.byteLength(body.input,'utf8')+256)*rate.input+(max+128)*rate.output);
  db.exec('BEGIN IMMEDIATE');
  try{
   const d=sum(day),m=sum(month),recent=db.prepare('SELECT count(*) AS n FROM alpha_requests WHERE at>?').get(at-60000).n;
   const reason=d.calls>=settings.daily?'daily_requests':recent>=1?'minute_requests':d.micro+micro>settings.dayMicro?'daily_cost':m.micro+micro>settings.monthMicro?'monthly_cost':null;
   if(reason){db.exec('ROLLBACK');return {reason};}
   const id=Number(db.prepare('INSERT INTO alpha_requests(day,at,model,micro,status) VALUES(?,?,?,?,?)').run(day,at,body.model,micro,'reserved').lastInsertRowid);
   db.exec('COMMIT');return {id,micro,day};
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
 }
 function finish(r,status,raw){
  const input=metric(raw,'total_input_tokens','input_tokens','promptTokenCount'),output=metric(raw,'total_output_tokens','output_tokens','candidatesTokenCount'),thought=metric(raw,'total_thought_tokens','thoughtsTokenCount');
  const measured=input!==null&&output!==null&&thought!==null;
  const known=Math.ceil((input??0)*rate.input+((output??0)+(thought??0))*rate.output);
  const micro=measured?known:Math.max(r.micro,known);
  db.prepare('UPDATE alpha_requests SET micro=?,status=?,input_tokens=?,output_tokens=?,thought_tokens=? WHERE id=?').run(micro,status,input,output,thought,r.id);
  onUsage({status,model:settings.model,inputTokens:input,outputTokens:output,thoughtTokens:thought,microUSD:micro,measured,day:r.day,dayTotals:sum(r.day),monthTotals:sum(r.day.slice(0,7))});
 }
 let lastBlock=null;
 async function guardedFetch(url,options){
  if(url!=='https://generativelanguage.googleapis.com/v1beta/interactions'||options?.method!=='POST')throw Error('ALPHA_API_ENDPOINT_FORBIDDEN');
  const r=reserve(JSON.parse(options.body));
  if(r.reason){if(lastBlock!==r.reason){onUsage({status:'blocked',reason:r.reason,model:settings.model});lastBlock=r.reason;}throw Error('ALPHA_API_BUDGET_'+r.reason);}
  lastBlock=null;
  let res,data;
  try{res=await fetchImpl(url,options);if(res.ok)data=await res.json();}
  catch(e){finish(r,'network_or_decode_error',null);throw e;}
  finish(r,res.ok?'http_ok':`http_${res.status}`,data?.usage??data?.usage_metadata??data?.usageMetadata);
  return {ok:res.ok,status:res.status,json:async()=>data};
 }
 return {fetch:guardedFetch,close:()=>db.close(),summary:()=>({day:sum(pacificDay(now())),month:sum(pacificDay(now()).slice(0,7))})};
}
