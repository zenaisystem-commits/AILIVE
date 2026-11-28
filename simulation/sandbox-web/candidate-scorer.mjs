/**
 * Pure, deterministic multi-factor candidate scorer for resident decisions.
 * Unifies need pressure, travel cost, confirmed practice experience, active
 * commitments, waiting time and personal interest into an explainable ranking
 * shared by offline rules, Mind prompts and the AP07 causal inspector.
 * Never mutates world state or bypasses canonical domain authorization.
 */

export const DEFAULT_CANDIDATE_WEIGHTS = Object.freeze({
 needWeight: 1.0,
 travelPenaltyPerStep: 0.65,
 maxTravelPenalty: 25,
 practiceBonusPerReceipt: 3.5,
 maxPracticeBonus: 14,
 commitmentWeight: 0.85,
 waitBonusPer10Min: 1.5,
 maxWaitBonus: 12,
 minInterestDelta: -12,
 maxInterestDelta: 12,
 sameContextBonus: 4.5
});

const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const round2 = v => Math.round(v * 100) / 100;

export function scoreResidentCandidates(candidates = [], { weights = {} } = {}) {
 const w = { ...DEFAULT_CANDIDATE_WEIGHTS, ...weights };
 const ranked = [];
 const rejected = [];

 for (const raw of Array.isArray(candidates) ? candidates : []) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.kind !== 'string') continue;
  if (raw.reachable === false) {
   rejected.push({ id: raw.id, kind: raw.kind, personId: raw.personId ?? null, reason: raw.rejectReason ?? 'UNREACHABLE' });
   continue;
  }
  if (raw.slotConflict === true) {
   rejected.push({ id: raw.id, kind: raw.kind, personId: raw.personId ?? null, reason: raw.rejectReason ?? 'INSTITUTIONAL_SLOT_RESERVED' });
   continue;
  }
  const base = num(raw.baseScore, 0);
  const steps = Math.max(0, num(raw.steps, 0));
  const needComponent = round2(Math.max(0, num(raw.needPressure, 0)) * w.needWeight);
  const travelPenalty = round2(Math.min(w.maxTravelPenalty, steps * w.travelPenaltyPerStep));
  const experienceBonus = round2(Math.min(w.maxPracticeBonus, Math.max(0, num(raw.practiceCount, 0)) * w.practiceBonusPerReceipt));
  const commitmentBonus = round2(Math.max(0, num(raw.commitmentUrgency, 0)) * w.commitmentWeight);
  const waitBonus = round2(Math.min(w.maxWaitBonus, (Math.max(0, num(raw.waitMinutes, 0)) / 10) * w.waitBonusPer10Min));
  const interestComponent = round2(clamp(num(raw.interestDelta, 0), w.minInterestDelta, w.maxInterestDelta));
  const contextBonus = raw.sameContext === true ? round2(w.sameContextBonus) : 0;
  const total = round2(base + needComponent - travelPenalty + experienceBonus + commitmentBonus + waitBonus + interestComponent + contextBonus);

  ranked.push({
   id: raw.id,
   kind: raw.kind,
   personId: raw.personId ?? null,
   steps,
   reason: raw.reason ?? null,
   ...(raw.contactId !== undefined ? { contactId: raw.contactId } : {}),
   ...(raw.plotId !== undefined ? { plotId: raw.plotId } : {}),
   ...(raw.stallId !== undefined ? { stallId: raw.stallId } : {}),
   ...(raw.resourceId !== undefined ? { resourceId: raw.resourceId } : {}),
   total,
   breakdown: {
    base: round2(base),
    needComponent,
    travelPenalty: -travelPenalty,
    experienceBonus,
    commitmentBonus,
    waitBonus,
    interestComponent,
    ...(contextBonus !== 0 ? { contextBonus } : {})
   }
  });
 }

 ranked.sort((a, b) =>
  b.total - a.total ||
  a.steps - b.steps ||
  (a.personId ?? '').localeCompare(b.personId ?? '') ||
  a.kind.localeCompare(b.kind) ||
  a.id.localeCompare(b.id)
 );

 return { winner: ranked[0] ?? null, ranked, rejected };
}

export function formatDecisionTrace(scored) {
 if (!scored || !scored.winner) {
  const count = scored?.rejected?.length ?? 0;
  return count > 0
   ? `Keine ausführbare Option (${count} verworfen, z. B. ${scored.rejected[0].kind}: ${scored.rejected[0].reason}).`
   : 'Keine wählbaren Optionen vorhanden.';
 }
 const w = scored.winner;
 const parts = [`Gewählt: ${w.kind} (${w.total.toFixed(1)} Pkt., ${w.steps} Schritte)`];
 if (w.breakdown.needComponent > 0) parts.push(`Bedarf +${w.breakdown.needComponent.toFixed(1)}`);
 if (w.breakdown.experienceBonus > 0) parts.push(`Erfahrung +${w.breakdown.experienceBonus.toFixed(1)}`);
 if (w.breakdown.commitmentBonus > 0) parts.push(`Zusage +${w.breakdown.commitmentBonus.toFixed(1)}`);
 if (w.breakdown.contextBonus > 0) parts.push(`Wegbündelung +${w.breakdown.contextBonus.toFixed(1)}`);
 if (w.breakdown.interestComponent !== 0) {
  const sign = w.breakdown.interestComponent > 0 ? '+' : '';
  parts.push(`Interesse ${sign}${w.breakdown.interestComponent.toFixed(1)}`);
 }
 if (scored.ranked.length > 1) {
  const runner = scored.ranked[1];
  parts.push(`Zweitplatzierte Option: ${runner.kind} (${runner.total.toFixed(1)} Pkt.)`);
 }
 if (scored.rejected.length > 0) {
  parts.push(`${scored.rejected.length} nicht erreichbar/verworfen`);
 }
 return parts.join(' · ');
}
