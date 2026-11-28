import { WorldError } from './types.js';
import { portableExpectationAt } from './portable-memory.js';
const error = (code, msg) => { throw new WorldError(code, msg); };
const validTime = (v) => Number.isSafeInteger(v) && v >= 0;
const kId = (holder, claim) => `k:${holder}:${claim}`;
const current = (state, id) => { if (!state.people[id])
    error('UNKNOWN_PERSON', 'Unknown person'); };
function entry(state, id, holder) {
    const k = state.social.knowledge[id];
    if (!k || k.holderId !== holder)
        error('KNOWLEDGE_DENIED', 'Source not known to speaker');
    return k;
}
const c = (type, actorId, affectedIds, payload, visibility, protectedOwner) => ({ type, actorId, affectedIds, payload, visibility, ...(protectedOwner ? { protectedOwner } : {}) });
const protectedIfPlayer = (state, id) => id === state.protagonistId ? id : undefined;
/** P0.3 seed work shifts repeat daily even though only the first instance lives in obligations. */
/** Seed shifts are recurring commitments from initialization, not from scheduler activation. */
export function hasCalendarConflict(state, ownerId, startsAt, endsAt, exceptId, exceptInvitationId) {
    return Object.values(state.obligations).some(o => {
        if (o.id === exceptId || o.ownerId !== ownerId)
            return false;
        if (o.kind === 'SHIFT' && o.origin === 'SEED') {
            // Overlap [start,end) with any nonnegative daily occurrence, including already completed day 0.
            const first = Math.max(0, Math.floor((startsAt - o.endsAt) / 1440) + 1);
            const shiftedStart = o.startsAt + first * 1440, shiftedEnd = o.endsAt + first * 1440;
            return shiftedStart < endsAt && startsAt < shiftedEnd;
        }
        return o.status === 'CONFIRMED' && o.startsAt < endsAt && startsAt < o.endsAt;
    }) || Object.values(state.invitations).some(i => i.id !== exceptInvitationId && i.status === 'ACCEPTED' && (i.senderId === ownerId || i.recipientId === ownerId) && i.meetingAt < endsAt && startsAt < i.meetingAt + 1)
        || Object.values(state.goalsJobs?.byNpc ?? {}).some(l => {
            const g = l.active, j = g?.job;
            if (!g || !j || g.personId !== ownerId || j.id === exceptId)
                return false;
            const a = state.scheduler.agents[ownerId];
            const finish = j.status === 'RUNNING' ? j.finishAt : j.status === 'TRAVELLING' && a.transit ? a.transit.arriveAt + 20 - j.completedMinutes : null;
            return finish !== null && state.simMinute < endsAt && startsAt < finish;
        }) || Object.values(state.workHelpCommitments?.byRequest ?? {}).some(r => r.requestId !== exceptId &&
        r.status === 'CONFIRMED' && (r.ownerId === ownerId || r.helperId === ownerId) &&
        r.startsAt < endsAt && startsAt < r.endsAt);
}
export function isSocialAction(a) {
    return ['SHARE_SHIFT', 'INTERPRET', 'RELAY_CLAIM', 'REQUEST_HELP', 'RESPOND_HELP'].includes(a.type);
}
export function prepareSocial(state, a) {
    current(state, a.actorId);
    const who = a.actorId, now = state.simMinute;
    switch (a.type) {
        case 'SHARE_SHIFT': {
            current(state, a.recipientId);
            if (who === a.recipientId)
                error('INVALID_SOCIAL', 'Self-send forbidden');
            const shift = state.obligations[a.obligationId];
            if (!shift || shift.kind !== 'SHIFT' || shift.origin !== 'SEED' || shift.ownerId !== who)
                error('KNOWLEDGE_DENIED', 'May only report own confirmed seed shift');
            const claimId = `shift:${shift.id}`;
            const receiverId = kId(a.recipientId, claimId), senderId = kId(who, claimId);
            if (state.social.knowledge[receiverId])
                error('DUPLICATE_KNOWLEDGE', 'Already received this claim');
            const changes = [];
            if (!state.social.claims[claimId]) {
                const claim = { id: claimId, kind: 'SHIFT_REPORT', subjectId: who, obligationId: shift.id, authoredBy: who, evidenceId: `seed:obligation:${shift.id}`, createdAt: now };
                const self = { id: senderId, holderId: who, claimId, sourcePersonId: who, sourceKnowledgeId: null,
                    rootEvidenceId: claim.evidenceId, receivedAt: now, confidence: 100, mode: 'SELF_REPORT', chain: [who] };
                changes.push(c('KnowledgeRecorded', who, [who], { entry: self, claim }, 'PRIVATE', protectedIfPlayer(state, who)));
            }
            const recipient = { id: receiverId, holderId: a.recipientId, claimId, sourcePersonId: who,
                sourceKnowledgeId: senderId, rootEvidenceId: `seed:obligation:${shift.id}`, receivedAt: now, confidence: 85, mode: 'HEARD', chain: [who, a.recipientId] };
            changes.push(c('KnowledgeRecorded', who, [a.recipientId], { entry: recipient }, 'PRIVATE', protectedIfPlayer(state, who)));
            return changes;
        }
        case 'INTERPRET': {
            const observed = entry(state, a.sourceKnowledgeId, who);
            if (state.social.claims[observed.claimId]?.kind === 'HELP_REPORT_V1')
                error('POLICY_DENIED', 'Help interpretation requires an explicit epistemic contract');
            if (!['AVOIDING_MEETING', 'BUSY', 'UNCERTAIN'].includes(a.tag))
                error('INVALID_SOCIAL', 'Unknown interpretation');
            const sourceClaim = state.social.claims[observed.claimId];
            if (!sourceClaim)
                error('INVALID_SOCIAL', 'Missing source claim');
            if (sourceClaim.kind === 'INTERPRETATION')
                error('INVALID_SOCIAL', 'Nested interpretations not supported');
            const claimId = `interpret:${who}:${observed.id}:${a.tag}`;
            const id = kId(who, claimId);
            if (state.social.claims[claimId] || state.social.knowledge[id])
                error('DUPLICATE_KNOWLEDGE', 'Interpretation already recorded');
            const claim = { id: claimId, kind: 'INTERPRETATION', subjectId: sourceClaim.subjectId, tag: a.tag,
                authoredBy: who, evidenceId: observed.id, createdAt: now };
            const item = { id, holderId: who, claimId, sourcePersonId: who, sourceKnowledgeId: observed.id,
                rootEvidenceId: observed.rootEvidenceId, receivedAt: now, confidence: Math.min(55, observed.confidence), mode: 'INTERPRETATION', chain: [who] };
            return [c('KnowledgeRecorded', who, [who], { entry: item, claim }, 'PRIVATE', protectedIfPlayer(state, who))];
        }
        case 'RELAY_CLAIM': {
            current(state, a.recipientId);
            if (a.recipientId === who)
                error('INVALID_SOCIAL', 'Self relay forbidden');
            const observed = entry(state, a.knowledgeId, who);
            if (state.social.claims[observed.claimId]?.kind === 'HELP_REPORT_V1')
                error('POLICY_DENIED', 'Use the verified help-report transfer, not legacy relay');
            if (observed.chain.includes(a.recipientId) || observed.chain.length >= 8)
                error('CIRCULAR_RUMOR', 'Repeated or overlong provenance chain');
            const id = kId(a.recipientId, observed.claimId);
            if (state.social.knowledge[id])
                error('DUPLICATE_KNOWLEDGE', 'Recipient already holds claim');
            const item = { id, holderId: a.recipientId, claimId: observed.claimId,
                sourcePersonId: who, sourceKnowledgeId: observed.id, rootEvidenceId: observed.rootEvidenceId,
                receivedAt: now, confidence: Math.max(10, Math.floor(observed.confidence * 0.85)), mode: 'HEARD', chain: [...observed.chain, a.recipientId] };
            return [c('KnowledgeRecorded', who, [a.recipientId], { entry: item }, 'PRIVATE', protectedIfPlayer(state, who))];
        }
        case 'REQUEST_HELP': {
            current(state, a.recipientId);
            if (who === a.recipientId || !/^[A-Za-z0-9_-]{1,80}$/.test(a.requestId) || state.social.helpRequests[a.requestId])
                error('INVALID_HELP', 'Invalid request');
            if (!state.locations[a.locationId] || ![a.startsAt, a.endsAt, a.expiresAt].every(validTime) ||
                a.expiresAt <= now || a.expiresAt > a.startsAt || a.startsAt >= a.endsAt)
                error('INVALID_HELP', 'Invalid request interval');
            if (Object.values(state.social.helpRequests).filter(r => r.senderId === who && r.status === 'PENDING').length >= 3)
                error('SOCIAL_BUDGET', 'Too many open help requests from this NPC');
            const request = { id: a.requestId, senderId: who, recipientId: a.recipientId, locationId: a.locationId,
                startsAt: a.startsAt, endsAt: a.endsAt, expiresAt: a.expiresAt, status: 'PENDING' };
            return [c('HelpRequested', who, [who, a.recipientId], { request }, 'PRIVATE', protectedIfPlayer(state, who))];
        }
        case 'RESPOND_HELP': {
            const req = state.social.helpRequests[a.requestId];
            if (!req || req.recipientId !== who || req.status !== 'PENDING' || now >= req.expiresAt)
                error('INVALID_HELP', 'Not a live help request for actor');
            if (!['ACCEPTED', 'DECLINED', 'COUNTER'].includes(a.response))
                error('INVALID_HELP', 'Unsupported decision');
            const changes = [c('HelpResponded', who, [who, req.senderId], { requestId: req.id, response: a.response }, 'PRIVATE', protectedIfPlayer(state, who))];
            if (a.response === 'ACCEPTED') {
                const conflict = hasCalendarConflict(state, who, req.startsAt, req.endsAt);
                if (conflict)
                    error('CALENDAR_CONFLICT', 'Help would overlap an existing obligation');
                const obligationId = `help:${req.id}`;
                if (state.obligations[obligationId])
                    error('INVALID_HELP', 'Help commitment already exists');
                changes.push(c('CommitmentMade', who, [who], { id: obligationId, ownerId: who, locationId: req.locationId,
                    startsAt: req.startsAt, endsAt: req.endsAt }, 'PRIVATE', protectedIfPlayer(state, who)));
            }
            // A counterpart's feeling can change, but never unilaterally alter PLAYER feelings.
            if (req.senderId !== state.protagonistId) {
                const rel = state.relationships.find(r => r.fromId === req.senderId && r.toId === who);
                if (rel && a.response !== 'DECLINED')
                    changes.push(c('RelationshipAdjusted', who, [req.senderId, who], {
                        fromId: req.senderId, toId: who, sympathyDelta: a.response === 'ACCEPTED' ? 2 : 1,
                        trustDelta: a.response === 'ACCEPTED' ? 2 : 0, evidenceId: `help:${req.id}:${a.response}`
                    }, 'PRIVATE'));
            }
            return changes;
        }
    }
}
export function socialExpirations(state, toMinute) {
    return Object.values(state.social.helpRequests).filter(r => r.status === 'PENDING' && r.expiresAt <= toMinute)
        .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
        .map(r => c('HelpExpired', null, [r.recipientId, r.senderId], { requestId: r.id }, 'PRIVATE'));
}
/** Read-only and holder-filtered: never retrieve someone else's private memory for this agent. */
export function recall(state, holderId, { subjectId, limit = 8 } = {}) {
    current(state, holderId);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 8)
        error('INVALID_MEMORY', 'Memory limit 1..8');
    return Object.values(state.social.knowledge).filter(k => k.holderId === holderId)
        .filter(k => !subjectId || state.social.claims[k.claimId].subjectId === subjectId)
        .sort((a, b) => b.receivedAt - a.receivedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .slice(0, limit).map(k => ({ knowledge: { ...k, chain: [...k.chain] }, claim: { ...state.social.claims[k.claimId] } }));
}
/** Transparent local choice. This is NOT a language model or a psychological realism claim. */
export function suggestHelpResponse(state, actorId, requestId) {
    return explainHelpResponse(state, actorId, requestId).response;
}
/** Same evaluation as the planner, with an owner-bound causal trace. Reading it
 * never records an experience or grants access to another person's memories. */
