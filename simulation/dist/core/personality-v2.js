/** Shared read/decision model. Migration never overwrites the original V1 record.
 * Missing NPC dimensions are explicitly neutral, not inferred from biography.
 * Full multi-dimensional plasticity remains a P1.4 migration.
 */
import { clone, canonical } from './canonical.js';
import { WorldError } from './types.js';
import { behavioralDisposition } from './adaptation.js';
export const TRAITS_V2 = Object.freeze([
    'sociability', 'initiative', 'spontaneity', 'adventure', 'reliability', 'trust', 'conflictResponse', 'sensitivity'
]);
export function migratePersonality(state, id) {
    const n = state.characters?.profiles.find(p => p.personId === id);
    const pop = state.intelligence?.socialNetwork?.population;
    const g = pop?.guests[id] ?? pop?.archived?.[id];
    if (!n && !g?.blueprint)
        throw new WorldError('INVALID_CHARACTER', 'No migratable character source');
    const core = Object.fromEntries(TRAITS_V2.map(k => [k, 5]));
    if (n)
        core.initiative = n.traits.initiative;
    else
        Object.assign(core, g.blueprint.traits);
    return { schemaVersion: 2, personId: id, core, source: { kind: n ? 'NPC_V1' : g.blueprint.generatorVersion === 2 ? 'CONTACT_V2' : 'CONTACT_V1',
            eventId: n ? state.characters.initializedEventId : g.sourceEventId,
            originalTraits: clone(n ? n.traits : g.blueprint.traits),
            neutralDimensions: n ? TRAITS_V2.filter(k => k !== 'initiative') : [] } };
}
/** Three timescales have separate fields. Only the already established NPC
 * initiative adaptation is active; new contact core values stay immutable.
 */
export function personalityAt(state, id, at = state.simMinute) {
    const p = state.intelligence?.socialNetwork?.graph?.profiles[id];
    if (!p)
        throw new WorldError('INVALID_CHARACTER', 'P1.2 personality unavailable');
    const d = behavioralDisposition(state, id, at), effective = clone(p.core);
    effective.initiative = Math.max(0, Math.min(10, effective.initiative + d.initiativeOffset));
    return { schemaVersion: 2, personId: id, core: clone(p.core), state: { withdrawal: d.withdrawal },
        adaptation: { initiative: d.baselineInitiativeDelta }, effective };
}
export function validatePersonalityV2(state) {
    const graph = state.intelligence?.socialNetwork?.graph;
    if (!graph)
        return;
    const ids = [...state.characters.profiles.map(p => p.personId),
        ...Object.keys(state.intelligence.socialNetwork.population.guests),
        ...Object.keys(state.intelligence.socialNetwork.population.archived ?? {})].sort();
    if (canonical(Object.keys(graph.profiles).sort()) !== canonical(ids))
        throw new WorldError('INVALID_CHARACTER', 'Missing/extra V2 profiles');
    for (const id of ids)
        if (canonical(graph.profiles[id]) !== canonical(migratePersonality(state, id)))
            throw new WorldError('INVALID_CHARACTER', 'V2 profile differs from preserved source');
}
