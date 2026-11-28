/** Social Contacts V7: opt-in real encounters and owner-specific, evidence-based appraisals.
 * Private interpretation is not a claim about another person's intention.
 */
import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { dailyPhase, routineFor, untilProtected } from './domain-daily-routine.js';
import { effectiveDomainProfile } from './domain-effective-profile.js';
import { meetingBudgetUsed, keepContactSeek, lifetimeMode } from './domain-retention.js';
const meetingExecutionEnabled = (v) => v.schemaVersion >= 2;
const meetingAppraisalsEnabled = (v) => v.schemaVersion >= 3;
const rec = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const safe = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const id = (v) => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(v) && !['__proto__', 'prototype', 'constructor', 'world'].includes(v);
const exact = (v, fields) => Object.keys(v).every(k => fields.includes(k));
function check(ok, msg, code = 'INVALID_MEETING') { if (!ok)
    throw new WorldError(code, msg); }
export function validateMeetingPolicy(v) {
    check(rec(v) && exact(v, ['schemaVersion', 'minLeadMinutes', 'maxLeadMinutes', 'durationMinutes', 'responseWindowMinutes', 'maxRecords', 'maxOpenPerNpc', 'minPartnerScore']) &&
        (v.schemaVersion === 1 || v.schemaVersion === 2 || v.schemaVersion === 3 || v.schemaVersion === 4) && safe(v.minLeadMinutes, 15, 1440) && safe(v.maxLeadMinutes, v.minLeadMinutes, 10080) &&
        safe(v.durationMinutes, 10, 240) && safe(v.responseWindowMinutes, 1, 120) &&
        v.minLeadMinutes > v.responseWindowMinutes + 1 && safe(v.maxRecords, 1, 512) && safe(v.maxOpenPerNpc, 1, 8) &&
        safe(v.minPartnerScore, -100, 200), 'Invalid V7 meeting policy', 'INVALID_CONTACT_CONFIG');
}
function ledger(s) {
    const l = s.socialContacts;
    check(l?.schemaVersion === 7, 'Social Contacts V7 is not enabled', 'FEATURE_NOT_ENABLED');
    return l;
}
const isParticipant = (m, actorId) => m.initiatorId === actorId || m.recipientId === actorId;
const overlaps = (a, b, c, d) => a < d && c < b;
function coPresent(s, a, b) {
    return s.people[a]?.contextId === s.people[b]?.contextId &&
        [a, b].every(id => s.scheduler.agents[id]?.activity === 'WAIT' && !s.scheduler.agents[id]?.transit);
}
function travelMinutes(s, from, to) {
    if (from === to)
        return 0;
    const distance = new Map([[from, 0]]), done = new Set();
    for (let n = 0; n < Object.keys(s.contexts).length; n++) {
        const source = [...distance.entries()].filter(([id]) => !done.has(id)).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0];
        if (!source)
            break;
        const [at, weight] = source;
        if (at === to)
            return weight;
        done.add(at);
        for (const edge of s.contexts[at]?.connections ?? []) {
            const possible = weight + edge.minutes;
            if (!distance.has(edge.contextId) || possible < distance.get(edge.contextId))
                distance.set(edge.contextId, possible);
        }
    }
    return distance.get(to) ?? null;
}
/** Own-only decision trace: never consult a partner's private schedule, needs or interests. */
export function evaluateMeeting(s, actorId, partnerId, venueContextId, startsAt, ignoreOwnProposalId = null) {
    const l = ledger(s), p = l.config.meetingPolicy;
    check(id(actorId) && id(partnerId) && id(venueContextId) && Object.hasOwn(s.people, actorId) &&
        Object.hasOwn(s.people, partnerId) && actorId !== partnerId, 'Invalid meeting principals', 'POLICY_DENIED');
    const own = s.people[actorId];
    const from = s.contexts[own.contextId];
    const venue = s.socialVisits?.config.venues.find(v => v.contextId === venueContextId);
    const route = from.kind === 'SPATIAL' && s.contexts[venueContextId]?.kind === 'SPATIAL' ? travelMinutes(s, from.id, venueContextId) : null;
    const shared = (l.knownPartnerInterests[actorId]?.[partnerId] ?? [])
        .filter(tag => s.personalities.profiles.find(profile => profile.personId === actorId)?.interests.includes(tag)).sort();
    const evidence = (l.relationships[actorId]?.[partnerId]?.sourceEventId);
    let reason = null;
    if (!s.scheduler.enabled || !venue || venueContextId === undefined)
        reason = 'VENUE_UNAVAILABLE';
    else if (!safe(startsAt, s.simMinute + p.minLeadMinutes, s.simMinute + p.maxLeadMinutes) ||
        startsAt + p.durationMinutes > Number.MAX_SAFE_INTEGER - 1440)
        reason = 'INVALID_TIME';
    else if (route === null || route > s.socialVisits.config.maxRouteMinutes ||
        s.simMinute + route > startsAt)
        reason = 'NO_ROUTE';
    else if (!coPresent(s, actorId, partnerId))
        reason = 'NOT_CO_PRESENT';
    else if (!(l.relationships[actorId]?.[partnerId]?.encounters > 0))
        reason = 'NO_SHARED_HISTORY';
    else if (l.boundaries[actorId]?.[partnerId]?.stance === 'WITHDRAWN')
        reason = 'WITHDRAWN';
    else if (Object.values(s.socialCommitments?.records ?? {}).some(c => c.status === 'ACCEPTED' &&
        c.promisorId === actorId && c.dueAt >= startsAt - 30 && c.dueAt < startsAt + p.durationMinutes + 30))
        reason = 'COMPETING_COMMITMENT';
    else if (Object.values(l.meetings).filter(m => m.id !== ignoreOwnProposalId &&
        ['PROPOSED', 'ACCEPTED'].includes(m.status) && isParticipant(m, actorId)).length >= p.maxOpenPerNpc)
        reason = 'TOO_MANY_PLANS';
    else if (Object.values(l.meetings).some(m => m.id !== ignoreOwnProposalId && (m.status === 'PROPOSED' && ((m.initiatorId === actorId && m.recipientId === partnerId) ||
        (m.initiatorId === partnerId && m.recipientId === actorId)) ||
        m.status === 'ACCEPTED' && isParticipant(m, actorId) && overlaps(startsAt, startsAt + p.durationMinutes, m.startsAt, m.endsAt))))
        reason = 'ALREADY_BOOKED';
    else {
        const routine = routineFor(s, actorId);
        if (routine && (dailyPhase(routine, startsAt) !== 'FREE' || untilProtected(routine, startsAt) < p.durationMinutes + 10))
            reason = 'PROTECTED_TIME';
    }
    // Firsthand familiarity and disclosed interests, not guessed private state.
    const relationship = l.relationships[actorId]?.[partnerId];
    const venueTags = s.socialVisits?.config.ruleVersion === 10
        ? s.socialVisits.config.venues.find(v => v.contextId === venueContextId)?.tags ?? [] : [];
    const ownInterests = s.personalities.profiles.find(profile => profile.personId === actorId)?.interests ?? [];
    const venueFit = venueTags.filter(tag => ownInterests.includes(tag)).length * 5;
    const experience = l.config.meetingPolicy.schemaVersion >= 3 ?
        l.relationshipEvidence[actorId]?.[partnerId] : undefined;
    const score = Math.max(-100, Math.min(200, 25 + (relationship?.inclination ?? 0) + shared.length * 12 +
        venueFit - Math.floor((route ?? 0) / 10) +
        Math.trunc((experience?.trust ?? 0) / 3) + Math.trunc((experience?.disposition ?? 0) / 2)));
    if (reason === null && score < p.minPartnerScore)
        reason = 'BELOW_THRESHOLD';
    return { actorId, partnerId, venueContextId, startsAt, eligible: reason === null, reason, score,
        knownSharedInterests: shared, sourceEventIds: evidence ? [evidence] : [], ownTravelMinutes: route };
}
/** This return value is private to the bound owner. Never put it in public snapshots. */
export function ownMeetingExperience(s, ownerId, partnerId) {
    const l = ledger(s);
    check(Object.hasOwn(s.people, ownerId) && Object.hasOwn(s.people, partnerId) && ownerId !== partnerId, 'Invalid directed meeting experience owner', 'POLICY_DENIED');
    return clone(l.relationshipEvidence[ownerId]?.[partnerId] ?? null);
}
const bounded = (value) => Math.max(-100, Math.min(100, value));
/** Only domain-verified private events update an owner's evidence. No host-authored rating. */
function writeExperience(s, ownerId, partnerId, sourceId, e, outcome, basis, delta) {
    const l = ledger(s);
    if (!meetingAppraisalsEnabled(l.config.meetingPolicy))
        return;
    const owners = l.relationshipEvidence[ownerId] ?? (l.relationshipEvidence[ownerId] = {});
    const prev = owners[partnerId];
    owners[partnerId] = { ownerId, partnerId,
        trust: bounded((prev?.trust ?? 0) + delta.trust),
        disposition: bounded((prev?.disposition ?? 0) + delta.disposition),
        completed: (prev?.completed ?? 0) + (outcome === 'COMPLETED' ? 1 : 0),
        unfulfilled: (prev?.unfulfilled ?? 0) + (outcome === 'MISSED' && basis === 'SELF_AT_VENUE_PARTNER_ABSENT_AT_DEADLINE' ? 1 : 0),
        cancellations: (prev?.cancellations ?? 0) + (outcome === 'CANCELLED' ? 1 : 0),
        declines: (prev?.declines ?? 0) + (outcome === 'DECLINED' ? 1 : 0),
        reconnections: (prev?.reconnections ?? 0) + (outcome === 'RECONNECTED' ? 1 : 0),
        lastOutcome: outcome, lastBasis: basis, at: s.simMinute, sourceEventId: e.eventId, sourceId };
    const current = owners[partnerId];
    // Estrangement is one's own response to repeated *observed* unfulfilled expectations,
    // not a universal verdict about the partner's intent. No silent friendship reset.
    if (outcome === 'MISSED' && basis === 'SELF_AT_VENUE_PARTNER_ABSENT_AT_DEADLINE' &&
        current.unfulfilled >= 3 && current.trust <= -9 &&
        l.boundaries[ownerId]?.[partnerId]?.stance !== 'WITHDRAWN' &&
        l.relationships[ownerId]?.[partnerId]) {
        const edges = l.boundaries[ownerId] ?? (l.boundaries[ownerId] = {});
        edges[partnerId] = { ownerId, partnerId, stance: 'WITHDRAWN', at: s.simMinute,
            sourceEventId: e.eventId, decisionEventId: e.eventId, reason: 'UNFULFILLED_MEETINGS' };
    }
}
/** Interpret the outcome from each owner's limited evidence, not omniscient blame. */
function appraiseMeeting(s, m, e) {
    const p = e.payload;
    if (p.outcome === 'COMPLETED') {
        for (const ownerId of [m.initiatorId, m.recipientId]) {
            const partnerId = ownerId === m.initiatorId ? m.recipientId : m.initiatorId;
            const tolerance = effectiveDomainProfile(s, ownerId)?.traits.uncertaintyTolerance ?? 5;
            writeExperience(s, ownerId, partnerId, m.id, e, 'COMPLETED', 'VERIFIED_CONTACT', { trust: 3 + Math.floor(tolerance / 4), disposition: 3 + Math.floor((10 - tolerance) / 4) });
        }
    }
    else if (p.outcome === 'MISSED') {
        for (const ownerId of [m.initiatorId, m.recipientId]) {
            const partnerId = ownerId === m.initiatorId ? m.recipientId : m.initiatorId;
            // A place at the deadline is a limited local observation, NOT proof of waiting
            // for the entire window, nor of the partner's reasons or intentions.
            const ownAgent = s.scheduler.agents[ownerId];
            if (s.people[ownerId].contextId !== m.venueContextId || ownAgent?.transit)
                continue;
            const theirAgent = s.scheduler.agents[partnerId];
            const partnerPresent = s.people[partnerId].contextId === m.venueContextId && !theirAgent?.transit;
            const tolerance = effectiveDomainProfile(s, ownerId)?.traits.uncertaintyTolerance ?? 5;
            writeExperience(s, ownerId, partnerId, m.id, e, 'MISSED', partnerPresent ?
                'SELF_AT_VENUE_NO_CONTACT' : 'SELF_AT_VENUE_PARTNER_ABSENT_AT_DEADLINE', partnerPresent ? { trust: 0, disposition: -1 } : { trust: -(3 + Math.floor((10 - tolerance) / 3)), disposition: -(2 + Math.floor((10 - tolerance) / 4)) });
        }
    }
}
/** Verified consent-based reconciliation, independent of meeting scheduling.
 * Only owners with prior meeting evidence gain an incremental repair. */
