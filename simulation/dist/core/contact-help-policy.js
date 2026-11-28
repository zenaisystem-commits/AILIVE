/** A2-02h: deliberately narrow, deterministic, explicit opt-in for a FIRST-HAND
 * autonomous help experience to reorder an already eligible NPC contact choice.
 * No mood, trust, learning ledger, claims, dialogue or NPC eligibility changes.
 */
import { canonical } from './canonical.js';
import { helpConsequencePreference } from './social-help-consequences.js';
import { collectEligibleContactCandidates } from './contact-choice.js';
import { WorldError } from './types.js';
export const CONTACT_HELP_POLICY_VERSION = 1;
const fail = (message) => { throw new WorldError('INVALID_CONTACT_HELP_POLICY', message); };
const compare = (a, b) => a.localeCompare(b, 'en');
const eventSequence = (s, id) => {
    if (typeof id !== 'string' || !id.startsWith(`${s.worldId}:`))
        return null;
    const n = Number(id.slice(s.worldId.length + 1));
    return Number.isSafeInteger(n) && n >= 1 && id === `${s.worldId}:${n}` && n <= s.version ? n : null;
};
const MAX_POINTS = 12;
const WINDOW = 6 * 10080;
/** No retroactive effect: only help fulfilled AFTER both opt-ins. Uses exactly
 * one latest proven root per directed pair, thus not a cumulative reward loop.
 * Receiving help is not equivalent to having performed it, nor to hearsay.
 */
export function verifiedHelpChoice(s, ownerId, counterpartId, at) {
    const result = { counterpartId, points: 0, rootEventId: null };
    if (!s.contactHelpPolicy || !s.socialHelpFulfillment?.experienceMemoryEnabledByEventId || !s.intelligence ||
        s.people[ownerId]?.kind !== 'NPC' || s.people[counterpartId]?.kind !== 'NPC' || ownerId === counterpartId ||
        !Number.isSafeInteger(at) || at < 0)
        return result;
    const enabled = eventSequence(s, s.contactHelpPolicy.enabledByEventId);
    const experienceEnabled = eventSequence(s, s.socialHelpFulfillment.experienceMemoryEnabledByEventId);
    if (enabled === null || experienceEnabled === null)
        return result;
    let bestSeq = -1, bestAt = -1;
    const learningRoots = new Set(s.learning?.byNpc[ownerId]?.expectations[counterpartId]?.evidenceIds ?? []);
    for (const r of Object.values(s.social.helpRequests)) {
        if (r.senderId !== ownerId || r.recipientId !== counterpartId || r.status !== 'FULFILLED' ||
            !r.scheduledEventId || !r.fulfilledEventId)
            continue;
        const rootSeq = eventSequence(s, r.fulfilledEventId);
        if (rootSeq === null || rootSeq <= enabled || rootSeq <= experienceEnabled || learningRoots.has(r.fulfilledEventId))
            continue;
        const m = s.intelligence.memories[`memory:${r.fulfilledEventId}:${ownerId}:episodic`];
        if (!m || m.ownerId !== ownerId || m.sourceEventId !== r.fulfilledEventId || m.source !== 'experienced' ||
            m.status !== 'active' || m.validUntil !== null || m.kind !== 'episodic' || m.confidence !== 100 ||
            m.topic !== 'social-action:HELP_GIVEN:RECIPIENT' || m.socialAction?.kind !== 'HELP_GIVEN' ||
            m.socialAction?.schemaVersion !== 1 || m.socialAction?.role !== 'RECIPIENT' ||
            m.socialAction?.counterpartId !== counterpartId || canonical(m.entities) !== canonical([ownerId, counterpartId]) ||
            !Number.isSafeInteger(m.timestamp) || m.timestamp < r.startsAt || m.timestamp >= r.endsAt ||
            m.timestamp > at || at - m.timestamp >= WINDOW)
            continue;
        if (rootSeq > bestSeq) {
            bestSeq = rootSeq;
            bestAt = m.timestamp;
            result.rootEventId = r.fulfilledEventId;
        }
    }
    if (bestAt < 0)
        return result;
    const weeks = Math.floor((at - bestAt) / 10080);
    result.points = Math.max(0, Math.trunc(MAX_POINTS * (6 - weeks) / 6));
    return result;
}
/** Only ranks the candidates already accepted by communication's original rules.
 * Policy is inert for zero or one candidate. Ties stay deterministic by ID.
 */
