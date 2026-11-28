/** A2-02j.1b.2: a neutral, bounded NPC follow-up to a *verified* missed help.
 * The follow-up is a fresh request, not a claim about the helper's intent.
 * The existing response, negotiation and E1 execution paths handle it normally.
 */
import { canonical, clone } from './canonical.js';
import { hasCalendarConflict } from './social.js';
import { isSleepingTime } from './daily-life.js';
import { travelMinutes } from './travel-routing.js';
import { WorldError } from './types.js';
export const FOLLOW_UP_EVENTS = new Set(['HelpFollowUpsEnabledV1', 'HelpFollowUpRequestedV1']);
const same = (a, b) => canonical(a) === canonical(b);
const guard = (v, msg) => { if (!v)
    throw new WorldError('INVALID_HELP_FOLLOW_UP', msg); };
const minute = (n) => Number.isSafeInteger(n) && n >= 0;
const hasActive = (s, id, at) => Object.values(s.social.helpRequests).some(r => r.senderId === id && ((r.status === 'PENDING' && r.expiresAt > at) || (r.status === 'ACCEPTED' && r.endsAt > at)));
const asleep = (s, id, at) => !!s.intelligence?.config.identities.some(p => p.personId === id) && isSleepingTime(s, id, at);
export function prepareFollowUpsEnable(s) {
    guard(s.scheduler.enabled && !!s.socialHelpFulfillment && !!s.socialHelpConsequences && !!s.helpNegotiations &&
        !s.helpFollowUps, 'Follow-ups require help outcomes, scheduler, E1 and negotiations, with separate host opt-in');
    return { type: 'HelpFollowUpsEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, model: 'NeutralMissedHelpFollowUpV1', maxRetriesPerMissedRequest: 1, maxAgeMinutes: 2880,
            assignIntentFromAbsence: false } };
}
/** Candidate is read from an actual missed outcome, not inferred from old status alone.
 * This is a limited follow-up, never an automatic acceptance or instant resolution.
 */
