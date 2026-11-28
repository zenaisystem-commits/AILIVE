/** A2-02j.1b: deterministic, opt-in, one-counter social negotiation.
 * The responder's offer is conditional consent; the requester accepts independently.
 * No legacy request is edited to pretend its original time changed.
 */
import { canonical } from './canonical.js';
import { hasCalendarConflict } from './social.js';
import { isSleepingTime } from './daily-life.js';
import { WorldError } from './types.js';
export const NEGOTIATION_EVENTS = new Set(['HelpNegotiationsEnabledV1', 'HelpCounterOfferedV1', 'HelpCounterAcceptedV1', 'HelpCounterExpiredV1']);
const eq = (a, b) => canonical(a) === canonical(b);
const assert = (condition, msg) => { if (!condition)
    throw new WorldError('INVALID_HELP_NEGOTIATION', msg); };
const safe = (n) => Number.isSafeInteger(n) && n >= 0;
const bothNPC = (s, r) => s.people[r.senderId]?.kind === 'NPC' && s.people[r.recipientId]?.kind === 'NPC';
function free(s, r, startsAt, endsAt) {
    if (!safe(startsAt) || !safe(endsAt) || startsAt >= endsAt)
        return false;
    for (const personId of [r.senderId, r.recipientId]) {
        if (hasCalendarConflict(s, personId, startsAt, endsAt))
            return false;
        if (s.intelligence?.config.identities.some(x => x.personId === personId) && isSleepingTime(s, personId, startsAt))
            return false;
    }
    return true;
}
export function prepareNegotiationsEnable(s) {
    assert(s.scheduler.enabled && !!s.socialHelpFulfillment && !s.helpNegotiations, 'Scheduler and autonomous help required; cannot enable twice');
    return { type: 'HelpNegotiationsEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, model: 'OneCounterOfferV1', maxAttempts: 2 } };
}
export function planCounterOffer(s, requestId, at) {
    const r = s.social.helpRequests[requestId];
    if (!s.helpNegotiations || !r || r.status !== 'COUNTER' || !bothNPC(s, r) ||
        s.helpNegotiations.offers[requestId] || !r.counterResponseEventId || !safe(at) || at < s.simMinute)
        return null;
    const expiresAt = at + 180;
    for (const offset of [240, 360, 540, 720, 960, 1200, 1440, 1680]) {
        const startsAt = Math.max(at, r.startsAt) + offset, endsAt = startsAt + (r.endsAt - r.startsAt);
        if (!safe(endsAt) || !free(s, r, startsAt, endsAt))
            continue;
        const newRequestId = `${r.id}-c1`;
        if (s.social.helpRequests[newRequestId])
            return null;
        return { contractVersion: 1, originalRequestId: r.id, newRequestId,
            sourceResponseEventId: r.counterResponseEventId, helperId: r.recipientId, senderId: r.senderId,
            locationId: r.locationId, startsAt, endsAt, expiresAt, proposedAt: at, status: 'PROPOSED' };
    }
    return null;
}
export function counterOfferChange(s, requestId, at) {
    const offer = planCounterOffer(s, requestId, at);
    return offer ? { type: 'HelpCounterOfferedV1', actorId: offer.helperId,
        affectedIds: [offer.helperId, offer.senderId], visibility: 'PRIVATE', payload: { offer } } : null;
}
export function planCounterAcceptance(s, senderId, at) {
    if (!s.helpNegotiations || s.people[senderId]?.kind !== 'NPC' || at < s.simMinute)
        return null;
    return Object.values(s.helpNegotiations.offers).filter(o => o.senderId === senderId &&
        o.status === 'PROPOSED' && at < o.expiresAt && o.startsAt > at + 30 &&
        s.social.helpRequests[o.originalRequestId]?.status === 'COUNTER' &&
        !s.social.helpRequests[o.newRequestId] &&
        free(s, s.social.helpRequests[o.originalRequestId], o.startsAt, o.endsAt))
        .sort((a, b) => a.proposedAt - b.proposedAt || a.originalRequestId.localeCompare(b.originalRequestId, 'en'))[0] ?? null;
}
export function counterAcceptanceChange(s, offer, taskId) {
    return { type: 'HelpCounterAcceptedV1', actorId: offer.senderId,
        affectedIds: [offer.senderId, offer.helperId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, originalRequestId: offer.originalRequestId, newRequestId: offer.newRequestId,
            taskId, sourceResponseEventId: offer.sourceResponseEventId,
            sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } };
}
export function expiredCounterChanges(s, senderId, at, taskId) {
    if (!s.helpNegotiations)
        return [];
    return Object.values(s.helpNegotiations.offers).filter(o => o.senderId === senderId && o.status === 'PROPOSED' && at >= o.expiresAt)
        .sort((a, b) => a.originalRequestId.localeCompare(b.originalRequestId, 'en'))
        .map(o => ({ type: 'HelpCounterExpiredV1', actorId: o.senderId, affectedIds: [o.senderId, o.helperId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, originalRequestId: o.originalRequestId, taskId,
            sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } }));
}
export function validateNegotiationEvent(s, e) {
    assert(e.authorizationRef === null, 'Negotiation is not a delegated avatar action');
    if (e.type === 'HelpNegotiationsEnabledV1') {
        const expected = prepareNegotiationsEnable(s);
        assert(e.actorId === null && e.visibility === 'INTERNAL' && e.causationId === 'help-negotiations-enable-v1' &&
            eq(e.affectedIds, expected.affectedIds) && eq(e.payload, expected.payload), 'Invalid trusted host enable');
        return;
    }
    assert(!!s.helpNegotiations && e.visibility === 'PRIVATE', 'Negotiation disabled');
    if (e.type === 'HelpCounterOfferedV1') {
        const offer = e.payload.offer;
        assert(offer && e.actorId === offer.helperId && eq(e.affectedIds, [offer.helperId, offer.senderId]) &&
            e.causationId.startsWith('scheduler-task-') && Number(offer.sourceResponseEventId.slice(s.worldId.length + 1)) >= s.version - 2 &&
            Number(offer.sourceResponseEventId.slice(s.worldId.length + 1)) <= s.version &&
            eq(offer, planCounterOffer(s, offer.originalRequestId, s.simMinute)), 'Offer requires immediate verified NPC counter response in the same scheduler bundle');
        return;
    }
    const p = e.payload;
    const o = s.helpNegotiations.offers[p.originalRequestId];
    assert(!!o && o.status === 'PROPOSED' && e.actorId === o.senderId &&
        eq(e.affectedIds, [o.senderId, o.helperId]) &&
        s.scheduler.lastNegotiationStepEventId === p.sourceSchedulerStepEventId &&
        e.causationId === `scheduler-task-${p.taskId}` && s.scheduler.lastNegotiationTaskId === p.taskId, 'Counter decision requires its own preceding NPC scheduler step');
    if (e.type === 'HelpCounterAcceptedV1') {
        const expected = planCounterAcceptance(s, o.senderId, s.simMinute);
        assert(!!expected && expected.originalRequestId === p.originalRequestId &&
            eq(p, { contractVersion: 1, originalRequestId: o.originalRequestId, newRequestId: o.newRequestId, taskId: p.taskId,
                sourceResponseEventId: o.sourceResponseEventId, sourceSchedulerStepEventId: p.sourceSchedulerStepEventId }), 'Acceptance must match a live offer and both calendars');
    }
    else {
        assert(s.simMinute >= o.expiresAt &&
            eq(p, { contractVersion: 1, originalRequestId: o.originalRequestId, taskId: p.taskId,
                sourceSchedulerStepEventId: p.sourceSchedulerStepEventId }), 'Counter expiry must be time-backed');
    }
}
export function applyNegotiationEvent(s, e) {
    if (e.type === 'HelpNegotiationsEnabledV1') {
        s.helpNegotiations = { contractVersion: 1, enabledByEventId: e.eventId, offers: {} };
        return;
    }
    if (e.type === 'HelpCounterOfferedV1') {
        const offer = e.payload.offer;
        s.helpNegotiations.offers[offer.originalRequestId] = { ...offer };
        return;
    }
    const p = e.payload;
    const o = s.helpNegotiations.offers[p.originalRequestId];
    if (e.type === 'HelpCounterAcceptedV1') {
        o.status = 'ACCEPTED';
        o.acceptedEventId = e.eventId;
        s.social.helpRequests[o.newRequestId] = { id: o.newRequestId, senderId: o.senderId,
            recipientId: o.helperId, locationId: o.locationId, startsAt: o.startsAt, endsAt: o.endsAt,
            expiresAt: o.expiresAt, status: 'ACCEPTED' };
        s.obligations[`help:${o.newRequestId}`] = { id: `help:${o.newRequestId}`, ownerId: o.helperId,
            locationId: o.locationId, startsAt: o.startsAt, endsAt: o.endsAt,
            kind: 'SOCIAL', status: 'CONFIRMED', origin: 'COMMITMENT' };
    }
    else {
        o.status = 'EXPIRED';
    }
    delete s.scheduler.lastNegotiationStepEventId;
    delete s.scheduler.lastNegotiationTaskId;
}
export function validateNegotiationState(s) {
    if (!s.helpNegotiations)
        return;
    const n = s.helpNegotiations;
    assert(n.contractVersion === 1 && n.enabledByEventId.startsWith(`${s.worldId}:`) &&
        !!s.socialHelpFulfillment, 'Invalid negotiation opt-in state');
    for (const [id, o] of Object.entries(n.offers)) {
        const r = s.social.helpRequests[id];
        assert(r?.status === 'COUNTER' && o.originalRequestId === id && o.helperId === r.recipientId &&
            o.senderId === r.senderId && o.locationId === r.locationId &&
            o.sourceResponseEventId === r.counterResponseEventId &&
            safe(o.startsAt) && safe(o.endsAt) && o.startsAt < o.endsAt &&
            ['PROPOSED', 'ACCEPTED', 'EXPIRED'].includes(o.status), 'Invalid counter offer projection');
        if (o.status === 'ACCEPTED') {
            const next = s.social.helpRequests[o.newRequestId], ob = s.obligations[`help:${o.newRequestId}`];
            assert(!!o.acceptedEventId && next?.senderId === o.senderId && next?.recipientId === o.helperId &&
                next?.startsAt === o.startsAt && next?.endsAt === o.endsAt &&
                !!ob && ob.ownerId === o.helperId && ob.locationId === o.locationId, 'Missing accepted counter attempt');
        }
    }
}
