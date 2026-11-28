import { experienceSignal } from './contact-choice.js';
import { canonical } from './canonical.js';
export const HELP_FEEDBACK_SHADOW_VERSION = 1;
const bad = (why) => { throw Error(`HELP_FEEDBACK_SHADOW_${why}`); };
const validId = (s, id) => typeof id === 'string' && id.startsWith(`${s.worldId}:`) &&
    Number.isSafeInteger(Number(id.slice(s.worldId.length + 1))) &&
    Number(id.slice(s.worldId.length + 1)) > 0 && id === `${s.worldId}:${Number(id.slice(s.worldId.length + 1))}`;
const int = (n) => Number.isSafeInteger(n) && typeof n === 'number' && n >= 0;
const same = (a, b) => canonical(a) === canonical(b);
const cmp = (a, b) => a.localeCompare(b, 'en');
const memoryValid = (m, id, ownerId, at) => !!m && m.id === id && m.ownerId === ownerId && m.sourceEventId && m.timestamp === at &&
    m.status === 'active' && m.validUntil === null;
const halfLife = (points, elapsed) => {
    // An explicitly proposed, integer, time-fading scoring rule; no persisted decay event.
    const weeks = Math.floor(elapsed / 10080);
    return weeks >= 6 ? 0 : Math.trunc(points * (6 - weeks) / 6);
};
/** Requires the complete, ordered trusted archive plus an already-validated state.
 * The archive is not silently repaired or inferred from memory text. */
