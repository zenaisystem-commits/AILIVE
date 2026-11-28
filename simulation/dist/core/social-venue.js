import { socialVenueDefined, venueSupportsSocial } from './venue-capabilities.js';
/** Rank public venues by personally experienced contacts, not global guest
 * whereabouts. A visit is a free-time preference, never a promised reunion.
 */
export function socialVenuePreference(state, ownerId, at, fromId) {
    const s = state.intelligence;
    if (!s?.socialNetwork?.graph?.experienceBridge || state.people[ownerId]?.kind !== 'NPC')
        return;
    const reachable = new Set([fromId]), queue = [fromId];
    for (let i = 0; i < queue.length; i++)
        for (const id of state.locations[queue[i]]?.connections ?? [])
            if (!reachable.has(id)) {
                reachable.add(id);
                queue.push(id);
            }
    const scores = new Map();
    for (const m of Object.values(s.memories)) {
        const ep = m.socialEpisode, age = at - m.timestamp;
        if (m.ownerId !== ownerId || !ep || m.kind !== 'episodic' || m.source !== 'experienced' || m.status !== 'active' ||
            m.validUntil !== null && m.validUntil < at || age < 0 || age > 7 * 1440 || !reachable.has(ep.locationId) ||
            (state.venueRegistry ? !socialVenueDefined(state, ep.locationId) || !venueSupportsSocial(state, ep.locationId, at) :
                !['cafe', 'park', 'hall', 'library', 'bookstore'].includes(ep.locationId)))
            continue;
        const value = scores.get(ep.locationId) ?? { score: 0, ids: [] };
        value.score += m.emotionalImpact / (1 + age / 1440);
        value.ids.push(m.id);
        scores.set(ep.locationId, value);
    }
    const best = [...scores.entries()].filter(([, v]) => v.score > 0).sort((a, b) => b[1].score - a[1].score || (a[0] < b[0] ? -1 : 1))[0];
    if (best)
        return { locationId: best[0], evidenceMemoryIds: best[1].ids.sort().slice(-8), reason: 'RECENT_PERSONAL_EXPERIENCE', expectedAttendance: 'UNKNOWN' };
}
