/**
 * Three-tier institutional coordination model (DEV70c4 §2D):
 *   1. HABIT           — personal, voluntary recurring practice (binds nobody else)
 *   2. LOCAL_AGREEMENT — time-bounded voluntary agreement among explicit consenting
 *                        participants & affected owners (e.g. workbench time slots)
 *   3. PUBLIC_RULE     — binding public norm requiring canonical founder-origin
 *                        authorization + active mandate (non-founders may propose,
 *                        prepare and object, never enact)
 * Pure, deterministic evaluation; never mutates world state directly.
 */

export const INSTITUTION_TIERS = Object.freeze({
 HABIT: 'HABIT',
 LOCAL_AGREEMENT: 'LOCAL_AGREEMENT',
 PUBLIC_RULE: 'PUBLIC_RULE'
});

const safeInt = v => Number.isSafeInteger(v);
const normIds = list => [...new Set((Array.isArray(list) ? list : []).filter(id => typeof id === 'string' && id.trim().length > 0))].sort();

/**
 * Validates whether a proposed or active institution is legitimately authorized
 * and currently in effect at `simMinute`.
 */
export function evaluateInstitutionalValidity(inst, {
 simMinute,
 founderOriginIds = [],
 activeMandateHolderIds = []
} = {}) {
 if (!inst || typeof inst !== 'object' || !Object.hasOwn(INSTITUTION_TIERS, inst.tier)) {
  return { valid: false, status: 'INVALID_TIER', reasons: ['UNKNOWN_INSTITUTION_TIER'] };
 }
 if (!safeInt(simMinute) || simMinute < 0) {
  return { valid: false, status: 'INVALID_TIME', reasons: ['INVALID_SIM_MINUTE'] };
 }
 if (inst.withdrawnAt !== null && inst.withdrawnAt !== undefined && safeInt(inst.withdrawnAt) && simMinute >= inst.withdrawnAt) {
  return { valid: false, status: 'WITHDRAWN', reasons: ['AGREEMENT_WITHDRAWN'] };
 }
 if (inst.expiresAt !== null && inst.expiresAt !== undefined && safeInt(inst.expiresAt) && simMinute >= inst.expiresAt) {
  return { valid: false, status: 'EXPIRED', reasons: ['TERM_EXPIRED'] };
 }

 // Tier 1: Personal habit — voluntary, binds only actorId
 if (inst.tier === INSTITUTION_TIERS.HABIT) {
  if (typeof inst.actorId !== 'string' || !inst.actorId) {
   return { valid: false, status: 'INVALID', reasons: ['MISSING_ACTOR_ID'] };
  }
  return { valid: true, status: 'ACTIVE', bindingScope: [inst.actorId], reasons: [] };
 }

 // Tier 2: Local agreement — requires explicit consent of all participants & affected owners
 if (inst.tier === INSTITUTION_TIERS.LOCAL_AGREEMENT) {
  const participants = normIds(inst.participantIds);
  const owners = normIds(inst.affectedOwnerIds);
  const required = normIds([...participants, ...owners]);
  const consented = new Set(normIds(inst.consentedIds));
  if (participants.length < 2) {
   return { valid: false, status: 'INVALID', reasons: ['REQUIRES_AT_LEAST_TWO_PARTICIPANTS'] };
  }
  const missing = required.filter(id => !consented.has(id));
  if (missing.length) {
   return { valid: false, status: 'AWAITING_CONSENT', missingConsentIds: missing, reasons: ['MISSING_PARTICIPANT_OR_OWNER_CONSENT'] };
  }
  return { valid: true, status: 'ACTIVE', bindingScope: required, reasons: [] };
 }

 // Tier 3: Public rule — strictly bound to canonical founder-origin + active mandate
 const founders = new Set(normIds(founderOriginIds));
 const mandates = new Set(normIds(activeMandateHolderIds));
 const authorizer = inst.authorizedById;
 const reasons = [];
 if (typeof authorizer !== 'string' || !founders.has(authorizer)) {
  reasons.push('FOUNDER_AUTHORITY_REQUIRED');
 } else if (!mandates.has(authorizer)) {
  reasons.push('ACTIVE_MANDATE_REQUIRED');
 }
 const owners = normIds(inst.affectedOwnerIds);
 const consented = new Set(normIds(inst.consentedIds));
 const missingOwners = owners.filter(id => !consented.has(id));
 if (missingOwners.length) {
  reasons.push('AFFECTED_OWNER_CONSENT_REQUIRED');
 }
 if (reasons.length) {
  return { valid: false, status: 'UNAUTHORIZED', reasons, ...(missingOwners.length ? { missingOwnerIds: missingOwners } : {}) };
 }
 return { valid: true, status: 'ACTIVE', bindingScope: 'PUBLIC', reasons: [] };
}

/**
 * Checks whether a resident's planned resource use conflicts with an active
 * time-slot agreement (e.g. shared workbench or market counter schedule).
 */
export function checkInstitutionalSlotConflict(agreements = [], {
 resourceId,
 actorId,
 simMinute,
 founderOriginIds = [],
 activeMandateHolderIds = []
} = {}) {
 if (!resourceId || !actorId || !safeInt(simMinute)) return { conflict: false, holderId: null, agreementId: null };
 const minuteOfDay = simMinute % 1440;
 for (const ag of Array.isArray(agreements) ? agreements : []) {
  if (!ag || ag.resourceId !== resourceId) continue;
  const check = evaluateInstitutionalValidity(ag, { simMinute, founderOriginIds, activeMandateHolderIds });
  if (!check.valid) continue;
  const slots = Array.isArray(ag.slots) ? ag.slots : [];
  for (const slot of slots) {
   if (!slot || !safeInt(slot.startMinute) || !safeInt(slot.endMinute)) continue;
   if (minuteOfDay >= slot.startMinute && minuteOfDay < slot.endMinute && slot.holderId && slot.holderId !== actorId) {
    return { conflict: true, holderId: slot.holderId, agreementId: ag.id ?? null, tier: ag.tier };
   }
  }
 }
 return { conflict: false, holderId: null, agreementId: null };
}