export function applyMeetingReconnection(s, e, contact) {
    const l = s.socialContacts;
    if (l?.schemaVersion !== 7 || !meetingAppraisalsEnabled(l.config.meetingPolicy) || contact.purpose !== 'RECONNECT')
        return;
    for (const ownerId of [contact.initiatorId, contact.recipientId]) {
        const partnerId = ownerId === contact.initiatorId ? contact.recipientId : contact.initiatorId;
        if (!l.relationshipEvidence[ownerId]?.[partnerId])
            continue;
        writeExperience(s, ownerId, partnerId, contact.id, e, 'RECONNECTED', 'VERIFIED_RECONNECTION', { trust: 4, disposition: 3 });
    }
}
export function ownMeetingPlans(s, actorId) {
    const l = ledger(s);
    check(Object.hasOwn(s.people, actorId), 'Unknown meeting owner', 'POLICY_DENIED');
    return Object.values(l.meetings).filter(m => isParticipant(m, actorId))
        .sort((a, b) => a.proposedAt - b.proposedAt || a.id.localeCompare(b.id)).map(clone);
}
export function prepareMeetingAction(s, a) {
    const l = ledger(s), p = l.config.meetingPolicy;
    check(rec(a) && id(a.actorId) && Object.hasOwn(s.people, a.actorId), 'Invalid actor', 'POLICY_DENIED');
    if (a.type === 'PROPOSE_MEETING') {
        check(exact(a, ['type', 'actorId', 'meetingId', 'recipientId', 'venueContextId', 'startsAt']) && id(a.meetingId) &&
            !Object.hasOwn(l.meetings, a.meetingId) && meetingBudgetUsed(s) < p.maxRecords, 'Meeting ID already used or record budget exceeded', 'MEETING_LIMIT');
        const decision = evaluateMeeting(s, a.actorId, a.recipientId, a.venueContextId, a.startsAt);
        check(decision.eligible, `Meeting unavailable: ${decision.reason}`, decision.reason === 'ALREADY_BOOKED' ? 'MEETING_CONFLICT' : 'INVALID_MEETING');
        return { type: 'MeetingProposedV2', actorId: a.actorId, affectedIds: [a.actorId, a.recipientId], visibility: 'PRIVATE',
            payload: { contractVersion: 1, id: a.meetingId, initiatorId: a.actorId, recipientId: a.recipientId,
                venueContextId: a.venueContextId, startsAt: a.startsAt, endsAt: a.startsAt + p.durationMinutes } };
    }
    if (a.type === 'RESPOND_MEETING') {
        check(exact(a, ['type', 'actorId', 'meetingId', 'response']) && id(a.meetingId) &&
            (a.response === 'ACCEPTED' || a.response === 'DECLINED'), 'Invalid meeting response');
        const m = l.meetings[a.meetingId];
        check(m && m.recipientId === a.actorId, 'Only the recipient can respond', 'POLICY_DENIED');
        check(m.status === 'PROPOSED' && s.simMinute <= m.proposedAt + p.responseWindowMinutes, 'Meeting no longer awaiting response', 'MEETING_CLOSED');
        check(coPresent(s, m.initiatorId, m.recipientId), 'No verified shared context for reply', 'INVALID_MEETING');
        if (a.response === 'ACCEPTED') {
            // Only the recipient's OWN feasibility is checked here; no omniscient privacy leak.
            const option = evaluateMeeting(s, a.actorId, m.initiatorId, m.venueContextId, m.startsAt, m.id);
            check(option.eligible, `Recipient cannot attend: ${option.reason}`, 'INVALID_MEETING');
        }
        return { type: 'MeetingRespondedV2', actorId: a.actorId, affectedIds: [m.initiatorId, m.recipientId], visibility: 'PRIVATE',
            payload: { contractVersion: 1, id: m.id, response: a.response } };
    }
    check(a.type === 'CANCEL_MEETING' && exact(a, ['type', 'actorId', 'meetingId']) && id(a.meetingId), 'Invalid cancellation');
    const m = l.meetings[a.meetingId];
    check(m && isParticipant(m, a.actorId), 'Only participants can cancel', 'POLICY_DENIED');
    check(m.status === 'ACCEPTED', 'Only accepted meetings may be cancelled', 'MEETING_CLOSED');
    // No remote cancellation until a declared communication channel exists.
    check(coPresent(s, m.initiatorId, m.recipientId), 'Cancellation requires a shared context', 'INVALID_MEETING');
    return { type: 'MeetingCancelledV2', actorId: a.actorId, affectedIds: [m.initiatorId, m.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, id: m.id, cancelledBy: a.actorId } };
}
/** V7-only contact-seek branch. Candidates use own first-hand evidence, public venues,
 * bounded future time slots and stable lexical tie-breaks. Never reads a partner's
 * schedule or creates an unbounded periodic meeting timer. */