export function extractHelpFeedbackEvidence(s, events, at = s.simMinute) {
    const intelligence = s.intelligence;
    if (!intelligence || !int(at) || at > s.simMinute || events.length !== s.version ||
        events.some((e, i) => e.worldId !== s.worldId || e.seq !== i + 1 || e.eventId !== `${s.worldId}:${i + 1}`))
        bad('INCOMPLETE_ARCHIVE');
    const byId = new Map(events.map(e => [e.eventId, e]));
    const result = [], directSeen = new Set();
    const roots = new Map();
    for (const e of events) {
        if (e.simMinute > at || !['SocialHelpFulfilledV1', 'SocialActConfirmedV1'].includes(e.type))
            continue;
        const p = e.payload, performerId = p.performerId, recipientId = e.type === 'SocialActConfirmedV1' ? p.recipientId : p.recipientId;
        if (typeof performerId !== 'string' || typeof recipientId !== 'string' || performerId === recipientId ||
            s.people[performerId]?.kind !== 'NPC' || s.people[recipientId]?.kind !== 'NPC' ||
            e.visibility !== 'PRIVATE' || e.actorId !== performerId || !same(e.affectedIds, [performerId, recipientId]))
            bad('INVALID_ROOT');
        if (e.type === 'SocialHelpFulfilledV1') {
            const requestId = p.requestId;
            const request = typeof requestId === 'string' ? s.social.helpRequests[requestId] : undefined;
            const step = byId.get(String(p.sourceSchedulerStepEventId));
            if (!request || request.fulfilledEventId !== e.eventId || request.status !== 'FULFILLED' ||
                request.recipientId !== performerId || request.senderId !== recipientId ||
                request.scheduledEventId !== p.scheduleEventId ||
                request.locationId !== p.locationId || request.startsAt !== p.startsAt ||
                request.endsAt !== p.endsAt || p.at !== e.simMinute ||
                p.obligationId !== `help:${requestId}` ||
                !validId(s, String(p.sourceSchedulerStepEventId)) ||
                step?.type !== 'SchedulerStep' || step.seq + 1 !== e.seq ||
                step.causationId !== e.causationId || step.payload.at !== e.simMinute ||
                step.payload.kind !== 'HELP_EXECUTE' || step.payload.personId !== performerId ||
                !same(step.payload.helpEvidence, { contractVersion: p.contractVersion, requestId: p.requestId,
                    scheduleEventId: p.scheduleEventId, performerId, recipientId, locationId: p.locationId,
                    startsAt: p.startsAt, endsAt: p.endsAt, at: p.at, obligationId: p.obligationId }))
                bad('INVALID_AUTONOMOUS_ROOT');
        }
        else if (p.kind !== 'HELP_GIVEN' || p.observation !== 'HOST_CONFIRMED_IN_PERSON' ||
            p.locationId === undefined || p.contractVersion !== 1)
            bad('INVALID_HOST_ROOT');
        roots.set(e.eventId, { performerId: performerId, recipientId: recipientId, at: e.simMinute });
    }
    for (const m of Object.values(intelligence.memories)) {
        if (m.timestamp > at || m.socialAction?.kind !== 'HELP_GIVEN')
            continue;
        if (!roots.has(m.sourceEventId))
            bad('UNVERIFIED_MEMORY_ROOT');
        const root = roots.get(m.sourceEventId);
        const performer = m.ownerId === root.performerId, recipient = m.ownerId === root.recipientId;
        if (!performer && !recipient || m.socialAction.role !== (performer ? 'PERFORMER' : 'RECIPIENT') ||
            m.socialAction.counterpartId !== (performer ? root.recipientId : root.performerId) ||
            !same(m.entities, [m.ownerId, m.socialAction.counterpartId]) ||
            !memoryValid(m, `memory:${m.sourceEventId}:${m.ownerId}:episodic`, m.ownerId, root.at) ||
            m.source !== 'experienced' || m.kind !== 'episodic' || m.confidence !== 100 ||
            m.emotionalImpact !== 0 || m.topic !== `social-action:HELP_GIVEN:${m.socialAction.role}`)
            bad('UNVERIFIED_DIRECT_MEMORY');
        const key = `${m.ownerId}\u0000${m.sourceEventId}`;
        if (directSeen.has(key))
            bad('DUPLICATE_DIRECT');
        directSeen.add(key);
        result.push({ ownerId: m.ownerId, counterpartId: m.socialAction.counterpartId, rootEventId: m.sourceEventId,
            memoryId: m.id, at: root.at, mode: performer ? 'DIRECT_PERFORMED' : 'DIRECT_RECEIVED', confidence: 100,
            chain: [m.ownerId], proposedPoints: performer ? 0 : 12,
            attribution: performer ? 'SELF_PERFORMED' : 'VERIFIED_HELP_PERFORMER' });
    }
    // Every root which opted into E2 must have both role-correct memories, not one invented witness.
    for (const [id, root] of roots) {
        const e = byId.get(id);
        const optIn = e.type === 'SocialHelpFulfilledV1' ? s.socialHelpFulfillment?.experienceMemoryEnabledByEventId :
            s.socialActionEvidence?.experienceMemoryEnabledByEventId;
        if (!optIn)
            continue;
        if (!validId(s, optIn) || Number(optIn.slice(s.worldId.length + 1)) >= e.seq)
            continue; // old pre-opt-in actions
        if (!directSeen.has(`${root.performerId}\u0000${id}`) || !directSeen.has(`${root.recipientId}\u0000${id}`))
            bad('MISSING_DIRECT_MEMORY');
    }
    // A HEARD holder has a claim and an owner-bound semantic memory from the actual delivery.
    for (const k of Object.values(s.social.knowledge)) {
        if (k.mode !== 'HEARD' || k.receivedAt > at || !roots.has(k.rootEvidenceId))
            continue;
        const claim = s.social.claims[k.claimId], root = roots.get(k.rootEvidenceId);
        if (claim?.kind !== 'HELP_REPORT_V1' || claim.evidenceId !== k.rootEvidenceId ||
            claim.id !== `help-report:${k.rootEvidenceId}` || claim.subjectId !== root.performerId ||
            k.id !== `k:${k.holderId}:${claim.id}` || k.claimId !== claim.id ||
            k.rootEvidenceId !== claim.evidenceId || s.people[k.holderId]?.kind !== 'NPC' ||
            k.chain.length < 2 || k.chain.length > 8 || new Set(k.chain).size !== k.chain.length ||
            k.chain.at(-1) !== k.holderId || !int(k.confidence) || k.confidence > 100 ||
            !k.sourceKnowledgeId)
            bad('UNVERIFIED_HEARD');
        let current = k, depth = 0;
        while (current.mode === 'HEARD') {
            const previous = s.social.knowledge[current.sourceKnowledgeId];
            if (!previous || previous.holderId !== current.sourcePersonId ||
                previous.claimId !== claim.id || previous.rootEvidenceId !== k.rootEvidenceId ||
                previous.receivedAt > current.receivedAt ||
                !same(current.chain, [...previous.chain, current.holderId]) || ++depth > 7)
                bad('BROKEN_SOURCE_CHAIN');
            current = previous;
        }
        if (current.mode !== 'SELF_REPORT' || current.rootEvidenceId !== k.rootEvidenceId ||
            current.chain.length !== 1 || current.sourceKnowledgeId !== null ||
            !directSeen.has(`${current.holderId}\u0000${k.rootEvidenceId}`))
            bad('NO_FIRSTHAND_ANCHOR');
        const matches = Object.values(intelligence.memories).filter(m => m.ownerId === k.holderId &&
            m.socialReport?.claimId === claim.id && m.socialReport.rootEventId === k.rootEvidenceId &&
            m.socialReport.sourceKnowledgeId === k.sourceKnowledgeId && m.timestamp === k.receivedAt);
        if (matches.length !== 1)
            bad('MISSING_HEARD_MEMORY');
        const m = matches[0], source = byId.get(m.sourceEventId);
        if (!source || !['SocialReportDeliveredV1', 'SocialReportRelayedV1'].includes(source.type) ||
            source.actorId !== k.sourcePersonId || source.payload.recipientId !== k.holderId ||
            source.payload.speakerId !== k.sourcePersonId || source.payload.sourceId !== (source.type === 'SocialReportDeliveredV1' ?
            `memory:${k.rootEvidenceId}:${k.sourcePersonId}:episodic` : k.sourceKnowledgeId) ||
            m.id !== `memory:${source.eventId}:${k.holderId}:semantic` || m.source !== 'reported' ||
            m.kind !== 'semantic' || m.socialReport?.speakerId !== k.sourcePersonId || m.status !== 'active')
            bad('UNVERIFIED_HEARD_EVENT');
        // All hearers learn about the helper; no implication of direct participation.
        result.push({ ownerId: k.holderId, counterpartId: root.performerId, rootEventId: k.rootEvidenceId,
            memoryId: m.id, at: k.receivedAt, mode: 'HEARD', confidence: k.confidence, chain: [...k.chain],
            proposedPoints: Math.min(3, Math.floor(4 * k.confidence / 100)), attribution: 'SOURCED_SECONDHAND' });
    }
    return result.sort((a, b) => a.ownerId.localeCompare(b.ownerId, 'en') ||
        cmp(a.counterpartId, b.counterpartId) || cmp(a.rootEventId, b.rootEventId) || cmp(a.mode, b.mode));
}
/** Positive evidence from one root is never added twice for the same owner/counterpart.
 * The source can be analyzed as rumor, but the default decision hypothesis excludes hearsay. */
