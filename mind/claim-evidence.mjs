/** A4: strictly bounded, actor-scoped projection of A2 canonical claim evidence.
 * Input MUST be a WorldStore npc.claims() result, never an LLM-produced claim.
 * The output is structured data for the existing Mind decision prompt only.
 * No action permissions, priorities, skill grants or world writes are derived.
 */
const STATUS = new Set(['HYPOTHESIS','SUPPORTED','DISPUTED']);
const ALT_STATUS = new Set(['HYPOTHESIS','SUPPORTED','DISPUTED','REFUTED']);
const KNOWLEDGE = new Set(['EXPERIENCED','OBSERVED','REPORTED','INFERRED']);
const SCOPES = new Set(['ACTOR','TARGET','NEED']);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const bounded = (v,n=100) => typeof v === 'string' && v.length > 0 && v.length <= n && !/[\r\n\u0000-\u001f]/.test(v);
const fail = () => { throw new Error('MIND_CLAIM_EVIDENCE_INVALID'); };
const eventId = (id,worldId) => bounded(id,250) && id.startsWith(`${worldId}:`) &&
  /^[1-9][0-9]*$/.test(id.slice(worldId.length+1)) && Number.isSafeInteger(Number(id.slice(worldId.length+1)));

/** Projection retains only numeric properties and the A2 conclusion labels.
 * It intentionally strips prose, private memory text and arbitrary extra fields.
 */
export function prepareClaimEvidence({view,personId,worldId,simMinute,maxClaims=8}={}) {
 if (!isObj(view) || view.schemaVersion !== 1 || view.policyVersion !== 1 ||
     view.authority !== 'READ_ONLY_SUBJECTIVE' || view.ownerId !== personId || view.worldId !== worldId ||
     !Number.isSafeInteger(view.at) || view.at !== simMinute ||
     !Number.isSafeInteger(maxClaims) || maxClaims < 1 || maxClaims > 8 ||
     !Array.isArray(view.claims) || view.claims.length > 128) fail();
 const result=[];
 for (const claim of view.claims) {
  if (!isObj(claim) || !bounded(claim.claimKey,400) || !SCOPES.has(claim.scope) ||
      !bounded(claim.subjectId) || !bounded(claim.attribute) || !bounded(claim.contextId) ||
      claim.claimKey !== JSON.stringify([claim.scope,claim.subjectId,claim.attribute,claim.contextId]) ||
      !STATUS.has(claim.status) || !eventId(claim.asOfEventId,worldId) ||
      !Array.isArray(claim.alternatives) || claim.alternatives.length < 1 || claim.alternatives.length > 8 ||
      !Array.isArray(claim.previousAnchors) || claim.previousAnchors.length > 320) fail();
  const identities=new Set(); let hasDirect=false; let directValues=0;
  const alternatives=claim.alternatives.map(alt=>{
   if (!isObj(alt) || !Number.isSafeInteger(alt.value) || !ALT_STATUS.has(alt.status) ||
       identities.has(alt.value) || !Array.isArray(alt.knowledgeTypes) || alt.knowledgeTypes.length < 1 ||
       alt.knowledgeTypes.length > 4 || new Set(alt.knowledgeTypes).size !== alt.knowledgeTypes.length ||
       alt.knowledgeTypes.some(kind=>!KNOWLEDGE.has(kind)) ||
       !Array.isArray(alt.sourceEventIds) || alt.sourceEventIds.length < 1 || alt.sourceEventIds.length > 320 ||
       alt.sourceEventIds.some(id=>!eventId(id,worldId)) || !Array.isArray(alt.memoryEventIds) ||
       alt.memoryEventIds.length < 1 || alt.memoryEventIds.length > 320 ||
       alt.memoryEventIds.some(id=>!eventId(id,worldId))) fail();
   identities.add(alt.value);
   const direct=alt.knowledgeTypes.some(k=>k==='EXPERIENCED'||k==='OBSERVED');
   if (direct) {hasDirect=true;directValues++;}
   if (alt.status==='SUPPORTED' && !direct || alt.status==='REFUTED' && direct) fail();
   return {value:alt.value,status:alt.status,knowledgeTypes:[...alt.knowledgeTypes]};
  });
  if ((claim.status==='SUPPORTED' && (directValues!==1 || alternatives.filter(a=>a.status==='SUPPORTED').length!==1)) ||
      (claim.status==='HYPOTHESIS' && (hasDirect || alternatives.some(a=>a.status!=='HYPOTHESIS'))) ||
      (claim.status==='DISPUTED' && alternatives.some(a=>a.status!=='DISPUTED')) ||
      (claim.status==='SUPPORTED' && alternatives.some(a=>!['SUPPORTED','REFUTED'].includes(a.status)))) fail();
  // Never turn newer mutable-resource snapshots into contradictions.
  if (claim.previousAnchors.some(a=>!isObj(a)||a.status!=='STALE'||!eventId(a.asOfEventId,worldId))) fail();
  result.push({claimKey:claim.claimKey,scope:claim.scope,subjectId:claim.subjectId,
   attribute:claim.attribute,contextId:claim.contextId,asOfEventId:claim.asOfEventId,
   status:claim.status,alternatives});
 }
 return result.slice(0,maxClaims);
}