export function nextAutonomousMeeting(s, actorId, meetingId) {
    const l = ledger(s), policy = l.config.meetingPolicy;
    if (!s.scheduler.enabled || meetingBudgetUsed(s) >= policy.maxRecords ||
        s.scheduler.agents[actorId]?.activity !== 'WAIT' ||
        Object.values(l.records).some(r => r.status === 'ACCEPTED' &&
            (r.initiatorId === actorId || r.recipientId === actorId)))
        return null;
    const active = Object.values(l.meetings).filter(m => ['PROPOSED', 'ACCEPTED'].includes(m.status) &&
        isParticipant(m, actorId));
    if (active.length >= policy.maxOpenPerNpc)
        return null;
    const partners = Object.keys(l.relationships[actorId] ?? {}).filter(partnerId => l.relationships[actorId][partnerId].encounters > 0 &&
        coPresent(s, actorId, partnerId) &&
        !Object.values(l.meetings).some(m => isParticipant(m, actorId) && isParticipant(m, partnerId) &&
            s.simMinute - m.proposedAt < l.config.cooldownMinutes)).sort().slice(0, 5);
    const venues = [...s.socialVisits.config.venues].sort((a, b) => a.contextId.localeCompare(b.contextId)).slice(0, 8);
    const earliest = Math.ceil((s.simMinute + Math.max(policy.minLeadMinutes, 180)) / 15) * 15;
    const candidates = [];
    for (const partnerId of partners)
        for (const venue of venues) {
            for (let slot = 0; slot < 8; slot++) {
                const startsAt = earliest + slot * 120;
                if (startsAt > s.simMinute + policy.maxLeadMinutes)
                    break;
                const option = evaluateMeeting(s, actorId, partnerId, venue.contextId, startsAt);
                if (option.eligible) {
                    candidates.push({ partnerId, venueContextId: venue.contextId, startsAt,
                        utility: option.score + Math.floor(venue.appeal / 10) });
                    break;
                }
            }
        }
    candidates.sort((a, b) => b.utility - a.utility || a.startsAt - b.startsAt ||
        a.partnerId.localeCompare(b.partnerId) || a.venueContextId.localeCompare(b.venueContextId));
    const chosen = candidates[0];
    return chosen ? prepareMeetingAction(s, { type: 'PROPOSE_MEETING', actorId, meetingId,
        recipientId: chosen.partnerId, venueContextId: chosen.venueContextId, startsAt: chosen.startsAt }) : null;
}
export function nextMeetingExpiry(s, t) {
    const l = ledger(s), m = l.meetings[t.meetingId];
    check(s.queue[0]?.id === t.id && m?.status === 'PROPOSED' && t.personId === m.recipientId &&
        t.at === m.proposedAt + l.config.meetingPolicy.responseWindowMinutes + 1, 'Invalid meeting expiration task', 'INVALID_SCHEDULE');
    return { type: 'MeetingExpiredV2', actorId: null, affectedIds: [m.initiatorId, m.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, id: m.id, taskId: t.id, at: t.at } };
}
/** A meeting succeeds only with an independently completed, consensual contact,
 * wholly inside the agreed window and the agreed physical venue. No inferred presence. */
