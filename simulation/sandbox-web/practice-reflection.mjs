/** DEV68f5b: a private, read-only, revisable hypothesis about voluntary practice.
 * Input MUST come from the trusted projectIndividualExperience actor-scoped
 * projection in this world. This is not a memory writer, action or skill grant.
 * An interruption does not prove incompetence or reveal its cause.
 */
import {practiceRecipeId} from './individual-experience-evidence.mjs';
export const PRACTICE_REFLECTION_POLICY=Object.freeze({version:1,minimumDistinctMinutes:2,minimumWeightedMargin:3,maxAgeMinutes:7*1440});
const minute=n=>Number.isSafeInteger(n)&&n>=0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const weight=age=>age<1440?3:age<4320?2:1;
export function reflectPracticeExperience(experience){
 if(experience?.schemaVersion!==1||experience.authority!=='READ_ONLY_OWN_RECALL'||!minute(experience.at)||!minute(experience.worldVersion)||typeof experience.personId!=='string'||!experience.personId||!Array.isArray(experience.episodes)||experience.episodes.length>72)throw new TypeError('INVALID_PRACTICE_REFLECTION_CONTEXT');
 const groups=new Map(),seen=new Set();
 for(const row of experience.episodes){
  if(row?.category!=='PRACTICE')continue;
  if(practiceRecipeId(row.topic)===null||typeof row.contextId!=='string'||!row.contextId||typeof row.sourceEventId!=='string'||!row.sourceEventId||!minute(row.minute)||row.minute>experience.at||!['COMPLETED','FAILED'].includes(row.outcome)||seen.has(row.sourceEventId))throw new TypeError('INVALID_PRACTICE_REFLECTION_EPISODE');
  seen.add(row.sourceEventId);
  const age=experience.at-row.minute;if(age>PRACTICE_REFLECTION_POLICY.maxAgeMinutes)continue;
  const recipeId=practiceRecipeId(row.topic),key=JSON.stringify([recipeId,row.contextId]);
  const group=groups.get(key)??{recipeId,contextId:row.contextId,rows:[]};
  group.rows.push({sourceEventId:row.sourceEventId,minute:row.minute,outcome:row.outcome,weight:weight(age)});groups.set(key,group);
 }
 const hypotheses=[];
 for(const group of [...groups.values()].sort((a,b)=>cmp(a.recipeId,b.recipeId)||cmp(a.contextId,b.contextId))){
  // One simulated minute is one observation, even with distinct event IDs.
  // Contradictory same-minute results are ambiguous, not a vote for either side.
  const byMinute=new Map();
  for(const row of group.rows){const r=byMinute.get(row.minute)??[];r.push(row);byMinute.set(row.minute,r);}
  const observations=[...byMinute].sort((a,b)=>b[0]-a[0]).map(([at,rows])=>({minute:at,outcome:rows.every(r=>r.outcome===rows[0].outcome)?rows[0].outcome:'AMBIGUOUS',weight:rows[0].weight,sourceEventIds:rows.map(r=>r.sourceEventId).sort(cmp)}));
  const completed=observations.filter(r=>r.outcome==='COMPLETED').reduce((s,r)=>s+r.weight,0),failed=observations.filter(r=>r.outcome==='FAILED').reduce((s,r)=>s+r.weight,0);
  const latest=observations[0].outcome,margin=completed-failed;
  const repeated=observations.length>=PRACTICE_REFLECTION_POLICY.minimumDistinctMinutes&&observations[1].outcome===latest;
  const usable=experience.conflictingSources===0&&repeated&&!observations.some(r=>r.outcome==='AMBIGUOUS')&&Math.abs(margin)>=PRACTICE_REFLECTION_POLICY.minimumWeightedMargin&&((latest==='COMPLETED'&&margin>0)||(latest==='FAILED'&&margin<0));
  const strategy=usable?(latest==='COMPLETED'?'CONSIDER_REPEAT_WHEN_ELIGIBLE':'REVIEW_BEFORE_RETRY'):'KEEP_OPEN';
  hypotheses.push({recipeId:group.recipeId,contextId:group.contextId,strategy,certainty:usable?'PROVISIONAL':observations.length===1&&latest!=='AMBIGUOUS'?'SINGLE_OBSERVATION':'INCONCLUSIVE',completedWeight:completed,failedWeight:failed,observations});
 }
 return {schemaVersion:1,authority:'READ_ONLY_HYPOTHESIS_NO_ACTION',personId:experience.personId,at:experience.at,worldVersion:experience.worldVersion,coverage:'BOUNDED_RECALL_NOT_CAUSAL_OR_COMPLETE',saturatedQueries:experience.saturatedQueries,conflictingSources:experience.conflictingSources,hypotheses};
}

