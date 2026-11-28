/** One dispatcher around existing domain policies; storage, replay and queue
 * driving remain in the same WorldStore for every supported domain. */
import * as legacyReducer from './reducer.js';
import * as legacyScheduler from './scheduler.js';
import * as legacyCommands from './commands.js';
import { validateSeed as legacySeed } from './seed.js';
import { validateScheduler as legacyState } from './validation.js';
import { timeEffects as legacyTimeEffects } from './time-effects.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { nextSocialConsequence } from './domain-commitments.js';
import { isDomainState, validateDomainSeed, initialDomainState, applyDomainEvent, validateDomainState, TRUSTED_REPLAY_VALIDATION, prepareDomainScheduler, nextDomainSchedulerChanges, prepareDomainAction, authorizeDomain } from './domain-v2.js';
export { isDomainState };
export function validateSeed(s) {
    if (s?.schemaVersion === 3)
        validateDomainSeed(s);
    else
        legacySeed(s);
}
export function initialState(s) {
    return s.schemaVersion === 3 ? initialDomainState(s) : legacyReducer.initialState(s);
}
export function applyEvent(s, e, genesis) {
    if (isDomainState(s) || e.schemaVersion === 2) {
        if (s && !isDomainState(s))
            throw new WorldError('UNSUPPORTED_EVENT', 'Cannot change a legacy domain by event version');
        return applyDomainEvent(s, e, undefined, genesis);
    }
    return legacyReducer.applyEvent(s, e);
}
export function replay(events, base = null, verifiedGenesis) {
    // Enforce global uniqueness for a complete replay. With a snapshot base,
    // only the supplied suffix can be checked: strict host reconstruction also
    // checks the whole historical prefix before trusting a snapshot.
    const actionIds = new Set();
    const genesis = base ? verifiedGenesis : (events[0]?.type === 'WorldInitialized' ? events[0].payload.seed : undefined);
    let state = base;
    // External replay/snapshot bases are untrusted until fully validated.
    if (isDomainState(base))
        validateDomainState(base);
    let trustedEvents = 0;
    for (const e of events) {
        if ((e.type === 'ActionStartedV2' || e.type === 'ActionCompletedV2') && e.actorId !== null) {
            const executionId = e.payload?.execution?.id;
            if (typeof executionId !== 'string' || actionIds.has(executionId))
                throw new WorldError('CORRUPT_ACTION_HISTORY', 'Duplicate action execution ID in replay');
            actionIds.add(executionId);
        }
        // Only our controlled, sequential replay uses the incremental validator.
        // Direct applyEvent/SQLite commit/import continue to validate the entire state.
        if (isDomainState(state) && e.schemaVersion === 2) {
            state = applyDomainEvent(state, e, TRUSTED_REPLAY_VALIDATION, genesis);
            trustedEvents++;
            // Bound the proof window so no persistent configuration mutation can be
            // hidden behind long streams, while keeping hot paths inexpensive.
            if (trustedEvents % 256 === 0)
                validateDomainState(state);
        }
        else {
            state = applyEvent(state, e, genesis);
            if (isDomainState(state))
                validateDomainState(state);
        }
    }
    if (isDomainState(state))
        validateDomainState(state);
    if (!state)
        throw new WorldError('REPLAY_ERROR', 'Missing world initialization');
    if (isDomainState(state) && state.memory?.pending.length)
        throw new WorldError('UNPAIRED_MEMORY', 'Incomplete source/perception/memory sequence');
    if (isDomainState(state) && nextSocialConsequence(state))
        throw new WorldError('UNPAIRED_COMMITMENT', 'Incomplete verified fulfillment sequence');
    // Trusted replay may structurally share untouched subtrees with a caller's
    // snapshot base. Never expose those aliases to consumers of the public API.
    return isDomainState(base) ? clone(state) : state;
}
export function validateScheduler(s) { if (isDomainState(s))
    validateDomainState(s);
else
    legacyState(s); }
export function prepareScheduler(s, seed = 173, needsVersion = 2) {
    if (isDomainState(s)) {
        if (needsVersion !== 2)
            throw new WorldError('BAD_NEEDS_VERSION', 'Domain V2 requires initial needs V2');
        return prepareDomainScheduler(s, seed);
    }
    return legacyScheduler.prepareScheduler(s, seed, needsVersion);
}
export function nextSchedulerChanges(s) { return isDomainState(s) ? nextDomainSchedulerChanges(s) : legacyScheduler.nextSchedulerChanges(s); }
export function prepare(s, a) {
    if (isDomainState(s))
        return { changes: [prepareDomainAction(s, a)], protectedChanges: [] };
    return legacyCommands.prepare(s, a);
}
export function authorize(s, a, p, origin, mandateId) {
    return isDomainState(s) ? authorizeDomain(s, a, origin, mandateId) : legacyCommands.authorize(s, a, p, origin, mandateId);
}
export function timeEffects(s, to) { return isDomainState(s) ? [] : legacyTimeEffects(s, to); }
