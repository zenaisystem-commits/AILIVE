/** Bounded, actor-scoped preference projection. No new durable state or permissions. */
import {STUDY_CAPABILITIES_V1,ownStudyEpisode} from '../dist/core/study-capabilities.js';
import {hasStructuredLandmarkEvidence} from '../dist/core/landmark-evidence.js';
import {ASSEMBLY_RECIPES} from '../dist/core/workshop-recipes.js';
export const INTEREST_POLICY_V1=Object.freeze({windowMinutes:10080,maxEvidence:8,maxInfluence:12});
const lexical=(a,b)=>a<b?-1:a>b?1:0;
const eligible=(m,id,now)=>m?.ownerId===id&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&m.knowledgeType==='EXPERIENCED'&&typeof m.sourceEventId==='string'&&!!m.sourceEventId&&typeof m.perceptionEventId==='string'&&!!m.perceptionEventId&&Number.isSafeInteger(m.at)&&m.at>=0&&m.at<=now&&now-m.at<INTEREST_POLICY_V1.windowMinutes;
const practiceTopicsByObject=new Map(STUDY_CAPABILITIES_V1.map(c=>[c.id,new Set(ASSEMBLY_RECIPES.filter(r=>r.practiceStudyObjectId===c.id).map(r=>`alltag:praxis:${r.id}`))]));
export function projectResidentInterests({personId,simMinute,memories=[]}){
 if(typeof personId!=='string'||!personId||!Number.isSafeInteger(simMinute)||simMinute<0||!Array.isArray(memories))throw new TypeError('INVALID_INTEREST_PROJECTION');
 // All categories share the same eligibility and stable ordering; deduplication
 // stays category-local because one source can have distinct matching evidence.
 const ordered=memories.filter(m=>eligible(m,personId,simMinute)).sort((a,b)=>b.at-a.at||lexical(a.sourceEventId,b.sourceEventId));
 return Object.fromEntries(STUDY_CAPABILITIES_V1.map(c=>{
  const topics=practiceTopicsByObject.get(c.id);
  const seen=new Set(),signals=[];
  for(const m of ordered){
   if(seen.has(m.sourceEventId))continue;
   const study=ownStudyEpisode(m,personId,simMinute)&&m.topic===c.topic&&m.contextId===c.contextId&&hasStructuredLandmarkEvidence(m,c.id);
   const practice=topics.has(m.topic)&&['COMPLETED','FAILED'].includes(m.outcome);
   if(!study&&!practice)continue;
   // A failed practice is a weak negative signal, not a diagnosis of dislike.
   const signal=practice&&m.outcome==='FAILED'?-1:Math.max(-4,Math.min(4,Math.round((Number.isFinite(m.valence)?m.valence:0)/6)));
   seen.add(m.sourceEventId);signals.push(signal*(1-(simMinute-m.at)/INTEREST_POLICY_V1.windowMinutes)/(1+signals.length*.2));
   if(signals.length===INTEREST_POLICY_V1.maxEvidence)break;
  }
  return [c.id,{capability:c.capability,influence:Math.max(-12,Math.min(12,Math.round(signals.reduce((a,b)=>a+b,0)))),evidenceCount:signals.length}];
 }));
}
export function recallResidentInterests(npc,personId,simMinute){
 return projectResidentInterests({personId,simMinute,memories:['interesse','alltag:praxis'].flatMap(query=>npc.recall({query,knowledgeType:'EXPERIENCED',limit:32,includeUnconfirmed:false}).map(r=>r.memory))});
}
const influence=(projection,id)=>projection?.[id]?.influence??0;
export function rankStudyCandidates(rows,projection){return [...rows].sort((a,b)=>(a.steps-influence(projection,a.objectId))-(b.steps-influence(projection,b.objectId))||a.steps-b.steps||b.at-a.at||lexical(a.objectId,b.objectId));}
export function rankPracticeInterests(rows,byActor,objectId){
 const steps=r=>r.practiceEvidence?.effectiveSteps??r.route.steps??0;
 return [...rows].sort((a,b)=>(steps(a)-influence(byActor.get(a.actor.id),objectId))-(steps(b)-influence(byActor.get(b.actor.id),objectId))||steps(a)-steps(b)||lexical(a.actor.id,b.actor.id));
}

/** V1 reflection pilot: add a bounded own-recall adjustment only to fresh,
 * already-eligible house practice choices. Preserve baseline tie order. */
export function rankReflectivePractice(rows,byActor,objectId,adjustments){
 const baseline=rankPracticeInterests(rows,byActor,objectId);
 const score=r=>(r.practiceEvidence?.effectiveSteps??r.route.steps??0)-influence(byActor.get(r.actor.id),objectId);
 const shift=r=>{const n=adjustments.get(r.actor.id);return n===1||n===-1?n:0;};
 return baseline.map((row,index)=>({row,index,score:score(row)-shift(row)})).sort((a,b)=>a.score-b.score||a.index-b.index).map(r=>r.row);
}