export function nextMeetingCheck(s, t) {
    const l = ledger(s), m = l.meetings[t.meetingId];
    check(s.queue[0]?.id === t.id && m?.status === 'ACCEPTED' && t.personId === m.initiatorId &&
        t.at === m.endsAt + 1, 'Invalid scheduled meeting outcome task', 'INVALID_SCHEDULE');
    const contact = Object.values(l.records).filter(r => r.status === 'COMPLETED' &&
        (r.initiatorId === m.initiatorId && r.recipientId === m.recipientId ||
            r.initiatorId === m.recipientId && r.recipientId === m.initiatorId) &&
        r.contextId === m.venueContextId && r.invitedAt >= m.startsAt &&
        r.repliedAt !== null && r.repliedAt >= m.startsAt && r.endedAt !== null && r.endedAt <= m.endsAt &&
        r.responseEventId !== null && r.terminalEventId !== null)
        .sort((a, b) => a.endedAt - b.endedAt || a.id.localeCompare(b.id))[0];
    return { type: 'MeetingResolvedV2', actorId: null, affectedIds: [m.initiatorId, m.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, id: m.id, taskId: t.id, at: t.at,
            outcome: contact ? 'COMPLETED' : 'MISSED', completedContactId: contact?.id ?? null,
            attendance: contact ? {
                [m.initiatorId]: { at: contact.repliedAt, sourceEventId: contact.responseEventId },
                [m.recipientId]: { at: contact.repliedAt, sourceEventId: contact.responseEventId }
            } : {} } };
}
/** Scheduled contacts get priority over random new acquaintances, but retain the
 * ordinary invitation, individual consent, availability and cooldown checks. */
