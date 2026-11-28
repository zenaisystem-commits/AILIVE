/** P1.6-A2-02d D1: explicitly host-attested oral transmission of a first-hand HELP_GIVEN memory.
 * This is not the original world event, a witness claim, or a verified emotion. */
import { canonical } from './canonical.js';
import { addMemory, memoryFromEvent } from './memory.js';
import { isSleepingTime } from './daily-life.js';
import { WorldError } from './types.js';
export const SOCIAL_REPORT_EVENTS = new Set(['SocialActionReportingEnabledV1', 'SocialReportDeliveredV1', 'SocialReportRelayEnabledV1', 'SocialReportRelayedV1']);
const exact = (x, keys) => !!x && typeof x === 'object' && !Array.isArray(x) &&
    canonical(Object.keys(x).sort()) === canonical([...keys].sort());
function need(ok, reason) { if (!ok)
    throw new WorldError('INVALID_SOCIAL_REPORT', reason); }
const id = (s, claim) => `k:${s}:${claim}`;
const directExperiences = (s) => !!s.socialActionEvidence?.experienceMemoryEnabledByEventId || !!s.socialHelpFulfillment?.experienceMemoryEnabledByEventId;
const reportingEnabled = (s) => !!s.socialActionEvidence?.reportingEnabledByEventId || !!s.socialHelpFulfillment?.reportingEnabledByEventId;
const relayEnabled = (s) => !!s.socialActionEvidence?.relayEnabledByEventId || !!s.socialHelpFulfillment?.relayEnabledByEventId;
export function prepareSocialReportingEnable(s) {
    need(directExperiences(s) && !!s.intelligence && !reportingEnabled(s), 'An experience-enabled world and unused reporting opt-in are required');
    return { type: 'SocialActionReportingEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'HELP_GIVEN_FIRSTHAND_REPORT' } };
}
function firstHandEvidence(s, req) {
    const m = s.intelligence?.memories[req.sourceId];
    need(m && m.ownerId === req.speakerId && m.kind === 'episodic' && m.source === 'experienced' &&
        m.socialAction?.schemaVersion === 1 && m.socialAction.kind === 'HELP_GIVEN' &&
        (m.socialAction.role === 'PERFORMER' || m.socialAction.role === 'RECIPIENT') &&
        m.id === `memory:${m.sourceEventId}:${req.speakerId}:episodic` &&
        m.sourceEventId.startsWith(`${s.worldId}:`) && m.timestamp <= s.simMinute, 'A first-hand, owner-scoped, event-backed help memory is required');
    const other = m.socialAction.counterpartId;
    need(s.people[other]?.kind === 'NPC' && other !== req.speakerId && m.entities.length === 2 &&
        m.entities[0] === req.speakerId && m.entities[1] === other, 'Unverifiable participant roles');
    return { rootEventId: m.sourceEventId,
        performerId: m.socialAction.role === 'PERFORMER' ? req.speakerId : other,
        beneficiaryId: m.socialAction.role === 'RECIPIENT' ? req.speakerId : other };
}
/** No replay-time dependence on the current time or external APIs. */
export function prepareSocialReport(s, req) {
    need(exact(req, ['contractVersion', 'kind', 'speakerId', 'recipientId', 'sourceId', 'delivery']) &&
        req.contractVersion === 1 && req.kind === 'HELP_REPORT_V1' &&
        req.delivery === 'HOST_CONFIRMED_IN_PERSON', 'Unsupported report contract');
    need(reportingEnabled(s) && !!s.intelligence && s.scheduler.enabled, 'Reporting has not been explicitly enabled');
    const { speakerId, recipientId } = req;
    need(typeof speakerId === 'string' && typeof recipientId === 'string' && speakerId !== recipientId &&
        s.people[speakerId]?.kind === 'NPC' && s.people[recipientId]?.kind === 'NPC', 'Two different NPCs are required');
    const origin = firstHandEvidence(s, req);
    const claimId = `help-report:${origin.rootEventId}`;
    need(!s.social.knowledge[id(recipientId, claimId)] &&
        !Object.values(s.intelligence.memories).some(m => m.ownerId === recipientId && m.source === 'experienced' &&
            m.socialAction?.kind === 'HELP_GIVEN' && m.sourceEventId === origin.rootEventId), 'Recipient already knows this event from a direct experience or prior report');
    const currentClaim = s.social.claims[claimId];
    need(!currentClaim || (currentClaim.kind === 'HELP_REPORT_V1' &&
        currentClaim.subjectId === origin.performerId && currentClaim.evidenceId === origin.rootEventId), 'The existing claim is inconsistent with the event');
    const anchor = s.social.knowledge[id(speakerId, claimId)];
    need(!anchor || (anchor.mode === 'SELF_REPORT' && anchor.holderId === speakerId &&
        anchor.rootEvidenceId === origin.rootEventId && anchor.sourceKnowledgeId === null &&
        canonical(anchor.chain) === canonical([speakerId])), 'D1 only transmits from first-hand narrator anchors');
    for (const who of [speakerId, recipientId]) {
        const a = s.scheduler.agents[who];
        need(a && !a.transit && !a.duty && !['WORK', 'SLEEP', 'TRAVEL'].includes(a.activity) &&
            !isSleepingTime(s, who), 'Both participants must be awake, available and off duty');
    }
    need(s.scheduler.agents[speakerId].locationId === s.scheduler.agents[recipientId].locationId, 'A host-attested in-person report requires co-location');
    return { type: 'SocialReportDeliveredV1', actorId: speakerId, affectedIds: [speakerId, recipientId],
        visibility: 'PRIVATE', payload: { ...req } };
}
export function prepareSocialRelayEnable(s) {
    need(reportingEnabled(s) && !!s.intelligence && !relayEnabled(s), 'Relay requires first-hand reporting and an unused opt-in');
    return { type: 'SocialReportRelayEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'HELP_GIVEN_SECONDHAND_RELAY' } };
}
export function prepareSocialRelay(s, r) {
    need(exact(r, ['contractVersion', 'kind', 'speakerId', 'recipientId', 'sourceId', 'delivery']) &&
        r.contractVersion === 1 && r.kind === 'HELP_REPORT_RELAY_V1' &&
        r.delivery === 'HOST_CONFIRMED_IN_PERSON', 'Unsupported relay contract');
    need(relayEnabled(s) && !!s.intelligence && s.scheduler.enabled, 'Relay is not enabled');
    const { speakerId, recipientId } = r;
    need(typeof speakerId === 'string' && typeof recipientId === 'string' && speakerId !== recipientId &&
        s.people[speakerId]?.kind === 'NPC' && s.people[recipientId]?.kind === 'NPC', 'Two distinct NPCs are required');
    need(typeof r.sourceId === 'string', 'A speaker-owned knowledge ID is required');
    const source = s.social.knowledge[r.sourceId];
    need(source && source.id === r.sourceId && source.holderId === speakerId && source.mode === 'HEARD' &&
        source.chain.length >= 2 && source.chain.length < 8 && source.chain.at(-1) === speakerId &&
        !source.chain.includes(recipientId) && source.receivedAt <= s.simMinute, 'Only existing second-hand knowledge on an acyclic, bounded chain may be relayed');
    const claim = s.social.claims[source.claimId];
    need(claim?.kind === 'HELP_REPORT_V1' && claim.evidenceId === source.rootEvidenceId &&
        claim.id === `help-report:${claim.evidenceId}` && claim.evidenceId.startsWith(`${s.worldId}:`) &&
        !s.social.knowledge[id(recipientId, claim.id)] &&
        !Object.values(s.intelligence.memories).some(m => m.ownerId === recipientId &&
            m.source === 'experienced' && m.socialAction?.kind === 'HELP_GIVEN' && m.sourceEventId === claim.evidenceId), 'Unknown help report or recipient already knows this event');
    // Claim possession alone is not enough: there must be a personal report memory
    // from the actual earlier delivery whose lineage matches the source entry.
    need(Object.values(s.intelligence.memories).some(m => m.ownerId === speakerId &&
        m.source === 'reported' && m.kind === 'semantic' && m.socialReport?.kind === 'HELP_REPORT_V1' &&
        m.socialReport.claimId === claim.id && m.socialReport.rootEventId === claim.evidenceId &&
        m.socialReport.sourceKnowledgeId === source.sourceKnowledgeId), 'Speaker cannot relay knowledge without the corresponding sourced memory');
    for (const who of [speakerId, recipientId]) {
        const a = s.scheduler.agents[who];
        need(a && !a.transit && !a.duty && !['WORK', 'SLEEP', 'TRAVEL'].includes(a.activity) &&
            !isSleepingTime(s, who), 'Both participants must be awake, available and off duty');
    }
    need(s.scheduler.agents[speakerId].locationId === s.scheduler.agents[recipientId].locationId, 'The host must attest a real in-person relay');
    return { type: 'SocialReportRelayedV1', actorId: speakerId, affectedIds: [speakerId, recipientId],
        visibility: 'PRIVATE', payload: { ...r } };
}
export function validateSocialReportEvent(s, e) {
    const planned = e.type === 'SocialActionReportingEnabledV1' ? prepareSocialReportingEnable(s) :
        e.type === 'SocialReportRelayEnabledV1' ? prepareSocialRelayEnable(s) :
            e.type === 'SocialReportRelayedV1' ? prepareSocialRelay(s, e.payload) :
                prepareSocialReport(s, e.payload);
    need(e.authorizationRef === null && e.actorId === planned.actorId && e.visibility === planned.visibility &&
        canonical(e.affectedIds) === canonical(planned.affectedIds) &&
        canonical(e.payload) === canonical(planned.payload), 'Report differs from the trusted host contract');
}
export function applySocialReportEvent(s, e) {
    if (e.type === 'SocialActionReportingEnabledV1') {
        if (s.socialActionEvidence?.experienceMemoryEnabledByEventId)
            s.socialActionEvidence.reportingEnabledByEventId = e.eventId;
        else
            s.socialHelpFulfillment.reportingEnabledByEventId = e.eventId;
        return;
    }
    if (e.type === 'SocialReportRelayEnabledV1') {
        if (s.socialActionEvidence?.reportingEnabledByEventId)
            s.socialActionEvidence.relayEnabledByEventId = e.eventId;
        else
            s.socialHelpFulfillment.relayEnabledByEventId = e.eventId;
        return;
    }
    if (e.type === 'SocialReportRelayedV1') {
        const r = e.payload;
        const from = s.social.knowledge[r.sourceId];
        const claim = s.social.claims[from.claimId];
        const next = { id: id(r.recipientId, from.claimId), holderId: r.recipientId,
            claimId: from.claimId, sourcePersonId: r.speakerId, sourceKnowledgeId: r.sourceId,
            rootEvidenceId: from.rootEvidenceId, receivedAt: s.simMinute,
            confidence: Math.max(25, from.confidence - 15), mode: 'HEARD', chain: [...from.chain, r.recipientId] };
        s.social.knowledge[next.id] = next;
        // The claim's subject is the originally attested performer; its author is not changed.
        const performer = s.people[claim.subjectId].name;
        const subject = s.people[(s.intelligence?.memories && Object.values(s.intelligence.memories).find(m => m.socialAction?.kind === 'HELP_GIVEN' && m.sourceEventId === from.rootEvidenceId &&
            m.socialAction.role === 'PERFORMER'))?.socialAction?.counterpartId ?? '']?.name;
        // No new semantic facts are invented if a historical participant cannot be resolved.
        const summary = subject ? `${s.people[r.speakerId].name} erzählt weiter, dass ${performer} ${subject} geholfen hat.` :
            `${s.people[r.speakerId].name} berichtet aus zweiter Hand über eine Hilfe von ${performer}.`;
        const mem = memoryFromEvent(s, e, r.recipientId, summary, [...new Set([r.recipientId, r.speakerId, claim.subjectId])], 'reported', 40, 0, 'semantic', 'social-report:HELP_GIVEN');
        mem.socialReport = { schemaVersion: 1, kind: 'HELP_REPORT_V1', claimId: from.claimId,
            sourceKnowledgeId: r.sourceId, rootEventId: from.rootEvidenceId, speakerId: r.speakerId };
        addMemory(s, mem);
        return;
    }
    const r = e.payload;
    const evidence = firstHandEvidence(s, r), claimId = `help-report:${evidence.rootEventId}`;
    let claim = s.social.claims[claimId];
    if (!claim) {
        claim = { id: claimId, kind: 'HELP_REPORT_V1', subjectId: evidence.performerId,
            authoredBy: r.speakerId, evidenceId: evidence.rootEventId, createdAt: s.simMinute };
        s.social.claims[claimId] = claim;
    }
    const speakerKey = id(r.speakerId, claimId), receivedKey = id(r.recipientId, claimId);
    const source = { id: speakerKey, holderId: r.speakerId, claimId,
        sourcePersonId: r.speakerId, sourceKnowledgeId: null, rootEvidenceId: evidence.rootEventId,
        receivedAt: s.simMinute, confidence: 100, mode: 'SELF_REPORT', chain: [r.speakerId] };
    const received = { id: receivedKey, holderId: r.recipientId, claimId,
        sourcePersonId: r.speakerId, sourceKnowledgeId: speakerKey, rootEvidenceId: evidence.rootEventId,
        receivedAt: s.simMinute, confidence: 85, mode: 'HEARD', chain: [r.speakerId, r.recipientId] };
    if (!s.social.knowledge[speakerKey])
        s.social.knowledge[speakerKey] = source;
    s.social.knowledge[receivedKey] = received;
    const summary = `${s.people[r.speakerId].name} berichtet, dass ${s.people[evidence.performerId].name} ${s.people[evidence.beneficiaryId].name} geholfen hat.`;
    const memory = memoryFromEvent(s, e, r.recipientId, summary, [...new Set([r.recipientId, r.speakerId, evidence.performerId, evidence.beneficiaryId])], 'reported', 40, 0, 'semantic', 'social-report:HELP_GIVEN');
    memory.socialReport = { schemaVersion: 1, kind: 'HELP_REPORT_V1', claimId, sourceKnowledgeId: speakerKey,
        rootEventId: evidence.rootEventId, speakerId: r.speakerId };
    addMemory(s, memory);
}
export function validateSocialReportState(s) {
    const enabled = s.socialActionEvidence?.reportingEnabledByEventId ?? s.socialHelpFulfillment?.reportingEnabledByEventId;
    const relayed = s.socialActionEvidence?.relayEnabledByEventId ?? s.socialHelpFulfillment?.relayEnabledByEventId;
    if (relayed)
        need(!!enabled && relayed.startsWith(`${s.worldId}:`), 'Relay requires previously enabled reporting');
    if (enabled)
        need(directExperiences(s) &&
            enabled.startsWith(`${s.worldId}:`), 'Invalid reporting opt-in');
    for (const claim of Object.values(s.social.claims))
        if (claim.kind === 'HELP_REPORT_V1') {
            need(!!enabled && claim.id === `help-report:${claim.evidenceId}` &&
                claim.evidenceId.startsWith(`${s.worldId}:`) && s.people[claim.subjectId]?.kind === 'NPC', 'Invalid help report claim');
        }
    for (const k of Object.values(s.social.knowledge))
        if (s.social.claims[k.claimId]?.kind === 'HELP_REPORT_V1') {
            need(!!enabled && k.id === id(k.holderId, k.claimId) && k.rootEvidenceId === s.social.claims[k.claimId].evidenceId &&
                (k.mode === 'SELF_REPORT' || k.mode === 'HEARD') && k.chain.length <= 8, 'Invalid reported knowledge');
            if (k.mode === 'SELF_REPORT')
                need(k.sourceKnowledgeId === null && k.chain.length === 1 &&
                    k.chain[0] === k.holderId, 'Invalid report narrator');
            if (k.mode === 'HEARD') {
                const source = s.social.knowledge[k.sourceKnowledgeId];
                if (k.chain.length >= 3)
                    need(!!relayed && k.confidence === Math.max(25, (source?.confidence ?? 0) - 15), 'Invalid relay opt-in or source confidence');
                need(source && source.claimId === k.claimId && source.holderId === k.sourcePersonId &&
                    canonical(k.chain) === canonical([...source.chain, k.holderId]), 'Invalid report chain');
            }
        }
    for (const m of Object.values(s.intelligence?.memories ?? {}))
        if (m.socialReport) {
            need(!!enabled && m.kind === 'semantic' && m.source === 'reported' &&
                m.topic === 'social-report:HELP_GIVEN' && m.emotionalImpact === 0 &&
                m.confidence === 75 && m.socialReport.schemaVersion === 1 && m.socialReport.kind === 'HELP_REPORT_V1' &&
                m.id === `memory:${m.sourceEventId}:${m.ownerId}:semantic` &&
                s.social.knowledge[id(m.ownerId, m.socialReport.claimId)]?.sourceKnowledgeId === m.socialReport.sourceKnowledgeId &&
                s.social.claims[m.socialReport.claimId]?.evidenceId === m.socialReport.rootEventId, 'Invalid second-hand report memory');
        }
}
