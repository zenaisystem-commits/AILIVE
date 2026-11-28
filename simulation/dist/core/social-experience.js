/** P1.2.1: opt-in bridge from validated light encounters to personal experience.
 * No backfill, speculative attendance, guest cognition or language generation.
 */
import { WorldError } from './types.js';
import { addMemory, memoryFromEvent } from './memory.js';
import { advanceLifeNeeds, moodAt } from './daily-life.js';
import { recordDevelopment } from './adaptation.js';
export function prepareExperienceBridge(state) {
    const graph = state.intelligence?.socialNetwork?.graph;
    if (!graph || graph.experienceBridge)
        throw new WorldError('INVALID_SOCIAL_EXPERIENCE', 'P1.2 required; bridge already enabled');
    return { type: 'SocialExperienceBridgeEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: { schemaVersion: 1 } };
}
export function episodeKey(a, b) { return JSON.stringify([a, b].sort()); }
const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));
export function recordLightExperience(state, e, ownerId, partnerId, reaction, interaction, locationId, opportunityId) {
    const s = state.intelligence;
    if (!s?.socialNetwork?.graph?.experienceBridge || state.people[ownerId]?.kind !== 'NPC')
        return;
    const agent = state.scheduler.agents[ownerId];
    const pop = s.socialNetwork.population, partner = pop.guests[partnerId] ?? pop.archived?.[partnerId];
    if (!partner)
        return;
    const id = `memory:${e.eventId}:${ownerId}:light:${partnerId}`;
    if (s.memories[id])
        return; // extra protection for derived multi-person batches
    const negative = reaction < 0, impact = clamp(reaction * 6, -80, 80);
    const descriptions = { CONVERSATION: 'gesprochen', SHARED_ACTIVITY: 'eine gemeinsame Aktivität erlebt',
        SUPPORT: 'eine unterstützende Begegnung erlebt', CONFLICT: 'einen Konflikt erlebt' };
    const feeling = negative ? 'Der Kontakt war für mich unangenehm.' : reaction > 0 ? 'Der Kontakt war für mich angenehm.' : 'Mein Eindruck war neutral.';
    const summary = `Ich habe mit ${partner.name} bei ${state.locations[locationId].name} ${descriptions[interaction]}. ${feeling}`;
    const m = memoryFromEvent(state, e, ownerId, summary, [ownerId, partnerId], 'experienced', interaction === 'CONFLICT' || interaction === 'SUPPORT' ? 80 : 60, impact, 'episodic', `LIGHT_${interaction}`);
    m.id = id;
    m.episodeKey = episodeKey(ownerId, partnerId);
    m.socialEpisode = { schemaVersion: 1, partnerId, locationId, opportunityId, interaction };
    addMemory(state, m);
    advanceLifeNeeds(state, agent, state.simMinute);
    agent.needs.social = clamp(agent.needs.social + (negative ? 0 : interaction === 'SUPPORT' ? 15 : 8));
    agent.needs.stress = clamp(agent.needs.stress + (negative ? 10 : interaction === 'SUPPORT' ? -8 : -4));
    const mood = moodAt(s.mood[ownerId], state.simMinute, s.config.moodDecayMinutes);
    mood.pleasure = clamp(mood.pleasure + impact * .5, -100, 100);
    mood.arousal = clamp(mood.arousal + (negative ? 8 : 3), -100, 100);
    mood.dominance = clamp(mood.dominance + (negative ? -2 : 2), -100, 100);
    s.mood[ownerId] = mood;
    // Reuse the established day/evidence gate; no new trait-plasticity rules.
    if (interaction === 'CONFLICT' || interaction === 'SUPPORT')
        recordDevelopment(state, ownerId, e.eventId, interaction === 'CONFLICT' ? 'NEGATIVE' : 'SUPPORT');
}
export function validateSocialExperiences(state) {
    const s = state.intelligence, bridge = s?.socialNetwork?.graph?.experienceBridge;
    if (!s)
        return;
    const valid = (ok) => { if (!ok)
        throw new WorldError('INVALID_SOCIAL_EXPERIENCE', 'Invalid scoped social experience'); };
    if (bridge)
        valid(bridge.schemaVersion === 1 && typeof bridge.enabledByEventId === 'string' && bridge.enabledByEventId.startsWith(state.worldId + ':') &&
            Number.isSafeInteger(bridge.enabledAt) && bridge.enabledAt >= 0 && bridge.enabledAt <= state.simMinute);
    for (const m of Object.values(s.memories)) {
        if (m.socialEpisode === undefined) {
            valid(m.episodeKey === undefined);
            continue;
        }
        const ep = m.socialEpisode, pop = s.socialNetwork?.population;
        valid(bridge && ep.schemaVersion === 1 && Object.keys(ep).sort().join('|') === 'interaction|locationId|opportunityId|partnerId|schemaVersion' &&
            state.people[m.ownerId]?.kind === 'NPC' && (pop?.guests[ep.partnerId] ?? pop?.archived?.[ep.partnerId]) &&
            !!state.locations[ep.locationId] && typeof ep.opportunityId === 'string' && ep.opportunityId.startsWith(state.worldId + ':') &&
            ['CONVERSATION', 'SHARED_ACTIVITY', 'SUPPORT', 'CONFLICT'].includes(ep.interaction) && m.kind === 'episodic' && m.source === 'experienced' &&
            m.topic === `LIGHT_${ep.interaction}` && m.episodeKey === episodeKey(m.ownerId, ep.partnerId) && m.timestamp >= bridge.enabledAt &&
            m.id === `memory:${m.sourceEventId}:${m.ownerId}:light:${ep.partnerId}` &&
            JSON.stringify(m.entities) === JSON.stringify([m.ownerId, ep.partnerId]));
    }
}
/** A shared batch event is not necessarily a shared personal episode. */
export function sameExperiencedEpisode(a, b) {
    return a.source === 'experienced' && a.sourceEventId === b.sourceEventId &&
        (a.episodeKey === undefined && b.episodeKey === undefined || !!a.episodeKey && a.episodeKey === b.episodeKey && b.source === 'experienced');
}
