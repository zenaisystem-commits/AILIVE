/** DEV68f5a: bounded read-only projection of the existing actor-owned recall.
 * Trusted callers must pass the canonical NPC port, not arbitrary model text.
 * No new memory, knowledge, score, skill or write authority is created.
 * Absence is not evidence of absence (ranked, bounded working memory).
 */
const QUERIES=Object.freeze(['mahlzeit','garten','wasser','arbeit bezahlt','praxis','handel verkauf','essenshilfe']);
const EXACT=Object.freeze({
 'alltag:mahlzeit:apple':'MEAL','alltag:mahlzeit:bread':'MEAL','alltag:mahlzeit:garten':'MEAL',
 'alltag:garten:ernte':'HARVEST','alltag:garten:saatgut':'SEED_SAVING',
 'alltag:wasser:geliefert':'WATER_DELIVERY','alltag:wasser:regenwasserzulauf':'WATER_INFRASTRUCTURE',
 'alltag:arbeit:bezahlt':'PAID_WORK','alltag:handel:verkauf':'SALE'
});
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const id=v=>typeof v==='string'&&v.length>0&&v.length<=250&&!/[\x00-\x1f]/.test(v);
const minute=v=>Number.isSafeInteger(v)&&v>=0;
function seq(worldId,v){if(!id(v)||!v.startsWith(`${worldId}:`))return 0;const s=v.slice(worldId.length+1),n=Number(s);return /^[1-9][0-9]*$/.test(s)&&Number.isSafeInteger(n)?n:0;}
export function practiceRecipeId(topic){return typeof topic==='string'&&/^alltag:praxis:(?=[a-zA-Z0-9_:-]{1,100}$)[a-zA-Z0-9_-]+(?::[a-zA-Z0-9_-]+)*$/.test(topic)?topic.slice('alltag:praxis:'.length):null;}
function category(topic){if(typeof topic!=='string')return null;if(Object.hasOwn(EXACT,topic))return EXACT[topic];if(practiceRecipeId(topic)!==null)return 'PRACTICE';if(/^alltag:essenshilfe:[a-zA-Z0-9_-]{1,100}$/.test(topic))return 'FOOD_AID';return null;}
export const INDIVIDUAL_EXPERIENCE_POLICY=Object.freeze({maxAgeMinutes:7*1440,perQuery:32,maxPerCategory:8});
export function projectIndividualExperience({npc,personId,worldId,simMinute,worldVersion}={}){
 if(!npc||typeof npc.recall!=='function'||!id(personId)||!id(worldId)||!minute(simMinute)||!minute(worldVersion))throw new TypeError('INVALID_INDIVIDUAL_EXPERIENCE_CONTEXT');
 const unique=new Map(),conflicts=new Set();let saturatedQueries=0;
 for(const query of QUERIES){
  const rows=npc.recall({query,knowledgeType:'EXPERIENCED',includeUnconfirmed:false,limit:INDIVIDUAL_EXPERIENCE_POLICY.perQuery});
  if(!Array.isArray(rows)||rows.length>INDIVIDUAL_EXPERIENCE_POLICY.perQuery)throw new TypeError('INVALID_EXPERIENCE_RECALL');
  if(rows.length===INDIVIDUAL_EXPERIENCE_POLICY.perQuery)saturatedQueries++;
  for(const entry of rows){const m=entry?.memory;
   const kind=category(m?.topic);if(!kind||m.ownerId!==personId||m.subjectId!==personId||m.kind!=='EPISODE'||m.status!=='CONFIRMED'||m.knowledgeType!=='EXPERIENCED'||m.originKnowledgeType!=='EXPERIENCED'||m.sensitivity!=='PRIVATE'||!['COMPLETED','FAILED'].includes(m.outcome)||(m.outcome==='FAILED'&&kind!=='PRACTICE')||!minute(m.at)||m.at>simMinute||simMinute-m.at>INDIVIDUAL_EXPERIENCE_POLICY.maxAgeMinutes||!id(m.contextId)||!(m.validUntil===null||(minute(m.validUntil)&&m.validUntil>=simMinute)))continue;
   const s=seq(worldId,m.sourceEventId),p=seq(worldId,m.perceptionEventId),e=seq(worldId,m.memoryEventId);
   if(!s||!(s<p&&p<e&&e<=worldVersion)||m.id!==`memory:${personId}:${m.sourceEventId}`||!Array.isArray(m.evidenceIds)||!m.evidenceIds.includes(m.sourceEventId)||!Array.isArray(m.reportChain)||m.reportChain.length||!Array.isArray(m.derivedFrom)||m.derivedFrom.length)continue;
   const row={category:kind,topic:m.topic,outcome:m.outcome,minute:m.at,contextId:m.contextId,sourceEventId:m.sourceEventId,perceptionEventId:m.perceptionEventId,memoryEventId:m.memoryEventId};
   if(unique.has(s)&&JSON.stringify(unique.get(s))!==JSON.stringify(row))conflicts.add(s);
   else unique.set(s,row);
  }
 }
 const groups=new Map();
 for(const [s,row] of [...unique].sort((a,b)=>b[1].minute-a[1].minute||b[0]-a[0])){
  if(conflicts.has(s))continue;const group=groups.get(row.category)??[];if(group.length<INDIVIDUAL_EXPERIENCE_POLICY.maxPerCategory)group.push(row);groups.set(row.category,group);
 }
 return {schemaVersion:1,authority:'READ_ONLY_OWN_RECALL',personId,at:simMinute,worldVersion,coverage:'BOUNDED_WORKING_MEMORY_NOT_COMPLETE_HISTORY',saturatedQueries,conflictingSources:conflicts.size,episodes:[...groups].sort((a,b)=>cmp(a[0],b[0])).flatMap(([,rows])=>rows)};
}