/** A provisional own-recall hypothesis may shift an already eligible, fresh
 * house-practice choice by one route-equivalent point. Never blocks a retry,
 * grants a skill, cancels a task, or shares the private evidence. */
export const PRACTICE_REFLECTION_PREFERENCE=Object.freeze({version:1,maxAdjustment:1});
export function practiceReflectionAdjustment(reflection,{personId,recipeId,contextId,simMinute,worldVersion}){
 if(reflection?.authority!=='READ_ONLY_HYPOTHESIS_NO_ACTION'||reflection.personId!==personId||reflection.at!==simMinute||reflection.worldVersion!==worldVersion||reflection.conflictingSources!==0||reflection.saturatedQueries!==0)return 0;
 const match=reflection.hypotheses.filter(h=>h.recipeId===recipeId&&h.contextId===contextId&&h.certainty==='PROVISIONAL');
 if(match.length!==1)return 0;
 return match[0].strategy==='CONSIDER_REPEAT_WHEN_ELIGIBLE'?PRACTICE_REFLECTION_PREFERENCE.maxAdjustment:match[0].strategy==='REVIEW_BEFORE_RETRY'?-PRACTICE_REFLECTION_PREFERENCE.maxAdjustment:0;
}

/** DEV68f5c: personality changes willingness, never the underlying evidence.
 * Only the current actor's existing effective personality port is accepted by
 * the host caller. No new trait mutation, certainty change, or action grant.
 */
export const PERSONAL_PRACTICE_POLICY=Object.freeze({version:1,high:7,low:3});
export function interpretPracticeReflection(reflection,context,profile){
 const base=practiceReflectionAdjustment(reflection,context);
 const t=profile?.traits;
 const valid=profile?.personId===context.personId&&['initiative','curiosity','persistence','uncertaintyTolerance'].every(k=>Number.isSafeInteger(t?.[k])&&t[k]>=0&&t[k]<=10);
 if(!valid)return {base,adjustment:0,response:'PERSONALITY_UNAVAILABLE'};
 if(base===0)return {base,adjustment:0,response:'KEEP_OPEN'};
 if(base<0&&t.persistence>=PERSONAL_PRACTICE_POLICY.high&&t.uncertaintyTolerance>=PERSONAL_PRACTICE_POLICY.high)
  return {base,adjustment:0,response:'RETRY_STILL_POSSIBLE'};
 if(base>0&&t.initiative<=PERSONAL_PRACTICE_POLICY.low&&t.curiosity<=PERSONAL_PRACTICE_POLICY.low)
  return {base,adjustment:0,response:'NO_EXTRA_MOTIVATION'};
 return {base,adjustment:base,response:base>0?'CONSIDER_REPEAT':'REVIEW_BEFORE_RETRY'};
}

/** Existing actor-scoped development view supplies effective traits. The
 * immutable starting profile is a fallback only when no development exists. */
export function ownPracticePersonality(npc,{personId,simMinute}){
 const d=npc.development();
 if(d===null)return npc.personality();
 if(d?.schemaVersion!==1||![2,3,4].includes(d.ruleVersion)||d.personId!==personId||d.at!==simMinute)return null;
 return {personId,traits:d.effectiveTraits};
}
