import { venueOpen } from './venue-capabilities.js';
/** P1.3-B: deterministic, opt-in, light guest schedules.
 * A plan is an inference. It NEVER attests physical co-presence, creates a
 * social encounter, moves a scheduler agent, or modifies anyone's memories.
 */
import { clone } from './canonical.js';
import { WorldError } from './types.js';
export const PRESENCE_INTERVAL = 120;
export const PRESENCE_RULE_VERSION = 1;
const bad = (s) => { throw new WorldError('INVALID_LIGHT_PRESENCE', s); };
function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    }
    return h >>> 0;
}
const pick = (s, n) => hash(s) % n;
const within = (n, a, b) => n >= a && n < b;
/** Fixed world-relative time; no hidden wall clock, timezone invention or provider call. */
export function deterministicGuestPlan(s, guestId, at) {
    const pop = s.intelligence?.socialNetwork?.population;
    const guest = pop?.guests[guestId];
    if (!guest || guest.status !== 'LOCAL' || !Number.isSafeInteger(at) || at < 0)
        bad('Cannot plan an unknown or nonlocal guest');
    const dayIndex = Math.floor(at / 1440), time = at % 1440;
    const key = `${s.worldId}:${guestId}`, daily = `${key}:${dayIndex}`;
    const wake = 360 + 30 * pick(key + ':wake', 6); // 06:00..08:30
    const sleep = 1290 + 30 * pick(key + ':sleep', 5); // 21:30..23:30
    const workStart = 450 + 30 * pick(key + ':shift', 5);
    const workEnd = workStart + 420 + 30 * pick(key + ':duration', 4);
    const restDay = (dayIndex + pick(key + ':days', 7)) % 7 >= 5;
    const socialStart = 1020 + 30 * pick(key + ':social-time', 5);
    const socialEnd = Math.min(sleep, socialStart + 120 + 30 * pick(key + ':social-duration', 3));
    const isSocialDay = pick(daily + ':social', 4) < 2;
    const errandStart = 690 + 30 * pick(key + ':errand-time', 4);
    const isErrandDay = pick(daily + ':errand', 4) === 0;
    let activity = 'HOME', locationId = null;
    if (time < wake || time >= sleep)
        activity = 'SLEEP';
    else if (!restDay && within(time, workStart, workEnd))
        activity = 'WORK';
    else if (isSocialDay && within(time, socialStart, socialEnd))
        activity = 'SOCIAL';
    else if (isErrandDay && within(time, errandStart, errandStart + 120))
        activity = 'ERRAND';
    if (activity === 'SOCIAL' || activity === 'ERRAND') {
        const preferred = activity === 'SOCIAL' ? ['cafe', 'hall', 'park', 'library'] : ['bookstore', 'park', 'cafe'];
        const venues = s.venueRegistry ? Object.values(s.venueRegistry.venues)
            .filter(v => venueOpen(v, at) && v.capabilities.includes(activity === 'SOCIAL' ? 'SOCIAL' : 'ERRANDS'))
            .map(v => v.locationId).sort() : preferred.filter(id => Object.hasOwn(s.locations, id));
        if (venues.length)
            locationId = venues[pick(daily + ':' + activity, venues.length)];
        else
            activity = 'HOME'; // no invented venue
    }
    return { guestId, at, until: at + PRESENCE_INTERVAL, dayIndex, activity, locationId, source: 'INFERRED_PLAN' };
}
function presence(s) {
    return s.intelligence?.socialNetwork?.lightPresence ?? bad('Light presence has not been enabled');
}
export function prepareLightPresenceEnable(s) {
    const n = s.intelligence?.socialNetwork;
    if (!s.scheduler.enabled || !n?.lifecycle || !n.graph || !n.population || n.lightPresence)
        bad('P1.3-A lifecycle, social graph, and running scheduler required; only enable once');
    if (!Number.isSafeInteger(s.simMinute + PRESENCE_INTERVAL))
        bad('Unsafe starting time');
    return { type: 'LightPresenceEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { schemaVersion: 1, ruleVersion: 1, intervalMinutes: PRESENCE_INTERVAL } };
}
export function prepareLightPresenceTick(s) {
    const p = presence(s);
    if (s.simMinute !== p.nextTickAt || !Number.isSafeInteger(p.nextTickAt + PRESENCE_INTERVAL))
        bad('Light presence may tick only at its due simulated minute');
    return { type: 'LightPresenceTicked', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { schemaVersion: 1, ruleVersion: 1, at: s.simMinute } };
}
export function applyLightPresenceEvent(s, e) {
    const net = s.intelligence.socialNetwork;
    if (e.type === 'LightPresenceEnabled') {
        net.lightPresence = { schemaVersion: 1, ruleVersion: 1, enabledByEventId: e.eventId,
            intervalMinutes: PRESENCE_INTERVAL, lastTickAt: null, nextTickAt: s.simMinute + PRESENCE_INTERVAL,
            tickCount: 0, entries: {} };
    }
    else {
        const p = presence(s), at = s.simMinute;
        const guests = Object.keys(net.population.guests).sort()
            .filter(id => net.population.guests[id].status === 'LOCAL');
        p.entries = Object.fromEntries(guests.map(id => [id, deterministicGuestPlan(s, id, at)]));
        p.lastTickAt = at;
        p.nextTickAt = at + PRESENCE_INTERVAL;
        p.tickCount++;
    }
}
/** Developer-only projection: the graph's witnessed attendance remains authoritative. */
export function lightPresenceView(s) {
    const p = presence(s), net = s.intelligence.socialNetwork, graph = net.graph, pop = net.population;
    const entries = Object.keys(p.entries).sort().filter(id => pop.guests[id]?.status === 'LOCAL').map(id => {
        const plan = clone(p.entries[id]);
        const seen = graph.presence[id];
        return { ...plan, name: pop.guests[id].name, tier: net.lifecycle?.roster[id]?.tier ?? 'LIGHT',
            witnessedAt: seen?.at ?? null, witnessedLocationId: seen?.locationId ?? null };
    });
    return { schemaVersion: 1, ruleVersion: 1, simMinute: s.simMinute, nextTickAt: p.nextTickAt,
        lastTickAt: p.lastTickAt, tickCount: p.tickCount, entries,
        activeVenuePlans: entries.filter(x => x.locationId !== null).length,
        estimatedLLMCalls: 0, estimatedFullNPCAgents: 0,
        caveat: 'INFERRED_PLAN is not witnessed presence, not evidence for meetings or social events.' };
}
export function validateLightPresence(s) {
    const p = s.intelligence?.socialNetwork?.lightPresence;
    if (!p)
        return;
    if (p.schemaVersion !== 1 || p.ruleVersion !== PRESENCE_RULE_VERSION || p.intervalMinutes !== PRESENCE_INTERVAL ||
        !p.enabledByEventId.startsWith(s.worldId + ':') || !Number.isSafeInteger(p.tickCount) || p.tickCount < 0 ||
        !Number.isSafeInteger(p.nextTickAt) || p.nextTickAt < s.simMinute ||
        (p.lastTickAt === null) !== (p.tickCount === 0) ||
        p.lastTickAt !== null && (p.nextTickAt !== p.lastTickAt + PRESENCE_INTERVAL || p.lastTickAt > s.simMinute) ||
        Object.keys(p.entries).length > 96)
        bad('Invalid presence schedule/state');
    if (p.tickCount === 0 && Object.keys(p.entries).length !== 0)
        bad('Uninitialized plans');
    for (const [id, v] of Object.entries(p.entries)) {
        const known = s.intelligence.socialNetwork.population;
        if (!Object.hasOwn(known.guests, id) && !Object.hasOwn(known.archived ?? {}, id))
            bad('Unknown planned contact');
        if (!Number.isSafeInteger(v.at) || v.at !== p.lastTickAt || v.guestId !== id ||
            v.until !== v.at + PRESENCE_INTERVAL || v.dayIndex !== Math.floor(v.at / 1440) ||
            !['SLEEP', 'WORK', 'HOME', 'SOCIAL', 'ERRAND'].includes(v.activity) ||
            v.source !== 'INFERRED_PLAN' || (v.locationId !== null && !Object.hasOwn(s.locations, v.locationId)))
            bad('Corrupt planned presence entry');
    }
}
