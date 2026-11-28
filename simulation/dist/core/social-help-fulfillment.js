/** P1.6 E1: deterministic, opt-in and event-backed autonomous NPC help.
 * A promise is not execution. Evidence is bound to one SchedulerStep and one accepted request.
 */
import { canonical, clone } from './canonical.js';
import { hasCalendarConflict } from './social.js';
import { travelMinutes } from './travel-routing.js';
import { isSleepingTime } from './daily-life.js';
import { addMemory, memoryFromEvent } from './memory.js';
import { WorldError } from './types.js';
export const HELP_EVENTS = new Set(['SocialHelpAutonomyEnabledV1', 'SocialHelpScheduledV1', 'SocialHelpFulfilledV1', 'SocialHelpExperienceEnabledV1']);
function valid(condition, message) { if (!condition)
    throw new WorldError('INVALID_AUTONOMOUS_HELP', message); }
const same = (a, b) => canonical(a) === canonical(b);
const minute = (x) => Number.isSafeInteger(x) && x >= 0;
const priorities = { HELP_PREP: 2, HELP_EXECUTE: 4, HELP_REVIEW: 4 };
const order = (a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id;
export function prepareHelpAutonomyEnable(s) {
    valid(s.scheduler.enabled && !s.socialHelpFulfillment, 'Host opt-in requires an active scheduler and no prior enablement');
    return { type: 'SocialHelpAutonomyEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'ACCEPTED_NPC_HELP_ONLY' } };
}
/** E2 is independent of host-attested action memory. It never backfills earlier fulfillments. */
export function prepareHelpExperienceEnable(s) {
    valid(!!s.socialHelpFulfillment && !!s.intelligence && !s.socialHelpFulfillment.experienceMemoryEnabledByEventId, 'Autonomous help experiences require E1, intelligence, and an unused opt-in');
    return { type: 'SocialHelpExperienceEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'AUTONOMOUS_HELP_DIRECT_PARTICIPANTS' } };
}
export function requestForHelp(s, requestId) {
    const r = s.social.helpRequests[requestId];
    if (!s.socialHelpFulfillment || r?.status !== 'ACCEPTED' || !r.scheduledEventId || r.fulfilledEventId ||
        s.people[r.senderId]?.kind !== 'NPC' || s.people[r.recipientId]?.kind !== 'NPC')
        return null;
    const o = s.obligations[`help:${r.id}`];
    return o?.kind === 'SOCIAL' && o.origin === 'COMMITMENT' && o.ownerId === r.recipientId &&
        o.locationId === r.locationId && o.startsAt === r.startsAt && o.endsAt === r.endsAt &&
        o.status === 'CONFIRMED' ? r : null;
}
/** Injected by the host immediately after the accepted commitment within the same _commit. */
export function prepareHelpSchedule(s, requestId) {
    valid(!!s.socialHelpFulfillment && s.scheduler.enabled, 'Autonomous help is disabled');
    const r = s.social.helpRequests[requestId], o = s.obligations[`help:${requestId}`];
    valid(r?.status === 'ACCEPTED' && !r.scheduledEventId && !r.fulfilledEventId &&
        s.people[r.senderId]?.kind === 'NPC' && s.people[r.recipientId]?.kind === 'NPC' &&
        o?.kind === 'SOCIAL' && o.ownerId === r.recipientId && o.origin === 'COMMITMENT' &&
        o.locationId === r.locationId && o.startsAt === r.startsAt && o.endsAt === r.endsAt &&
        r.startsAt > s.simMinute, 'Accepted NPC help must have a matching future commitment');
    const q = clone(s.queue);
    let nextTaskId = s.scheduler.nextTaskId;
    for (const personId of [r.senderId, r.recipientId]) {
        const a = s.scheduler.agents[personId];
        valid(!!a, 'Missing scheduler participant');
        const travel = travelMinutes(s, a.locationId, r.locationId);
        const prepAt = Math.max(s.simMinute, r.startsAt - Math.max(48, travel + 12));
        valid(minute(prepAt) && prepAt < r.endsAt, 'Invalid preparation interval');
        q.push({ id: nextTaskId++, at: prepAt, priority: priorities.HELP_PREP, kind: 'HELP_PREP', personId, requestId });
    }
    q.push({ id: nextTaskId++, at: r.startsAt, priority: priorities.HELP_EXECUTE, kind: 'HELP_EXECUTE', personId: r.recipientId, requestId });
    if (s.socialHelpConsequences)
        q.push({ id: nextTaskId++, at: r.endsAt, priority: priorities.HELP_REVIEW, kind: 'HELP_REVIEW', personId: r.recipientId, requestId });
    q.sort(order);
    return { type: 'SocialHelpScheduledV1', actorId: null, affectedIds: [r.senderId, r.recipientId], visibility: 'INTERNAL',
        payload: { contractVersion: 1, requestId, queue: q, nextTaskId } };
}
/** A scheduled commitment holds the NPC's voluntary agenda close to the appointment. */
export function imminentHelp(s, personId, at) {
    if (!s.socialHelpFulfillment || s.people[personId]?.kind !== 'NPC')
        return null;
    return Object.values(s.social.helpRequests).filter(r => (r.senderId === personId || r.recipientId === personId) && requestForHelp(s, r.id) &&
        at >= r.startsAt - 48 && at < r.endsAt).sort((a, b) => a.startsAt - b.startsAt || a.id.localeCompare(b.id, 'en'))[0] ?? null;
}
function canAct(s, r, at) {
    if (!minute(at) || at < r.startsAt || at >= r.endsAt || !requestForHelp(s, r.id))
        return false;
    for (const id of [r.senderId, r.recipientId]) {
        const a = s.scheduler.agents[id];
        if (!a || a.locationId !== r.locationId || a.transit || a.duty ||
            ['WORK', 'SLEEP', 'TRAVEL'].includes(a.activity) ||
            s.socialHelpFulfillment?.lastPerformedAtByNpc[id] === at ||
            s.goalsJobs?.byNpc[id]?.active?.job?.status === 'RUNNING' ||
            s.goalsJobs?.byNpc[id]?.active?.job?.status === 'TRAVELLING' ||
            hasCalendarConflict(s, id, at, at + 1, `help:${r.id}`))
            return false;
        const identified = s.intelligence?.config?.identities?.some(x => x.personId === id);
        if (identified && isSleepingTime(s, id, at))
            return false;
    }
    return true;
}
/** Computed before consuming the exact scheduler task, not from an actor-supplied claim. */
export function expectedHelpEvidence(s, t) {
    if (t.kind !== 'HELP_EXECUTE' || !t.requestId || t.personId !== s.social.helpRequests[t.requestId]?.recipientId)
        return null;
    const r = requestForHelp(s, t.requestId);
    if (!r || !canAct(s, r, t.at))
        return null;
    return { contractVersion: 1, requestId: r.id, scheduleEventId: r.scheduledEventId,
        performerId: r.recipientId, recipientId: r.senderId, locationId: r.locationId,
        startsAt: r.startsAt, endsAt: r.endsAt, at: t.at, obligationId: `help:${r.id}` };
}
export function fulfillmentChange(s, proof) {
    return { type: 'SocialHelpFulfilledV1', actorId: proof.performerId,
        affectedIds: [proof.performerId, proof.recipientId], visibility: 'PRIVATE',
        payload: { ...proof, sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } };
}
export function validateHelpEvent(s, e) {
    valid(e.authorizationRef === null, 'Help actions cannot use delegated mandates');
    if (e.type === 'SocialHelpAutonomyEnabledV1' || e.type === 'SocialHelpScheduledV1' || e.type === 'SocialHelpExperienceEnabledV1') {
        const planned = e.type === 'SocialHelpAutonomyEnabledV1' ? prepareHelpAutonomyEnable(s) :
            e.type === 'SocialHelpExperienceEnabledV1' ? prepareHelpExperienceEnable(s) :
                prepareHelpSchedule(s, e.payload.requestId);
        valid(e.type === planned.type && e.actorId === planned.actorId && e.visibility === planned.visibility &&
            same(e.affectedIds, planned.affectedIds) && same(e.payload, planned.payload), 'Event differs from deterministic opt-in or schedule');
        return;
    }
    const pending = s.scheduler.pendingHelpEvidence;
    valid(!!pending && e.causationId.startsWith('scheduler-task-') &&
        e.actorId === pending.performerId && e.visibility === 'PRIVATE' &&
        same(e.affectedIds, [pending.performerId, pending.recipientId]) &&
        same(e.payload, { ...pending, sourceSchedulerStepEventId: `${s.worldId}:${s.version}` }) &&
        e.causationId === `scheduler-task-${s.scheduler.lastHelpTaskId}` &&
        s.scheduler.lastHelpStepEventId === `${s.worldId}:${s.version}` &&
        s.simMinute === pending.at, 'Help fulfillment must immediately follow its own scheduler step');
    const r = requestForHelp(s, pending.requestId);
    valid(!!r && canAct(s, r, pending.at), 'Participants, commitment and location are no longer verifiable');
}
export function applyHelpEvent(s, e) {
    if (e.type === 'SocialHelpAutonomyEnabledV1') {
        s.socialHelpFulfillment = { contractVersion: 1, enabledByEventId: e.eventId, lastPerformedAtByNpc: {} };
    }
    else if (e.type === 'SocialHelpExperienceEnabledV1') {
        s.socialHelpFulfillment.experienceMemoryEnabledByEventId = e.eventId;
    }
    else if (e.type === 'SocialHelpScheduledV1') {
        const p = e.payload;
        s.social.helpRequests[p.requestId].scheduledEventId = e.eventId;
        s.queue = clone(p.queue);
        s.scheduler.nextTaskId = p.nextTaskId;
    }
    else {
        const p = e.payload;
        const req = s.social.helpRequests[p.requestId];
        req.status = 'FULFILLED';
        req.fulfilledEventId = e.eventId;
        if (s.socialHelpFulfillment?.experienceMemoryEnabledByEventId && s.intelligence) {
            // Both participants experienced this exact scheduler-attested action. No witness,
            // trust adjustment, mood, learned outcome or reward is inferred.
            for (const [ownerId, counterpartId, role, summary] of [
                [p.performerId, p.recipientId, 'PERFORMER', `Ich habe ${s.people[p.recipientId].name} geholfen.`],
                [p.recipientId, p.performerId, 'RECIPIENT', `${s.people[p.performerId].name} hat mir geholfen.`]
            ]) {
                const memory = memoryFromEvent(s, e, ownerId, summary, [ownerId, counterpartId], 'experienced', 70, 0, 'episodic', `social-action:HELP_GIVEN:${role}`);
                memory.socialAction = { schemaVersion: 1, kind: 'HELP_GIVEN', role, counterpartId };
                addMemory(s, memory);
            }
        }
        s.socialHelpFulfillment.lastPerformedAtByNpc[p.performerId] = s.simMinute;
        s.socialHelpFulfillment.lastPerformedAtByNpc[p.recipientId] = s.simMinute;
        delete s.scheduler.pendingHelpEvidence;
        delete s.scheduler.lastHelpStepEventId;
        delete s.scheduler.lastHelpTaskId;
    }
}
export function validateHelpState(s) {
    const flag = s.socialHelpFulfillment;
    if (!flag)
        return;
    valid(flag.contractVersion === 1 && flag.enabledByEventId.startsWith(`${s.worldId}:`) &&
        s.scheduler.enabled && flag.lastPerformedAtByNpc !== null &&
        (flag.experienceMemoryEnabledByEventId === undefined ||
            (flag.experienceMemoryEnabledByEventId.startsWith(`${s.worldId}:`) && !!s.intelligence)) &&
        (flag.reportingEnabledByEventId === undefined ||
            (flag.reportingEnabledByEventId.startsWith(`${s.worldId}:`) && !!flag.experienceMemoryEnabledByEventId)) &&
        (flag.relayEnabledByEventId === undefined ||
            (flag.relayEnabledByEventId.startsWith(`${s.worldId}:`) && !!flag.reportingEnabledByEventId)), 'Invalid E2 help opt-in state');
    const requests = Object.values(s.social.helpRequests);
    const performedByEvent = new Map(requests.filter(r => r.fulfilledEventId).map(r => [r.fulfilledEventId, r]));
    for (const m of Object.values(s.intelligence?.memories ?? {}))
        if (m.socialAction) {
            const r = performedByEvent.get(m.sourceEventId);
            if (!r)
                continue; // Historical host-confirmed source belongs to the A2 validator.
            const performer = r.recipientId, recipient = r.senderId;
            const role = m.ownerId === performer ? 'PERFORMER' : m.ownerId === recipient ? 'RECIPIENT' : null;
            valid(!!flag.experienceMemoryEnabledByEventId && !!role &&
                m.socialAction.kind === 'HELP_GIVEN' && m.socialAction.schemaVersion === 1 &&
                m.socialAction.role === role && m.socialAction.counterpartId === (role === 'PERFORMER' ? recipient : performer) &&
                m.kind === 'episodic' && m.source === 'experienced' && m.emotionalImpact === 0 && m.confidence === 100 &&
                m.topic === `social-action:HELP_GIVEN:${role}` && m.timestamp >= 0 &&
                m.id === `memory:${r.fulfilledEventId}:${m.ownerId}:episodic` &&
                same(m.entities, [m.ownerId, m.socialAction.counterpartId]), 'Invalid E2 autonomous participant evidence');
        }
    for (const r of requests) {
        if (r.scheduledEventId)
            valid(r.scheduledEventId.startsWith(`${s.worldId}:`) &&
                s.people[r.senderId]?.kind === 'NPC' && s.people[r.recipientId]?.kind === 'NPC', 'Invalid scheduled NPC request');
        if (r.fulfilledEventId)
            valid(r.status === 'FULFILLED' && !!r.scheduledEventId &&
                r.fulfilledEventId.startsWith(`${s.worldId}:`), 'Unverified help fulfillment state');
    }
}