export function planHelpFollowUp(s, agent, at, taskId) {
    if (!s.helpFollowUps || !s.socialHelpConsequences || !s.helpNegotiations || !s.socialHelpFulfillment ||
        s.people[agent.personId]?.kind !== 'NPC' || !minute(at) || at < s.simMinute || !minute(taskId) || taskId < 1 ||
        agent.decisions < 2 || agent.transit || agent.duty || ['WORK', 'SLEEP', 'TRAVEL'].includes(agent.activity) ||
        asleep(s, agent.personId, at) || hasActive(s, agent.personId, at))
        return null;
    const outcomes = Object.values(s.socialHelpConsequences.outcomes)
        .filter(o => o.kind === 'MISSED' && o.senderId === agent.personId &&
        s.people[o.helperId]?.kind === 'NPC' &&
        Number(o.sourceEventId.slice(s.worldId.length + 1)) > Number(s.helpFollowUps.enabledByEventId.slice(s.worldId.length + 1)) &&
        at >= o.recordedAt + 30 && at <= o.recordedAt + 2880 &&
        !s.helpFollowUps.attempts[o.requestId] &&
        !Object.values(s.helpFollowUps.attempts).some(x => x.requestId === o.requestId))
        .sort((a, b) => a.recordedAt - b.recordedAt || a.requestId.localeCompare(b.requestId, 'en'));
    for (const o of outcomes) {
        const original = s.social.helpRequests[o.requestId], other = s.scheduler.agents[o.helperId];
        if (!original || original.status !== 'UNFULFILLED' || !other || !s.locations[original.locationId])
            continue;
        const requestId = `${original.id}-f1`;
        if (requestId.length > 80 || s.social.helpRequests[requestId])
            continue;
        const duration = original.endsAt - original.startsAt;
        if (duration <= 0 || duration > 240)
            continue;
        for (const delta of [180, 300, 420, 600, 780, 960, 1200, 1440, 1680]) {
            const startsAt = at + delta, endsAt = startsAt + duration, expiresAt = at + 90;
            if (![startsAt, endsAt, expiresAt].every(minute) || expiresAt > startsAt ||
                asleep(s, agent.personId, startsAt) || asleep(s, o.helperId, startsAt) ||
                hasCalendarConflict(s, agent.personId, startsAt, endsAt) ||
                hasCalendarConflict(s, o.helperId, startsAt, endsAt))
                continue;
            try {
                if (travelMinutes(s, agent.locationId, original.locationId) + 24 >= delta ||
                    travelMinutes(s, other.locationId, original.locationId) + 24 >= delta)
                    continue;
            }
            catch {
                continue;
            }
            return { contractVersion: 1, model: 'NeutralMissedHelpFollowUpV1', taskId, at,
                originalRequestId: original.id, sourceMissedEventId: o.sourceEventId, reason: o.reason,
                request: { id: requestId, senderId: original.senderId, recipientId: original.recipientId,
                    locationId: original.locationId, startsAt, endsAt, expiresAt, status: 'PENDING' } };
        }
    }
    return null;
}
export function helpFollowUpChange(s, p) {
    return { type: 'HelpFollowUpRequestedV1', actorId: p.request.senderId,
        affectedIds: [p.request.senderId, p.request.recipientId], visibility: 'PRIVATE',
        payload: { ...clone(p), sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } };
}
export function validateFollowUpEvent(s, e) {
    guard(e.authorizationRef === null, 'No avatar delegation for follow-ups');
    if (e.type === 'HelpFollowUpsEnabledV1') {
        const expected = prepareFollowUpsEnable(s);
        guard(e.actorId === null && e.causationId === 'help-follow-ups-enable-v1' && e.visibility === 'INTERNAL' &&
            same(e.affectedIds, expected.affectedIds) && same(e.payload, expected.payload), 'Host-only enable is required');
        return;
    }
    const p = s.scheduler.pendingHelpFollowUp;
    guard(!!s.helpFollowUps && !!p && s.scheduler.lastHelpFollowUpStepEventId === `${s.worldId}:${s.version}` &&
        e.causationId === `scheduler-task-${p.taskId}` && e.simMinute === p.at &&
        e.actorId === p.request.senderId && e.visibility === 'PRIVATE' &&
        same(e.affectedIds, [p.request.senderId, p.request.recipientId]) &&
        same(e.payload, { ...p, sourceSchedulerStepEventId: `${s.worldId}:${s.version}` }) &&
        !s.social.helpRequests[p.request.id] && !s.helpFollowUps.attempts[p.originalRequestId] &&
        s.socialHelpConsequences?.outcomes[p.originalRequestId]?.sourceEventId === p.sourceMissedEventId, 'Follow-up must directly follow its justified NPC scheduler step');
}
export function applyFollowUpEvent(s, e) {
    if (e.type === 'HelpFollowUpsEnabledV1') {
        s.helpFollowUps = { contractVersion: 1, enabledByEventId: e.eventId, attempts: {} };
        return;
    }
    const p = e.payload;
    s.social.helpRequests[p.request.id] = clone(p.request);
    s.helpFollowUps.attempts[p.originalRequestId] = { contractVersion: 1, originalRequestId: p.originalRequestId,
        sourceMissedEventId: p.sourceMissedEventId, requestId: p.request.id,
        requestedAt: p.at, reason: p.reason, requestedEventId: e.eventId };
    delete s.scheduler.pendingHelpFollowUp;
    delete s.scheduler.lastHelpFollowUpStepEventId;
}
export function validateFollowUpState(s) {
    const f = s.helpFollowUps;
    if (!f)
        return;
    guard(f.contractVersion === 1 && f.enabledByEventId.startsWith(`${s.worldId}:`) &&
        !!s.socialHelpConsequences && !!s.helpNegotiations && !!s.socialHelpFulfillment, 'Invalid follow-up configuration');
    for (const [id, x] of Object.entries(f.attempts)) {
        const o = s.socialHelpConsequences.outcomes[id], original = s.social.helpRequests[id], next = s.social.helpRequests[x.requestId];
        guard(x.contractVersion === 1 && x.originalRequestId === id && !!o && o.kind === 'MISSED' &&
            x.sourceMissedEventId === o.sourceEventId && original?.status === 'UNFULFILLED' &&
            !!next && next.senderId === original.senderId && next.recipientId === original.recipientId &&
            next.locationId === original.locationId && x.requestedEventId.startsWith(`${s.worldId}:`) &&
            minute(x.requestedAt) && x.requestedAt <= s.simMinute, 'Follow-up must reference a real missed request and a distinct new attempt');
    }
}