export function nextScheduledMeetingInvitation(s, actorId, contactId, prepareContactAction) {
    if (s.socialContacts?.schemaVersion !== 7 || !meetingExecutionEnabled(s.socialContacts.config.meetingPolicy))
        return null;
    const meetings = Object.values(s.socialContacts.meetings).filter(m => m.status === 'ACCEPTED' &&
        m.initiatorId === actorId && s.simMinute >= m.startsAt && s.simMinute < m.endsAt -
        s.socialContacts.config.durationMinutes - 1 &&
        s.people[actorId].contextId === m.venueContextId && s.people[m.recipientId].contextId === m.venueContextId)
        .sort((a, b) => a.startsAt - b.startsAt || a.id.localeCompare(b.id));
    for (const m of meetings) {
        try {
            return prepareContactAction(s, { type: 'INVITE_CONTACT', actorId, contactId, recipientId: m.recipientId });
        }
        catch (err) {
            if (!(err instanceof WorldError))
                throw err;
        }
    }
    return null;
}
export function applyMeetingChange(s, e) {
    const l = ledger(s), p = e.payload;
    if (e.type === 'MeetingProposedV2') {
        if (p.taskId !== undefined) {
            check(s.queue[0]?.id === p.taskId && s.queue[0].kind === 'CONTACT_SEEK', 'Autonomous meeting proposal must use its own contact tick', 'INVALID_SCHEDULE');
            s.simMinute = p.at;
            s.queue.shift();
            s.scheduler.processedTasks++;
            const nextAt = p.at + l.config.intervalMinutes;
            if (keepContactSeek(s) && safe(nextAt, 0, Number.MAX_SAFE_INTEGER - 1440))
                s.queue.push({ id: s.scheduler.nextTaskId++, at: nextAt, priority: 4,
                    personId: p.initiatorId, kind: 'CONTACT_SEEK' });
        }
        l.meetings[p.id] = { id: p.id, initiatorId: p.initiatorId, recipientId: p.recipientId,
            venueContextId: p.venueContextId, proposedAt: s.simMinute, startsAt: p.startsAt, endsAt: p.endsAt,
            status: 'PROPOSED', responseAt: null, terminalAt: null, proposalEventId: e.eventId,
            responseEventId: null, terminalEventId: null, completedContactId: null, attendance: {} };
        s.queue.push({ id: s.scheduler.nextTaskId++, at: s.simMinute + l.config.meetingPolicy.responseWindowMinutes + 1,
            priority: 2, personId: p.recipientId, kind: 'MEETING_EXPIRE', meetingId: p.id });
    }
    else {
        const m = l.meetings[p.id];
        check(!!m, 'Meeting event references unknown record');
        if (e.type === 'MeetingExpiredV2') {
            check(s.queue[0]?.id === p.taskId && s.queue[0].kind === 'MEETING_EXPIRE', 'Missing expiration receipt');
            s.simMinute = p.at;
            s.queue.shift();
            s.scheduler.processedTasks++;
            m.status = 'EXPIRED';
            m.terminalAt = s.simMinute;
            m.terminalEventId = e.eventId;
        }
        else if (e.type === 'MeetingRespondedV2') {
            m.status = p.response;
            m.responseAt = s.simMinute;
            m.responseEventId = e.eventId;
            if (p.response === 'DECLINED' && meetingAppraisalsEnabled(l.config.meetingPolicy))
                writeExperience(s, m.initiatorId, m.recipientId, m.id, e, 'DECLINED', 'DIRECT_DECLINE', { trust: 0, disposition: -1 });
            if (p.response === 'DECLINED') {
                m.terminalAt = s.simMinute;
                m.terminalEventId = e.eventId;
            }
            s.queue = s.queue.filter(t => !(t.kind === 'MEETING_EXPIRE' && t.meetingId === m.id));
            if (p.response === 'ACCEPTED' && meetingExecutionEnabled(l.config.meetingPolicy)) {
                s.queue.push({ id: s.scheduler.nextTaskId++, at: m.endsAt + 1, priority: 2,
                    personId: m.initiatorId, kind: 'MEETING_CHECK', meetingId: m.id });
                // Once-only opening wake; no new periodic scheduler chains.
                s.queue.push({ id: s.scheduler.nextTaskId++, at: m.startsAt, priority: 3,
                    personId: m.initiatorId, kind: 'MEETING_WAKE', meetingId: m.id });
            }
        }
        else if (e.type === 'MeetingResolvedV2') {
            check(s.queue[0]?.id === p.taskId && s.queue[0].kind === 'MEETING_CHECK', 'Missing meeting outcome task', 'INVALID_SCHEDULE');
            s.simMinute = p.at;
            s.queue.shift();
            s.scheduler.processedTasks++;
            m.status = p.outcome;
            m.completedContactId = p.completedContactId;
            m.attendance = clone(p.attendance);
            m.terminalAt = s.simMinute;
            m.terminalEventId = e.eventId;
            if (meetingAppraisalsEnabled(l.config.meetingPolicy))
                appraiseMeeting(s, m, e);
        }
        else if (e.type === 'MeetingCancelledV2') {
            m.status = 'CANCELLED';
            m.cancelledBy = p.cancelledBy;
            m.terminalAt = s.simMinute;
            m.terminalEventId = e.eventId;
            if (meetingAppraisalsEnabled(l.config.meetingPolicy)) {
                const ownerId = p.cancelledBy === m.initiatorId ? m.recipientId : m.initiatorId;
                writeExperience(s, ownerId, p.cancelledBy, m.id, e, 'CANCELLED', 'DIRECT_CANCELLATION', { trust: 0, disposition: -2 });
            }
            s.queue = s.queue.filter(t => !((t.kind === 'MEETING_CHECK' || t.kind === 'MEETING_WAKE') && t.meetingId === m.id));
        }
    }
    s.queue.sort((a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id);
}
export function validateMeetingState(s, l) {
    check(rec(l.meetings) && rec(l.relationshipEvidence) && (l.config.meetingPolicy.schemaVersion < 3 ? Object.keys(l.relationshipEvidence).length === 0 : true) &&
        meetingBudgetUsed(s) <= l.config.meetingPolicy.maxRecords, 'Invalid V7 meeting ledger');
    // Every cached appraisal must point at a real terminal meeting/contact event.
    check(rec(l.relationshipEvidence) && Object.keys(l.relationshipEvidence).length <= Object.keys(s.people).length, 'Invalid directed meeting evidence');
    for (const [ownerId, partners] of Object.entries(l.relationshipEvidence)) {
        check(Object.hasOwn(s.people, ownerId) && rec(partners) && Object.keys(partners).length < Object.keys(s.people).length, 'Invalid meeting evidence owner');
        for (const [partnerId, v] of Object.entries(partners)) {
            check(rec(v), 'Invalid directed meeting experience record');
            const m = l.meetings[v.sourceId];
            const r = l.records[v.sourceId];
            const meetingMatch = !!m && isParticipant(m, ownerId) && isParticipant(m, partnerId) &&
                m.terminalEventId === v.sourceEventId && m.terminalAt === v.at && m.status === v.lastOutcome;
            const reconnectionMatch = v.lastOutcome === 'RECONNECTED' && !!r && r.purpose === 'RECONNECT' &&
                r.status === 'COMPLETED' && r.terminalEventId === v.sourceEventId && r.endedAt === v.at &&
                [r.initiatorId, r.recipientId].includes(ownerId) && [r.initiatorId, r.recipientId].includes(partnerId);
            check(l.config.meetingPolicy.schemaVersion >= 3 && Object.hasOwn(s.people, partnerId) && partnerId !== ownerId &&
                rec(v) && exact(v, ['ownerId', 'partnerId', 'trust', 'disposition', 'completed', 'unfulfilled',
                'cancellations', 'declines', 'reconnections', 'lastOutcome', 'lastBasis', 'at', 'sourceEventId', 'sourceId']) &&
                v.ownerId === ownerId && v.partnerId === partnerId && safe(v.trust, -100, 100) && safe(v.disposition, -100, 100) &&
                ['completed', 'unfulfilled', 'cancellations', 'declines', 'reconnections'].every(k => safe(v[k], 0, (lifetimeMode(s) ? Number.MAX_SAFE_INTEGER : l.config.meetingPolicy.maxRecords + l.config.maxRecords))) &&
                v.completed + v.unfulfilled + v.cancellations + v.declines + v.reconnections <=
                    (lifetimeMode(s) ? Number.MAX_SAFE_INTEGER : l.config.meetingPolicy.maxRecords + l.config.maxRecords) &&
                ['COMPLETED', 'MISSED', 'CANCELLED', 'DECLINED', 'RECONNECTED'].includes(v.lastOutcome) &&
                ['VERIFIED_CONTACT', 'SELF_AT_VENUE_PARTNER_ABSENT_AT_DEADLINE', 'SELF_AT_VENUE_NO_CONTACT',
                    'DIRECT_CANCELLATION', 'DIRECT_DECLINE', 'VERIFIED_RECONNECTION'].includes(v.lastBasis) &&
                safe(v.at, 0, s.simMinute) && typeof v.sourceEventId === 'string' && v.sourceEventId.length > 0 &&
                (reconnectionMatch || meetingMatch), 'Invalid evidence-backed directed meeting experience');
        }
    }
    const expiries = s.queue.filter(t => t.kind === 'MEETING_EXPIRE');
    const checks = s.queue.filter(t => t.kind === 'MEETING_CHECK');
    const wakes = s.queue.filter(t => t.kind === 'MEETING_WAKE');
    for (const [key, m] of Object.entries(l.meetings)) {
        const p = l.config.meetingPolicy;
        check(rec(m) && id(key) && m.id === key && exact(m, ['id', 'initiatorId', 'recipientId', 'venueContextId', 'proposedAt', 'startsAt', 'endsAt', 'status',
            'responseAt', 'terminalAt', 'proposalEventId', 'responseEventId', 'terminalEventId', 'completedContactId', 'attendance', 'cancelledBy']) &&
            Object.hasOwn(s.people, m.initiatorId) && Object.hasOwn(s.people, m.recipientId) && m.initiatorId !== m.recipientId &&
            s.socialVisits?.config.venues.some(v => v.contextId === m.venueContextId) &&
            safe(m.proposedAt, 0, s.simMinute) && safe(m.startsAt, m.proposedAt + p.minLeadMinutes, m.proposedAt + p.maxLeadMinutes) &&
            m.endsAt === m.startsAt + p.durationMinutes &&
            (meetingExecutionEnabled(l.config.meetingPolicy) ? ['PROPOSED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED', 'COMPLETED', 'MISSED'] : ['PROPOSED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED']).includes(m.status) &&
            typeof m.proposalEventId === 'string' && m.proposalEventId.length > 0 &&
            (meetingExecutionEnabled(l.config.meetingPolicy) || m.completedContactId === null) &&
            (m.completedContactId === null || id(m.completedContactId) && Object.hasOwn(l.records, m.completedContactId)) &&
            rec(m.attendance) && Object.keys(m.attendance).every(who => isParticipant(m, who) &&
            rec(m.attendance[who]) && exact(m.attendance[who], ['at', 'sourceEventId']) &&
            safe(m.attendance[who].at, m.startsAt, m.endsAt) && typeof m.attendance[who].sourceEventId === 'string') &&
            (m.responseAt === null || safe(m.responseAt, m.proposedAt, s.simMinute)) &&
            (m.terminalAt === null || safe(m.terminalAt, m.proposedAt, s.simMinute)) &&
            (m.responseEventId === null || typeof m.responseEventId === 'string') &&
            (m.terminalEventId === null || typeof m.terminalEventId === 'string') &&
            (m.status === 'PROPOSED' ? m.responseAt === null && m.responseEventId === null && m.terminalAt === null && m.terminalEventId === null :
                m.status === 'ACCEPTED' ? m.responseAt !== null && m.responseEventId !== null && m.terminalAt === null && m.terminalEventId === null :
                    (m.status === 'COMPLETED' || m.status === 'MISSED') ? m.responseAt !== null && m.responseEventId !== null &&
                        m.terminalAt === m.endsAt + 1 && m.terminalEventId !== null &&
                        (m.status === 'COMPLETED' ? m.completedContactId !== null && Object.keys(m.attendance).length === 2 :
                            m.completedContactId === null && Object.keys(m.attendance).length === 0) :
                        m.status === 'EXPIRED' ? m.responseAt === null && m.responseEventId === null && m.terminalAt !== null && m.terminalEventId !== null :
                            m.status === 'DECLINED' ? m.responseAt !== null && m.responseEventId !== null && m.terminalAt === m.responseAt && m.terminalEventId === m.responseEventId :
                                m.responseAt !== null && m.responseEventId !== null && m.terminalAt !== null && m.terminalEventId !== null &&
                                    (m.cancelledBy === m.initiatorId || m.cancelledBy === m.recipientId)), 'Invalid V7 meeting record');
        check(wakes.filter(t => t.meetingId === key).length <= (meetingExecutionEnabled(l.config.meetingPolicy) && m.status === 'ACCEPTED' ? 1 : 0) &&
            (!meetingExecutionEnabled(l.config.meetingPolicy) || m.status !== 'ACCEPTED' || s.simMinute >= m.startsAt || wakes.filter(t => t.meetingId === key).length === 1), 'Missing or stale meeting-opening task', 'INVALID_SCHEDULE');
        check(checks.filter(t => t.meetingId === key).length === (meetingExecutionEnabled(l.config.meetingPolicy) && m.status === 'ACCEPTED' ? 1 : 0), 'Missing or stale meeting-outcome task', 'INVALID_SCHEDULE');
        check(expiries.filter(t => t.meetingId === key).length === (m.status === 'PROPOSED' ? 1 : 0), 'Missing or stale meeting-expiration task', 'INVALID_SCHEDULE');
    }
    for (const t of expiries)
        check(Object.hasOwn(l.meetings, t.meetingId), 'Orphan meeting expiration', 'INVALID_SCHEDULE');
    for (const t of checks)
        check(Object.hasOwn(l.meetings, t.meetingId), 'Orphan meeting check', 'INVALID_SCHEDULE');
    for (const t of wakes)
        check(Object.hasOwn(l.meetings, t.meetingId), 'Orphan meeting wake', 'INVALID_SCHEDULE');
    for (const who of Object.keys(s.people)) {
        const accepted = Object.values(l.meetings).filter(m => m.status === 'ACCEPTED' && isParticipant(m, who));
        for (let i = 0; i < accepted.length; i++)
            for (let j = i + 1; j < accepted.length; j++)
                check(!overlaps(accepted[i].startsAt, accepted[i].endsAt, accepted[j].startsAt, accepted[j].endsAt), 'Double-booked meeting recipient', 'MEETING_CONFLICT');
    }
}
