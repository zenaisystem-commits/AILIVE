/** DEV68f5d2: owner-only provisional social hypotheses. Input is the trusted
 * projectSocialExperience projection for this actor, not arbitrary speech or
 * a global relationship ledger. No writes, decision hook, or moral attribution. */
export const SOCIAL_REFLECTION_POLICY=Object.freeze({version:1,maxAgeMinutes:7*1440,minimumDistinctMinutes:2,minimumWeightedMargin:3});
const minute=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const weight=age=>age<1440?3:age<4320?2:1;
export function reflectSocialExperience(experience){
 if(experience?.schemaVersion!==1||experience.authority!=='READ_ONLY_OWN_SOCIAL_EVIDENCE'||!id(experience.personId)||!minute(experience.at)||!minute(experience.worldVersion)||!minute(experience.saturatedQueries)||!minute(experience.conflictingSources)||!Array.isArray(experience.episodes)||experience.episodes.length>96)throw TypeError('INVALID_SOCIAL_REFLECTION_CONTEXT');
 const groups=new Map(),seen=new Set();
 for(const row of experience.episodes){
  if(!row||!id(row.partnerId)||row.partnerId===experience.personId||!id(row.sourceEventId)||seen.has(row.sourceEventId)||!minute(row.minute)||row.minute>experience.at||!['CONTACT','COMMITMENT','FOOD_AID'].includes(row.domain))throw TypeError('INVALID_SOCIAL_REFLECTION_EPISODE');
  seen.add(row.sourceEventId);
  if(experience.at-row.minute>SOCIAL_REFLECTION_POLICY.maxAgeMinutes)continue;
  let context,signal='NEUTRAL';
  if(row.domain==='COMMITMENT'){
   if(!['REQUESTER','PROMISOR'].includes(row.role)||!['FULFILLED','MISSED','DECLINED','CANCELLED','EXPIRED'].includes(row.outcome))throw TypeError('INVALID_SOCIAL_COMMITMENT_EPISODE');
   // Only commitments owed to me can inform my expectation of the partner.
   // Missing context / acceptance cannot be silently generalized.
   if(row.role!=='REQUESTER'||!id(row.actionId)||!id(row.contextId)||!(row.targetId===null||id(row.targetId)))continue;
   context={partnerId:row.partnerId,domain:'COMMITMENT',actionId:row.actionId,contextId:row.contextId,targetId:row.targetId};
   const accepted=minute(row.acceptedAt)&&row.acceptedAt<=row.minute;
   if(accepted&&row.outcome==='FULFILLED'&&id(row.proofEventId))signal='FULFILLED';
   else if(accepted&&row.outcome==='MISSED')signal='MISSED';
  }else if(row.domain==='CONTACT'){
   if(!['INITIATOR','RECIPIENT'].includes(row.role)||!['COMPLETED','DECLINED','INTERRUPTED','EXPIRED'].includes(row.outcome))throw TypeError('INVALID_SOCIAL_CONTACT_EPISODE');
   context={partnerId:row.partnerId,domain:'CONTACT',role:row.role};
  }else{
   if(row.role!=='RECIPIENT'||row.outcome!=='RECEIVED')throw TypeError('INVALID_SOCIAL_AID_EPISODE');
   context={partnerId:row.partnerId,domain:'FOOD_AID'};
  }
  const key=JSON.stringify(context),group=groups.get(key)??{context,rows:[]};
  group.rows.push({minute:row.minute,outcome:row.outcome,signal,sourceEventId:row.sourceEventId});groups.set(key,group);
 }
 const hypotheses=[];
 const coverageLimited=experience.conflictingSources!==0||experience.saturatedQueries!==0;
 for(const [key,g] of [...groups].sort((a,b)=>cmp(a[0],b[0]))){
  const observations=g.rows.sort((a,b)=>b.minute-a.minute||cmp(a.sourceEventId,b.sourceEventId));
  if(g.context.domain!=='COMMITMENT'){
   // Contact and aid describe lived interactions; neither is a proxy for trust.
   const counts={};for(const r of observations)counts[r.outcome]=(counts[r.outcome]??0)+1;
   hypotheses.push({...g.context,stance:'DESCRIPTIVE_ONLY',counts,observations});continue;
  }
  const times=new Map();for(const r of observations){if(r.signal==='NEUTRAL')continue;const rows=times.get(r.minute)??[];rows.push(r);times.set(r.minute,rows);}
  const directional=[...times].sort((a,b)=>b[0]-a[0]).map(([at,rows])=>({minute:at,signal:rows.every(r=>r.signal===rows[0].signal)?rows[0].signal:'AMBIGUOUS',weight:weight(experience.at-at),sourceEventIds:rows.map(r=>r.sourceEventId).sort(cmp)}));
  const sum=signal=>directional.filter(r=>r.signal===signal).reduce((a,r)=>a+r.weight,0);
  const fulfilledWeight=sum('FULFILLED'),missedWeight=sum('MISSED'),margin=fulfilledWeight-missedWeight,latest=directional[0]?.signal;
  const repeated=directional.length>=SOCIAL_REFLECTION_POLICY.minimumDistinctMinutes&&directional[1].signal===latest;
  const supported=!coverageLimited&&repeated&&!directional.some(r=>r.signal==='AMBIGUOUS')&&Math.abs(margin)>=SOCIAL_REFLECTION_POLICY.minimumWeightedMargin&&((latest==='FULFILLED'&&margin>0)||(latest==='MISSED'&&margin<0));
  const stance=supported?(latest==='FULFILLED'?'EXPECT_FULFILLMENT_TENTATIVELY':'PLAN_FOR_POSSIBLE_DELAY'):'KEEP_OPEN';
  hypotheses.push({...g.context,stance,certainty:supported?'PROVISIONAL':coverageLimited?'LIMITED_EVIDENCE':directional.length===1&&latest!=='AMBIGUOUS'?'SINGLE_OBSERVATION':'INCONCLUSIVE',fulfilledWeight,missedWeight,neutralCount:observations.filter(r=>r.signal==='NEUTRAL').length,observations,directional});
 }
 return {schemaVersion:1,authority:'READ_ONLY_OWN_CONTEXTUAL_SOCIAL_HYPOTHESES',personId:experience.personId,at:experience.at,worldVersion:experience.worldVersion,coverage:'BOUNDED_RECALL_NOT_TRUTH_INTENT_OR_GLOBAL_REPUTATION',saturatedQueries:experience.saturatedQueries,conflictingSources:experience.conflictingSources,modules:{...experience.modules},hypotheses};
}
