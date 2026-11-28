import { rankSocialVenue, venueOpen } from './activity-policy.js';
import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { activityProfileFor } from './personality.js';
const allowed = new Set(['SOCIAL', 'CONVERSATION', 'MUSIC', 'DANCE', 'QUIET', 'ERRANDS']);
function fail(message) { throw new WorldError('INVALID_VENUE', message); }
function validDefinitions(state, definitions) {
    if (!Array.isArray(definitions) || !definitions.length || definitions.length > Object.keys(state.locations).length)
        fail('Expected a nonempty, bounded venue list');
    const ids = new Set();
    for (const venue of definitions) {
        if (!venue || canonical(Object.keys(venue).sort()) !== canonical(['locationId', 'capabilities', 'opensAt', 'closesAt'].sort()))
            fail('Unexpected venue fields');
        if (typeof venue.locationId !== 'string' || !Object.hasOwn(state.locations, venue.locationId) || ids.has(venue.locationId))
            fail('Duplicate or unknown venue');
        ids.add(venue.locationId);
        if (!Array.isArray(venue.capabilities) || !venue.capabilities.length ||
            venue.capabilities.some(x => !allowed.has(x)) || new Set(venue.capabilities).size !== venue.capabilities.length ||
            canonical(venue.capabilities) !== canonical([...venue.capabilities].sort()))
            fail('Capabilities must be known, unique and sorted');
        if (venue.capabilities.includes('CONVERSATION') && !venue.capabilities.includes('SOCIAL'))
            fail('Conversation requires social venue');
        if (venue.capabilities.includes('DANCE') && !venue.capabilities.includes('MUSIC'))
            fail('Dance requires music');
        if (![venue.opensAt, venue.closesAt].every(x => Number.isSafeInteger(x) && x >= 0 && x < 1440) || venue.opensAt === venue.closesAt)
            fail('Opening window must be bounded and nonempty');
    }
    if (!definitions.some(x => x.capabilities.includes('SOCIAL') && x.capabilities.includes('CONVERSATION')))
        fail('A venue registry needs at least one conversation venue');
}
export function prepareVenueCapabilitiesEnable(state, definitions) {
    if (state.venueRegistry)
        fail('Venue contract already active');
    validDefinitions(state, definitions);
    return { type: 'VenueCapabilitiesEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, definitions } };
}
export function validateVenueCapabilitiesEvent(state, event) {
    if (event.type !== 'VenueCapabilitiesEnabledV1' || event.actorId !== null || event.visibility !== 'INTERNAL' ||
        event.authorizationRef !== null || event.affectedIds.length !== 0)
        fail('Venue contract must be a host-only internal event');
    const p = event.payload;
    if (p.contractVersion !== 1 || !Array.isArray(p.definitions))
        fail('Invalid contract payload');
    const prepared = prepareVenueCapabilitiesEnable(state, p.definitions);
    if (canonical(prepared.payload) !== canonical(p))
        fail('Malformed venue contract');
}
export function enabledVenueRegistry(state, event) {
    validateVenueCapabilitiesEvent(state, event);
    return { contractVersion: 1, enabledByEventId: event.eventId,
        venues: Object.fromEntries(event.payload.definitions.map(v => [v.locationId, clone(v)])) };
}
export function validateVenueRegistry(state) {
    const registry = state.venueRegistry;
    if (!registry)
        return;
    if (registry.contractVersion !== 1 || typeof registry.enabledByEventId !== 'string' ||
        registry.enabledByEventId !== `${state.worldId}:${Number(registry.enabledByEventId.slice(state.worldId.length + 1))}`)
        fail('Bad venue provenance');
    const number = Number(registry.enabledByEventId.slice(state.worldId.length + 1));
    if (!Number.isSafeInteger(number) || number < 2 || number > state.version)
        fail('Venue enablement event outside history');
    const definitions = Object.values(registry.venues ?? {});
    validDefinitions(state, definitions);
    if (definitions.some(v => registry.venues[v.locationId] !== v))
        fail('Invalid venue map');
}
export { venueOpen } from './activity-policy.js';
export function venueSupportsSocial(state, locationId, at) {
    if (!state.venueRegistry)
        return state.portablePersonalities ? false : (locationId === 'cafe' || locationId === 'park');
    const v = state.venueRegistry.venues[locationId];
    return !!v && v.capabilities.includes('SOCIAL') && v.capabilities.includes('CONVERSATION') && venueOpen(v, at);
}
/** True for a registered social venue regardless of whether it is open right now. */
export function socialVenueDefined(state, locationId) {
    if (!state.venueRegistry)
        return state.portablePersonalities ? false : ['cafe', 'park', 'hall', 'library', 'bookstore'].includes(locationId);
    return !!state.venueRegistry.venues[locationId]?.capabilities.includes('SOCIAL');
}
/** A reachable, currently open venue. No attendance is predicted or invented. */
export function selectSocialVenue(state, personId, fromId, at, rng, steps, memoryPreferredId) {
    if (!state.venueRegistry)
        return state.portablePersonalities ? null : memoryPreferredId ?? ((rng & 1) ? 'cafe' : 'park');
    const agent = state.scheduler.agents[personId];
    const profile = activityProfileFor(state, personId);
    // Host-authored place tags influence the score, not fixed IDs or scene scripts.
    const interests = new Set(profile?.interests ?? []);
    const affinity = (id) => (state.portablePlaceTags?.[id] ?? []).reduce((sum, tag) => sum + (interests.has(tag) ? 12 : 0), 0);
    return rankSocialVenue(Object.values(state.venueRegistry.venues), agent?.needs, profile, at, rng, to => steps(fromId, to), memoryPreferredId, affinity);
}
