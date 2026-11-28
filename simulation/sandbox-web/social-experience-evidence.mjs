/** DEV68f5d: private, contextual, read-only relationship evidence. No trust score,
 * moral judgement, global reputation, or additional decision/write authority. */
const ident=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const maxAge=7*1440,limit=32;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function seq(worldId,v){if(typeof v!=='string'||!v.startsWith(worldId+':'))return 0;const s=v.slice(worldId.length+1),n=Number(s);return /^[1-9][0-9]*$/.test(s)&&Number.isSafeInteger(n)?n:0;}
function read(npc,method){try{const rows=npc[method]();if(!Array.isArray(rows))throw TypeError('INVALID_SOCIAL_RECORDS');return {enabled:true,rows};}catch(e){if(e.code==='FEATURE_NOT_ENABLED')return {enabled:false,rows:[]};throw e;}}
export function projectSocialExperience({npc,personId,worldId,simMinute,worldVersion}={}){
 if(!npc||!['recall','contactHistory','commitments'].every(k=>typeof npc[k]==='function')||!ident(personId)||typeof worldId!=='string'||!worldId||!integer(simMinute)||!integer(worldVersion))throw TypeError('INVALID_SOCIAL_EXPERIENCE_CONTEXT');
 const contacts=read(npc,'contactHistory'), commitments=read(npc,'commitments');
 const ownContacts=new Map(contacts.rows.filter(r=>r.initiatorId===personId||r.recipientId===personId).map(r=>[r.id,r]));
 const ownCommitments=new Map(commitments.rows.filter(r=>r.requesterId===personId||r.promisorId===personId).map(r=>[r.id,r]));
 const seen=new Map(),conflicts=new Set();let saturatedQueries=0;
 for(const query of ['social contact','social commitment','essenshilfe']){
  const rows=npc.recall({query,knowledgeType:'EXPERIENCED',includeUnconfirmed:false,limit});
  if(!Array.isArray(rows)||rows.length>limit)throw TypeError('INVALID_SOCIAL_RECALL');
  if(rows.length===limit)saturatedQueries++;
  for(const {memory:m} of rows){
   if(!m||m.ownerId!==personId||m.kind!=='EPISODE'||m.status!=='CONFIRMED'||m.knowledgeType!=='EXPERIENCED'||m.originKnowledgeType!=='EXPERIENCED'||m.sensitivity!=='PRIVATE'||!integer(m.at)||m.at>simMinute||simMinute-m.at>maxAge||!(m.validUntil===null||integer(m.validUntil)&&m.validUntil>=simMinute)||!Array.isArray(m.evidenceIds)||!m.evidenceIds.includes(m.sourceEventId)||!Array.isArray(m.reportChain)||m.reportChain.length||!Array.isArray(m.derivedFrom)||m.derivedFrom.length||!Array.isArray(m.entities))continue;
   const s=seq(worldId,m.sourceEventId),p=seq(worldId,m.perceptionEventId),e=seq(worldId,m.memoryEventId);
   if(!s||!(s<p&&p<e&&e<=worldVersion)||m.id!==`memory:${personId}:${m.sourceEventId}`||typeof m.topic!=='string')continue;
   let item=null;const social=/^social-(contact|commitment):([A-Za-z][A-Za-z0-9_-]{0,79}):([A-Z]+)$/.exec(m.topic),aid=/^alltag:essenshilfe:([A-Za-z][A-Za-z0-9_-]{0,79})$/.exec(m.topic);
   if(social){
    const [,type,id,status]=social,contact=type==='contact',r=(contact?ownContacts:ownCommitments).get(id);
    if(!r||m.outcome!==null||!((contact?['COMPLETED','DECLINED','INTERRUPTED','EXPIRED']:['FULFILLED','MISSED','CANCELLED','EXPIRED','RESPONDED']).includes(status))||r.terminalEventId!==m.sourceEventId||(contact?r.endedAt:r.terminalAt)!==m.at)continue;
    const first=contact?r.initiatorId:r.requesterId,second=contact?r.recipientId:r.promisorId,partnerId=first===personId?second:first;
    if(!ident(partnerId)||partnerId===personId||m.subjectId!==partnerId||m.entities.length!==2||!m.entities.includes(first)||!m.entities.includes(second))continue;
    if(contact?r.status!==status:status==='RESPONDED'?r.status!=='DECLINED':r.status!==status)continue;
    if(!contact&&status==='FULFILLED'&&(!seq(worldId,r.proofEventId)||seq(worldId,r.proofEventId)>=s||!m.evidenceIds.includes(r.proofEventId)))continue;
    item={domain:contact?'CONTACT':'COMMITMENT',partnerId,recordId:id,outcome:r.status,role:contact?(first===personId?'INITIATOR':'RECIPIENT'):(first===personId?'REQUESTER':'PROMISOR'),...(contact?{}:{actionId:r.actionId,contextId:r.contextId??null,targetId:r.targetId??null,acceptedAt:r.acceptedAt??null,proofEventId:r.proofEventId??null,cancelledBy:r.cancelledBy??null})};
   }else if(aid&&ident(aid[1])&&aid[1]!==personId&&m.subjectId===personId&&m.outcome==='COMPLETED'&&m.entities.includes(personId)){
    // V3 household memory records the recipient and helper in its exact topic;
    // giver does not receive the recipient's episode. No proof of motive.
    item={domain:'FOOD_AID',partnerId:aid[1],recordId:null,outcome:'RECEIVED',role:'RECIPIENT'};
   }
   if(!item)continue;
   const row={...item,minute:m.at,sourceEventId:m.sourceEventId,perceptionEventId:m.perceptionEventId,memoryEventId:m.memoryEventId};
   if(seen.has(s)&&JSON.stringify(seen.get(s))!==JSON.stringify(row))conflicts.add(s);else seen.set(s,row);
  }
 }
 const groups=new Map();for(const [s,row] of [...seen].sort((a,b)=>b[1].minute-a[1].minute||b[0]-a[0])){if(conflicts.has(s))continue;const k=JSON.stringify([row.partnerId,row.domain]),g=groups.get(k)??[];if(g.length<8)g.push(row);groups.set(k,g);}
 return {schemaVersion:1,authority:'READ_ONLY_OWN_SOCIAL_EVIDENCE',personId,at:simMinute,worldVersion,coverage:'BOUNDED_OWN_RECALL_AND_RETAINED_RECORDS_NOT_REPUTATION',modules:{contacts:contacts.enabled,commitments:commitments.enabled},saturatedQueries,conflictingSources:conflicts.size,episodes:[...groups].sort((a,b)=>cmp(a[0],b[0])).flatMap(([,g])=>g)};
}
