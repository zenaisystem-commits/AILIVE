/** P1.6-A2-02b: host-attested social action, NOT an interpretation or memory. */
import { canonical } from './canonical.js';
import { addMemory, memoryFromEvent } from './memory.js';
import { isSleepingTime } from './daily-life.js';
import { WorldError } from './types.js';
export const SOCIAL_ACTION_EVENTS = new Set(['SocialActionEvidenceEnabledV1', 'SocialActionExperienceEnabledV1', 'SocialActConfirmedV1']);
function requireAction(condition, message) {
    if (!condition)
        throw new WorldError('INVALID_SOCIAL_ACTION', message);
}
const same = (a, b) => canonical(a) === canonical(b);
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** Opt-in is a committed event. Older worlds never acquire this field by default. */
export function prepareSocialActionEnable(state) {
    requireAction(state.scheduler.enabled && state.intelligence && !state.socialActionEvidence, 'A new, intelligence-enabled scheduler world is required for this host opt-in');
    return { type: 'SocialActionEvidenceEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true } };
}
/** A separate committed opt-in prevents altering historical hashes for pre-02c HELP_GIVEN events.
 * No retroactive memory creation: only acts confirmed after this event are projected. */
export function prepareSocialExperienceEnable(state) {
    requireAction(state.socialActionEvidence?.contractVersion === 1 && !!state.intelligence &&
        !state.socialActionEvidence.experienceMemoryEnabledByEventId, 'Participant experiences require social action evidence and an unused host opt-in');
    return { type: 'SocialActionExperienceEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'HELP_GIVEN_PARTICIPANTS' } };
}
/** Deliberately restricted to direct trusted-host attestation in V1.
 * Future source-event references require separate cross-event verification. */
export function prepareSocialAct(state, request) {
    requireAction(record(request) && same(Object.keys(request).sort(), [
        'contractVersion', 'kind', 'performerId', 'recipientId', 'locationId', 'observation', 'underlyingEvidenceEventId'
    ].sort()), 'Missing or unrecognised social act fields');
    requireAction(request.contractVersion === 1 && request.kind === 'HELP_GIVEN' &&
        request.observation === 'HOST_CONFIRMED_IN_PERSON' && request.underlyingEvidenceEventId === null, 'Only direct host-attested HELP_GIVEN is supported in contract V1');
    requireAction(state.socialActionEvidence?.contractVersion === 1 && state.scheduler.enabled && !!state.intelligence, 'Social action evidence has not been explicitly enabled');
    const { performerId, recipientId, locationId } = request;
    requireAction(typeof performerId === 'string' && typeof recipientId === 'string' &&
        performerId !== recipientId && state.people[performerId]?.kind === 'NPC' &&
        state.people[recipientId]?.kind === 'NPC', 'Two distinct, existing NPCs are required');
    requireAction(typeof locationId === 'string' && Object.hasOwn(state.locations, locationId), 'Unknown action location');
    for (const personId of [performerId, recipientId]) {
        const agent = state.scheduler.agents[personId];
        requireAction(agent && agent.locationId === locationId && !agent.transit && !agent.duty &&
            !['WORK', 'SLEEP', 'TRAVEL'].includes(agent.activity) && !isSleepingTime(state, personId), 'Actor and recipient must be present, awake, available, and off duty');
    }
    return { type: 'SocialActConfirmedV1', actorId: performerId, affectedIds: [performerId, recipientId],
        visibility: 'PRIVATE', payload: { ...request } };
}
export function validateSocialActionEvent(state, event) {
    const planned = event.type === 'SocialActionEvidenceEnabledV1' ?
        prepareSocialActionEnable(state) : event.type === 'SocialActionExperienceEnabledV1' ?
        prepareSocialExperienceEnable(state) : prepareSocialAct(state, event.payload);
    requireAction(event.authorizationRef === null && event.type === planned.type &&
        event.actorId === planned.actorId && event.visibility === planned.visibility &&
        same(event.affectedIds, planned.affectedIds) && same(event.payload, planned.payload), 'Social action event differs from trusted host contract');
}
export function applySocialActionEvent(state, event) {
    if (event.type === 'SocialActionEvidenceEnabledV1') {
        state.socialActionEvidence = { contractVersion: 1, enabledByEventId: event.eventId };
    }
    if (event.type === 'SocialActionExperienceEnabledV1') {
        state.socialActionEvidence.experienceMemoryEnabledByEventId = event.eventId;
    }
    if (event.type === 'SocialActConfirmedV1' && state.socialActionEvidence?.experienceMemoryEnabledByEventId) {
        const act = event.payload;
        // The host attests the *action* and both participants were present. No emotion,
        // trait, responsibility for other events, third-party witness or reward is inferred.
        for (const [ownerId, counterpartId, role, summary] of [
            [act.performerId, act.recipientId, 'PERFORMER', `Ich habe ${state.people[act.recipientId].name} geholfen.`],
            [act.recipientId, act.performerId, 'RECIPIENT', `${state.people[act.performerId].name} hat mir geholfen.`]
        ]) {
            const memory = memoryFromEvent(state, event, ownerId, summary, [ownerId, counterpartId], 'experienced', 70, 0, 'episodic', `social-action:HELP_GIVEN:${role}`);
            memory.socialAction = { schemaVersion: 1, kind: 'HELP_GIVEN', role, counterpartId };
            addMemory(state, memory);
        }
    }
}
export function validateSocialActionState(state) {
    if (!state.socialActionEvidence)
        return;
    requireAction(state.socialActionEvidence.contractVersion === 1 &&
        state.socialActionEvidence.enabledByEventId.startsWith(`${state.worldId}:`) &&
        (state.socialActionEvidence.experienceMemoryEnabledByEventId === undefined ||
            state.socialActionEvidence.experienceMemoryEnabledByEventId.startsWith(`${state.worldId}:`)) &&
        (state.socialActionEvidence.reportingEnabledByEventId === undefined ||
            state.socialActionEvidence.reportingEnabledByEventId.startsWith(`${state.worldId}:`)) &&
        (state.socialActionEvidence.relayEnabledByEventId === undefined ||
            state.socialActionEvidence.relayEnabledByEventId.startsWith(`${state.worldId}:`)) &&
        state.scheduler.enabled && !!state.intelligence, 'Invalid social evidence opt-in state');
    const autonomousRoots = new Set(Object.values(state.social.helpRequests)
        .map(r => r.fulfilledEventId).filter((id) => !!id));
    for (const memory of Object.values(state.intelligence.memories))
        if (memory.socialAction) {
            // E2 projections have their own opt-in and are validated in validateHelpState.
            if (autonomousRoots.has(memory.sourceEventId))
                continue;
            const evidence = memory.socialAction;
            requireAction(!!state.socialActionEvidence.experienceMemoryEnabledByEventId &&
                evidence.schemaVersion === 1 && evidence.kind === 'HELP_GIVEN' &&
                ['PERFORMER', 'RECIPIENT'].includes(evidence.role) &&
                memory.kind === 'episodic' && memory.source === 'experienced' &&
                memory.confidence === 100 && memory.emotionalImpact === 0 &&
                memory.topic === `social-action:HELP_GIVEN:${evidence.role}` &&
                memory.id === `memory:${memory.sourceEventId}:${memory.ownerId}:episodic` &&
                memory.entities.length === 2 && memory.entities[0] === memory.ownerId &&
                memory.entities[1] === evidence.counterpartId &&
                evidence.counterpartId !== memory.ownerId &&
                state.people[evidence.counterpartId]?.kind === 'NPC', 'Invalid participant social-action memory');
        }
}