export function chooseDirectHelpContact(s, agent, at) {
    if (!s.contactHelpPolicy)
        return null;
    const snapshot = collectEligibleContactCandidates(s, agent, at);
    if (snapshot.candidates.length < 2)
        return null;
    const baseline = snapshot.candidates[0];
    const scores = snapshot.candidates.map(c => {
        const proof = verifiedHelpChoice(s, agent.personId, c.counterpartId, at);
        const consequence = helpConsequencePreference(s, agent.personId, c.counterpartId, at);
        return { candidate: c, proof, consequence, score: c.trust + c.sympathy + proof.points + consequence.points };
    }).sort((a, b) => b.score - a.score || compare(a.candidate.counterpartId, b.candidate.counterpartId));
    const top = scores[0];
    if (top.candidate.counterpartId === baseline.counterpartId)
        return null;
    const baselineScore = scores.find(x => x.candidate.counterpartId === baseline.counterpartId);
    // If a negative response causes avoidance, cite that source; otherwise cite
    // the positive direct-help proof. No outcome is interpreted as moral blame.
    const positiveOnly = snapshot.candidates.map(c => {
        const proof = verifiedHelpChoice(s, agent.personId, c.counterpartId, at);
        return { id: c.counterpartId, score: c.trust + c.sympathy + proof.points };
    }).sort((a, b) => b.score - a.score || compare(a.id, b.id))[0];
    const negative = positiveOnly.id !== top.candidate.counterpartId &&
        baselineScore.consequence.points < 0 && !!baselineScore.consequence.sourceEventId;
    const sourceEventId = negative ? baselineScore.consequence.sourceEventId : top.proof.rootEventId;
    const appliedPoints = negative ? baselineScore.consequence.points : top.proof.points;
    if (!sourceEventId || appliedPoints === 0)
        return null;
    return { model: negative ? 'SocialHelpConsequenceChoiceV1' : 'DirectHelpContactChoiceV1',
        policyEventId: s.contactHelpPolicy.enabledByEventId,
        at, senderId: agent.personId, baselineRecipientId: baseline.counterpartId,
        recipientId: top.candidate.counterpartId, candidateCount: snapshot.candidates.length,
        appliedPoints, rootEventId: sourceEventId };
}
export function prepareContactHelpPolicyEnable(s) {
    if (s.contactHelpPolicy || !s.scheduler.enabled || !s.intelligence ||
        !s.socialHelpFulfillment?.experienceMemoryEnabledByEventId)
        fail('Requires scheduler, E2, and an unused host opt-in');
    return { type: 'ContactHelpPolicyEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'DIRECT_RECEIVED_AUTONOMOUS_HELP_ONLY', maxPoints: MAX_POINTS } };
}
export function validateContactHelpPolicyEvent(s, e) {
    const planned = prepareContactHelpPolicyEnable(s);
    if (e.authorizationRef !== null || e.actorId !== planned.actorId || e.visibility !== planned.visibility ||
        canonical(e.affectedIds) !== canonical(planned.affectedIds) || canonical(e.payload) !== canonical(planned.payload))
        fail('Opt-in differs from trusted host contract');
}
export function validateContactHelpPolicyState(s) {
    if (!s.contactHelpPolicy)
        return;
    const p = s.contactHelpPolicy;
    if (p.contractVersion !== 1 || eventSequence(s, p.enabledByEventId) === null ||
        !s.scheduler.enabled || !s.intelligence || !s.socialHelpFulfillment?.experienceMemoryEnabledByEventId ||
        Object.keys(p).sort().join(',') !== 'contractVersion,enabledByEventId')
        fail('Invalid opt-in projection');
}