export function explainHelpResponse(state, actorId, requestId) {
    const r = state.social.helpRequests[requestId];
    if (!r || r.recipientId !== actorId || state.people[actorId]?.kind !== 'NPC' || r.status !== 'PENDING' || state.simMinute >= r.expiresAt)
        error('INVALID_HELP', 'Only a pending NPC request can be auto-resolved');
    const conflicts = hasCalendarConflict(state, actorId, r.startsAt, r.endsAt);
    const rel = state.relationships.find(x => x.fromId === actorId && x.toId === r.senderId);
    const need = state.scheduler.agents[actorId]?.needs;
    const memory = portableExpectationAt(state, actorId, r.senderId, 'HELP');
    const development = state.portableMemory?.byNpc[actorId]?.development;
    const terms = { trust: rel?.trust ?? 0, sympathy: (rel?.sympathy ?? 0) / 2, social: (need?.social ?? 40) / 10,
        stress: -(need?.stress ?? 20) / 10, expectation: memory.score / 5,
        development: ((development?.traitDeltas.initiative ?? 0) + (development?.traitDeltas.uncertaintyTolerance ?? 0)) / 2 };
    const baselineUtility = terms.trust + terms.sympathy + terms.social + terms.stress;
    const utility = baselineUtility + terms.expectation + terms.development;
    const response = conflicts ? 'COUNTER' : utility >= 12 ? 'ACCEPTED' : utility >= 3 ? 'COUNTER' : 'DECLINED';
    return { model: 'HelpDecision', schemaVersion: 1, ruleVersion: 1,
        personId: actorId, requestId, at: state.simMinute, response: response,
        calendarConflict: conflicts, thresholds: { accept: 12, counter: 3 }, baselineUtility, utility, terms, memory,
        developmentEvidenceIds: [...new Set(development?.recentChanges.flatMap(x => x.evidenceIds) ?? [])],
        explanation: conflicts ? 'Ein bestätigter Termin überschneidet sich mit der Anfrage.' :
            `Bewertung ${utility.toFixed(2)} (Zusage ab 12, Gegenvorschlag ab 3): Beziehung und Bedürfnisse ${baselineUtility.toFixed(2)}, eigene Hilfeerfahrungen ${terms.expectation.toFixed(2)}, gelernte Entwicklung ${terms.development.toFixed(2)}.` };
}
