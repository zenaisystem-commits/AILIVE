/** DEV68f5d3 — bounded owner-only audit of unverified speech receipts.
 * A topic is NOT an incident identifier. Origin identity is not proof of
 * independence. No access to the subject's state or anyone else's ledger. */
const topics=new Set(['BROKEN_PROMISE','HIDDEN_RELATIONSHIP','KIND_ACT','UNFAIR_TREATMENT']);
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const fail=()=>{throw new TypeError('INVALID_OWN_SOCIAL_CLAIM_EVIDENCE');};
const termKeys=['sourceRelationship','subjectRelationship','sourceExperience','evidence','uncertainty','mood'];
function sequence(worldId,value){if(!id(value)||!value.startsWith(worldId+':'))return 0;const s=value.slice(worldId.length+1);return /^[1-9][0-9]*$/.test(s)&&int(Number(s),1)?Number(s):0;}
/** npc must be a trusted actor-bound WorldStore port, not model input. */
export function projectSocialClaimCredibility({npc,personId,worldId,simMinute,worldVersion}={}){
 if(!npc||typeof npc.socialClaims!=='function'||!id(personId)||!id(worldId)||!int(simMinute)||!int(worldVersion))fail();
 const ledger=npc.socialClaims();
 const base={schemaVersion:1,authority:'READ_ONLY_OWN_UNVERIFIED_SPEECH',personId,at:simMinute,worldVersion,coverage:'BOUNDED_RECEIPTS_NOT_INCIDENT_IDENTITY_OR_SOURCE_INDEPENDENCE',enabled:ledger!==null,receiptLimit:64};
 if(ledger===null)return {...base,possiblyTruncated:false,topics:[]};
 if(!Array.isArray(ledger?.received)||ledger.received.length>64)fail();
 const byTopic=new Map(),events=new Set(),origins=new Set();
 for(const r of ledger.received){
  const event=sequence(worldId,r?.eventId),origin=sequence(worldId,r?.originEventId),source=r?.sourceEventId===null?0:sequence(worldId,r?.sourceEventId);
  if(!event||event>worldVersion||!origin||origin>event||events.has(event)||origins.has(origin)||!int(r.at,0,simMinute)||!id(r.speakerId)||!id(r.subjectId)||r.subjectId===personId||!topics.has(r.topic)||!Array.isArray(r.chain)||!int(r.chain.length,1,4)||r.chain.some((x,i)=>!id(x)||x===personId||(x===r.subjectId&&!(i===0&&r.commitmentRef!==undefined)))||new Set(r.chain).size!==r.chain.length||r.chain.at(-1)!==r.speakerId)fail();
  const direct=r.chain.length===1;
  if(r.commitmentRef!==undefined&&(!sequence(worldId,r.commitmentRef)||sequence(worldId,r.commitmentRef)>=origin||r.topic!=='BROKEN_PROMISE'))fail();
  if(direct?(origin!==event||r.sourceEventId!==null):(!source||origin>source||source>=event||(r.chain.length===2?source!==origin:source===origin)))fail();
  const a=r.assessment,t=a?.terms;
  if(a?.status!=='UNVERIFIED'||!int(a.score,0,100)||!t||Object.keys(t).length!==termKeys.length||termKeys.some(k=>!int(t[k],-100,100))||a.score!==Math.max(0,Math.min(100,50+termKeys.reduce((n,k)=>n+t[k],0)))||t.evidence!==(direct?-10:-18))fail();
  const stance=a.score>=68?'LEAN_BELIEVE':a.score<=30?'LEAN_DOUBT':'UNDECIDED';
  if(a.stance!==stance||a.consideredResponse!==(stance==='LEAN_BELIEVE'?'VERIFY_LATER':stance==='LEAN_DOUBT'?'KEEP_PRIVATE':'ASK_FOR_EVIDENCE'))fail();
  events.add(event);origins.add(origin);
  const key=JSON.stringify([r.subjectId,r.topic]);const group=byTopic.get(key)??{subjectId:r.subjectId,topic:r.topic,receipts:[]};
  group.receipts.push({eventId:r.eventId,originEventId:r.originEventId,sourceEventId:r.sourceEventId,minute:r.at,...(r.commitmentRef===undefined?{}:{commitmentRef:r.commitmentRef}),immediateSpeakerId:r.speakerId,originalSpeakerId:r.chain[0],chain:[...r.chain],transmission:direct?'DIRECT_UTTERANCE':'RELAYED_UTTERANCE',appraisalAtReceipt:{score:a.score,stance:a.stance,status:a.status,terms:Object.fromEntries(termKeys.map(k=>[k,t[k]])),consideredResponse:a.consideredResponse}});byTopic.set(key,group);
 }
 const result=[...byTopic].sort((a,b)=>cmp(a[0],b[0])).map(([,g])=>{
  const receipts=g.receipts.sort((a,b)=>sequence(worldId,a.eventId)-sequence(worldId,b.eventId));
  const originalSpeakers=[...new Set(receipts.map(r=>r.originalSpeakerId))].sort(cmp);
  const immediateSpeakers=[...new Set(receipts.map(r=>r.immediateSpeakerId))].sort(cmp);
  const sourceGroups=originalSpeakers.map(originalSpeakerId=>({originalSpeakerId,originEventIds:receipts.filter(r=>r.originalSpeakerId===originalSpeakerId).map(r=>r.originEventId)}));
  return {...g,receipts,originCount:receipts.length,originalSpeakers,immediateSpeakers,sourceGroups,independentCorroboration:'NOT_ESTABLISHED',incidentIdentity:'UNKNOWN',truthStatus:'UNVERIFIED',verification:'NEEDS_INCIDENT_SPECIFIC_EVIDENCE'};
 });
 return {...base,possiblyTruncated:ledger.received.length===64,topics:result};
}
