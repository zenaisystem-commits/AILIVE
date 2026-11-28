/** A bounded, user-reviewed handoff; browser provenance is NOT canonical proof. */
const handoffId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const handoffNumber=v=>Number.isSafeInteger(v)&&v>=0;
const handoffText=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const handoffExact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const handoffRun=v=>v===null||typeof v==='string'&&/^run-[A-Za-z0-9]{1,40}$/.test(v);
export function researchHandoffDraft(d){
 if(!handoffExact(d,['schema','runId','worldId','version','minute','personId','kind','event','title','observation','question'])||d.schema!==1||!handoffRun(d.runId)||!handoffId(d.worldId)||!handoffNumber(d.version)||!handoffNumber(d.minute)||!(d.personId===null||handoffId(d.personId))||!['snapshot','signal','event'].includes(d.kind)||!handoffText(d.title,120)||!d.title.trim()||!handoffText(d.observation,500)||!handoffText(d.question,300))return null;
 const e=d.event;
 if(d.kind==='event'?(!handoffExact(e,['sequence','minute','type'])||!handoffNumber(e.sequence)||e.sequence<1||e.sequence>d.version||!handoffNumber(e.minute)||e.minute>d.minute||!handoffId(e.type)):e!==null)return null;
 const provenance=[`Welt: ${d.worldId}`,`Weltminute: ${d.minute} · Weltversion: ${d.version}`,d.personId?`Bewohner-ID: ${d.personId}`:null,d.runId?`Laufreferenz: ${d.runId}`:null,e?`Öffentliches Journal #${e.sequence} · Minute ${e.minute} · ${e.type}`:null,'Aus Weltansicht übernommen; Momentaufnahme / öffentlicher Ausschnitt, nicht kanonisch verifiziert.'].filter(Boolean).join('\n');
 return {source:d.runId?{runId:d.runId,type:'run',code:null,minute:null}:null,fields:{title:d.title,kind:'observation',priority:'normal',status:'open',notes:d.observation,reproduction:provenance,nextStep:d.question||'Beobachtung prüfen und bei Bedarf Journal untersuchen.',outcome:''}};
}
export function parseResearchHandoff(fragment){
 if(typeof fragment!=='string'||fragment.length>8192)return null;
 try{const params=new URLSearchParams(fragment.replace(/^#/,''));if([...params.keys()].length!==1||!params.has('researchDraft'))return null;return researchHandoffDraft(JSON.parse(params.get('researchDraft')));}catch{return null;}
}
