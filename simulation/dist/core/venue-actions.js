import { musicActivity, applyMusicEffects } from './activity-policy.js';
import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { venueOpen } from './venue-capabilities.js';
import { activityProfileFor } from './personality.js';
function valid(ok, message) { if (!ok)
    throw new WorldError('INVALID_VENUE_ACTION', message); }
export function initializeVenueActions() {
    return { contractVersion: 1, active: {}, completedCount: 0, interruptedCount: 0, recent: [] };
}
/** Intents are not work schedules; the result only occurs after 30 uninterrupted minutes. */
export function proposeVenueAction(state, agent, at, startTaskId, finishTaskId) {
    if (!state.venueActions || !state.venueRegistry || state.people[agent.personId]?.kind !== 'NPC' ||
        agent.activity !== 'LEISURE' || agent.transit || agent.duty || state.venueActions.active[agent.personId])
        return null;
    const venue = state.venueRegistry.venues[agent.locationId];
    if (!venue || !venue.capabilities.includes('MUSIC') || !venueOpen(venue, at))
        return null;
    const profile = activityProfileFor(state, agent.personId);
    const session = { id: `venue-action:${agent.personId}:${startTaskId}`, personId: agent.personId,
        locationId: agent.locationId, kind: musicActivity(venue, agent.needs, profile),
        startedAt: at, endsAt: at + 30, startTaskId, finishTaskId };
    if (!Number.isSafeInteger(session.endsAt))
        return null;
    return { phase: 'START', session };
}
export function resolveVenueAction(state, agent, at, finishTaskId) {
    const session = state.venueActions?.active[agent.personId];
    valid(session && session.finishTaskId === finishTaskId && session.endsAt === at, 'Missing venue session finish');
    const venue = state.venueRegistry?.venues[session.locationId];
    let reason = 'ATTENDED';
    if (agent.duty)
        reason = 'DUTY';
    else if (agent.transit || agent.locationId !== session.locationId || agent.activity !== 'LEISURE')
        reason = 'LEFT';
    else if (!venue || !venueOpen(venue, at - 1))
        reason = 'CLOSED';
    return { phase: 'RESOLVE', session: clone(session), result: reason === 'ATTENDED' ? 'COMPLETED' : 'INTERRUPTED', reason };
}
export function venueActionChange(state, proof) {
    return { type: proof.phase === 'START' ? 'VenueActionStartedV1' : 'VenueActionResolvedV1',
        actorId: proof.session.personId, affectedIds: [proof.session.personId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, sourceSchedulerStepEventId: `${state.worldId}:${state.version + 1}`, proof } };
}
/** A completed action changes basic needs; it does not award personal-goal progress. */
export function applyVenueAction(state, event) {
    const proof = state.scheduler.pendingVenueAction;
    valid(state.venueActions && proof && state.scheduler.lastVenueActionStepEventId &&
        event.type === (proof.phase === 'START' ? 'VenueActionStartedV1' : 'VenueActionResolvedV1'), 'Missing scheduler action proof');
    const payload = { contractVersion: 1, sourceSchedulerStepEventId: state.scheduler.lastVenueActionStepEventId, proof };
    valid(canonical(event.payload) === canonical(payload), 'Event must match exact scheduler proof');
    const session = proof.session;
    if (proof.phase === 'START') {
        valid(!state.venueActions.active[session.personId] &&
            state.scheduler.agents[session.personId]?.activity === 'LEISURE', 'Session already running or agent unavailable');
        state.venueActions.active[session.personId] = clone(session);
    }
    else {
        valid(state.venueActions.active[session.personId]?.id === session.id, 'Missing active session');
        delete state.venueActions.active[session.personId];
        if (proof.result === 'COMPLETED') {
            const needs = state.scheduler.agents[session.personId].needs;
            applyMusicEffects(needs, session.kind);
            state.venueActions.completedCount++;
        }
        else
            state.venueActions.interruptedCount++;
        state.venueActions.recent.push({ id: session.id, personId: session.personId, kind: session.kind,
            locationId: session.locationId, at: event.simMinute, result: proof.result, reason: proof.reason, sourceEventId: event.eventId });
        if (state.venueActions.recent.length > 24)
            state.venueActions.recent.shift();
    }
    delete state.scheduler.pendingVenueAction;
    delete state.scheduler.lastVenueActionStepEventId;
}
export function validateVenueActionEvent(state, event) {
    valid(state.venueActions && state.venueRegistry && event.authorizationRef === null && event.visibility === 'PRIVATE' &&
        event.actorId !== null && canonical(event.affectedIds) === canonical([event.actorId]), 'Not an internal NPC venue action');
    const proof = state.scheduler.pendingVenueAction;
    valid(proof && proof.session.personId === event.actorId && state.scheduler.lastVenueActionStepEventId, 'Unsolicited or incorrectly addressed venue event');
    const expected = { contractVersion: 1, sourceSchedulerStepEventId: state.scheduler.lastVenueActionStepEventId, proof };
    valid(canonical(event.payload) === canonical(expected), 'Venue event differs from scheduled proof');
    const s = proof.session;
    valid(s.id === `venue-action:${s.personId}:${s.startTaskId}` && s.endsAt === s.startedAt + 30 &&
        Number.isSafeInteger(s.endsAt) && ['DANCE', 'LISTEN_TO_MUSIC'].includes(s.kind), 'Bad session identity/duration');
    if (proof.phase === 'START') {
        const venue = state.venueRegistry.venues[s.locationId];
        valid(event.type === 'VenueActionStartedV1' && venue?.capabilities.includes('MUSIC') && venueOpen(venue, s.startedAt) &&
            (s.kind !== 'DANCE' || venue.capabilities.includes('DANCE')) && state.simMinute === s.startedAt &&
            !state.venueActions.active[s.personId] && state.scheduler.agents[s.personId]?.locationId === s.locationId &&
            !state.scheduler.agents[s.personId]?.transit &&
            state.queue.some(t => t.id === s.finishTaskId && t.kind === 'VENUE_ACTION_FINISH' && t.personId === s.personId && t.at === s.endsAt), 'Unverified venue action start');
    }
    else {
        valid(event.type === 'VenueActionResolvedV1' && state.simMinute === s.endsAt &&
            state.venueActions.active[s.personId]?.id === s.id &&
            proof.result === ('ATTENDED' === proof.reason ? 'COMPLETED' : 'INTERRUPTED') &&
            canonical(resolveVenueAction(state, state.scheduler.agents[s.personId], state.simMinute, s.finishTaskId)) === canonical(proof), 'Unverified venue action resolution');
    }
}
export function validateVenueActionsState(state) {
    const a = state.venueActions;
    if (!a) {
        valid(!state.venueRegistry, 'Missing actions for venue contract');
        return;
    }
    valid(a.contractVersion === 1 && state.venueRegistry && Number.isSafeInteger(a.completedCount) && a.completedCount >= 0 &&
        Number.isSafeInteger(a.interruptedCount) && a.interruptedCount >= 0 && Array.isArray(a.recent) && a.recent.length <= 24, 'Invalid venue action ledger');
    for (const [personId, s] of Object.entries(a.active)) {
        valid(state.people[personId]?.kind === 'NPC' && s.personId === personId && state.venueRegistry.venues[s.locationId] &&
            s.endsAt === s.startedAt + 30 && s.id === `venue-action:${personId}:${s.startTaskId}` &&
            (state.queue.some(t => t.id === s.finishTaskId && t.kind === 'VENUE_ACTION_FINISH' && t.personId === personId && t.at === s.endsAt) ||
                state.scheduler.pendingVenueAction?.phase === 'RESOLVE' && state.scheduler.pendingVenueAction.session.id === s.id), 'Active venue action missing its timer');
    }
    valid(Object.keys(a.active).length <= 8, 'More active actions than NPCs');
}