export function rankHelpFeedbackShadow(s, events, ownerId, counterpartIds, at = s.simMinute, includeHearsay = false) {
    if (s.people[ownerId]?.kind !== 'NPC' || new Set(counterpartIds).size !== counterpartIds.length ||
        counterpartIds.some(id => id === ownerId || s.people[id]?.kind !== 'NPC'))
        bad('INVALID_CANDIDATES');
    const evidence = extractHelpFeedbackEvidence(s, events, at);
    return counterpartIds.map(counterpartId => {
        const relation = s.relationships.find(r => r.fromId === ownerId && r.toId === counterpartId);
        const existing = experienceSignal(s, ownerId, counterpartId, at);
        const existingLearning = existing.status === 'ESTABLISHED' ? Math.max(-20, Math.min(20, Math.round(existing.effectiveScore * 0.5))) : 0;
        const rootIds = new Set(), overlapSuppressed = [];
        let direct = 0, hearsay = 0;
        const rawLearningSources = s.learning?.byNpc[ownerId]?.expectations[counterpartId]?.evidenceIds ?? [];
        for (const e of evidence.filter(e => e.ownerId === ownerId && e.counterpartId === counterpartId)) {
            if (rootIds.has(e.rootEventId))
                continue;
            rootIds.add(e.rootEventId);
            // Future rules may learn from the same source. Never count an identical event in both channels.
            if (rawLearningSources.includes(e.rootEventId)) {
                overlapSuppressed.push(e.rootEventId);
                continue;
            }
            if (e.mode === 'DIRECT_RECEIVED')
                direct += halfLife(e.proposedPoints, at - e.at);
            else if (e.mode === 'HEARD')
                hearsay += halfLife(e.proposedPoints, at - e.at);
        }
        direct = Math.min(18, direct);
        hearsay = Math.min(4, hearsay);
        const baseRelation = (relation?.trust ?? 0) + (relation?.sympathy ?? 0);
        return { counterpartId, baseRelation, existingLearning, direct, hearsay,
            directAndBase: baseRelation + direct,
            fullHypothesis: baseRelation + existingLearning + direct + (includeHearsay ? hearsay : 0),
            evidenceIds: [...rootIds].sort(cmp), overlapSuppressed };
    }).sort((a, b) => b.fullHypothesis - a.fullHypothesis || cmp(a.counterpartId, b.counterpartId));
}
