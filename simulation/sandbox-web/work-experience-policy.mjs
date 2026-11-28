/** Bounded, read-only use of CANONICAL domain work receipts when comparing
 * already-eligible workers for the SAME real recipe. This is not a skill grant,
 * subjective belief, memory write, task queue or alternative work authority.
 * A receipt from the trusted work projection is evidence of completed practice;
 * a story, accepted job or predicted result is not.
 */
export const WORK_EXPERIENCE_POLICY_V1 = Object.freeze({
  maxAgeMinutes:7*1440, maxReceiptsPerActor:2, bonusPerReceipt:3
});
const safeMinute = n=>Number.isSafeInteger(n)&&n>=0;
const id = x=>typeof x==='string'&&x.length>0;

/** A bounded projection from source-validated completion receipts. Callers MUST
 * supply the canonical domain read model, never model-generated memory text.
 * The policy does not certify arbitrary outside objects as true; domain
 * receipt validation remains the actual evidence boundary.
 */
export function projectRecipeExperience({receipts,source,recipeId,actorId,simMinute}={}) {
  if(!Array.isArray(receipts)||!id(source)||!id(recipeId)||!id(actorId)||!safeMinute(simMinute))
    throw new TypeError('INVALID_WORK_EXPERIENCE_CONTEXT');
  // Canonical projection is sorted by ID, not necessarily chronologically.
  // Keep only the newest bounded distinct evidence; never infer a skill level.
  const selected=[];
  for(const r of receipts){
    if(r?.source!==source||r?.recipeId!==recipeId||r.phase!=='COMPLETED'||r.actorId!==actorId||
       !id(r.id)||!safeMinute(r.minute)||r.minute>simMinute||
       simMinute-r.minute>WORK_EXPERIENCE_POLICY_V1.maxAgeMinutes||
       (r.purpose!==undefined&&(r.purpose!=='PRACTICE'||!id(r.studyEventId)))||selected.some(x=>x.id===r.id))continue;
    selected.push(r);
    selected.sort((a,b)=>b.minute-a.minute||(a.id<b.id?-1:a.id>b.id?1:0));
    if(selected.length>WORK_EXPERIENCE_POLICY_V1.maxReceiptsPerActor)selected.pop();
  }
  return {completed:selected.length,voluntaryCompleted:selected.filter(r=>r.purpose==='PRACTICE').length,
    evidence:selected.map(r=>({receiptId:r.id,minute:r.minute,kind:r.purpose==='PRACTICE'?'VOLUNTARY':'REGULAR',
      ...(r.purpose==='PRACTICE'?{studyEventId:r.studyEventId}:{})}))};
}
export function completedPracticeCount(options){return projectRecipeExperience(options).completed;}

/** A confirmed interruption affects retry timing, not actual competence.
 * Called with only the actor's scoped recall; no new durable state. */
export const PRACTICE_RETRY_MINUTES=30;
export function practiceRetryEvidence({memories,actorId,recipeId,simMinute}={}){
  if(!Array.isArray(memories)||!id(actorId)||!id(recipeId)||!safeMinute(simMinute))
    throw new TypeError('INVALID_WORK_EXPERIENCE_CONTEXT');
  const matches=memories.filter(m=>m?.ownerId===actorId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&
    m.knowledgeType==='EXPERIENCED'&&m.outcome==='FAILED'&&m.topic===`alltag:praxis:${recipeId}`&&
    id(m.sourceEventId)&&id(m.perceptionEventId)&&safeMinute(m.at)&&m.at<=simMinute&&simMinute-m.at<PRACTICE_RETRY_MINUTES);
  const last=matches.sort((a,b)=>b.at-a.at||(a.sourceEventId<b.sourceEventId?-1:a.sourceEventId>b.sourceEventId?1:0))[0];
  return last?{sourceEventId:last.sourceEventId,retryAt:last.at+PRACTICE_RETRY_MINUTES}:null;
}

/** Each candidate already passed reachability and care/availability gates.
 * Never assign authority here: the existing WorldStore must still approve it.
 * Exact-recipe practice beats at most six extra route steps. No reward for
 * another actor's work or for a different recipe; no unbounded feedback loop.
 */
export function rankWorkCandidatesByExperience({candidates, receipts, source, recipeId, simMinute, enabled=false}={}) {
  if(!Array.isArray(candidates)||!Array.isArray(receipts)||!id(source)||!id(recipeId)||
     !safeMinute(simMinute)||typeof enabled!=='boolean'||candidates.some(row=>
       !id(row?.actor?.id)||!safeMinute(row?.route?.steps)) ||
     new Set(candidates.map(row=>row.actor.id)).size!==candidates.length)
    throw new TypeError('INVALID_WORK_EXPERIENCE_CONTEXT');
  // Preserve the pre-learning baseline exactly when the opt-in is off.
  if(!enabled)return [...candidates].sort((a,b)=>a.route.steps-b.route.steps||
    a.actor.id.localeCompare(b.actor.id));
  const enriched=candidates.map(row=>{
    const experience=projectRecipeExperience({receipts,source,recipeId,actorId:row.actor.id,simMinute});
    const {completed}=experience;
    const bonus=completed*WORK_EXPERIENCE_POLICY_V1.bonusPerReceipt;
    return {...row,practiceEvidence:{policyVersion:1,kind:'CANONICAL_COMPLETION_RECEIPT',
      ...experience,bonus,effectiveSteps:row.route.steps-bonus}};
  });
  return enriched.sort((a,b)=>a.practiceEvidence.effectiveSteps-b.practiceEvidence.effectiveSteps||
    a.route.steps-b.route.steps||a.actor.id.localeCompare(b.actor.id));
}
