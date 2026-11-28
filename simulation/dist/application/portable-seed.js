import { clone } from '../core/canonical.js';
import { validateSeed } from '../core/seed.js';
import { generatePortablePersonalities, validatePortableTags } from '../core/portable-personality.js';
/**
 * Caller supplies actual geography, characters and ties: no Berlin-specific content.
 * A silent, host-owned observer preserves PLAYER consent boundaries of ruleset v1.
 * Portable v2 deliberately does not activate legacy fixture-specific personalities.
 */
export function createPortableSeedV2(input) {
    if (!input || !Array.isArray(input.npcs) || !Array.isArray(input.places) || !input.places.length) {
        throw new TypeError('Portable world requires NPCs and locations');
    }
    if (input.adaptiveMemory !== undefined && typeof input.adaptiveMemory !== 'boolean')
        throw new TypeError('adaptiveMemory must be boolean');
    const places = input.places.map(p => ({ id: p.id, name: p.name, connections: [...(p.connectedPlaceIds ?? [])] }));
    const base = places[0].id, observerId = input.observerId ?? 'observer';
    const portablePlaceTags = Object.fromEntries(input.places.map(p => [p.id, validatePortableTags(p.tags ?? [], `place ${p.id}`)]));
    // No default venue. An unnamed location is NOT automatically a social venue.
    const declaredVenues = input.places.filter(p => p.capabilities !== undefined).map(p => ({
        locationId: p.id, capabilities: [...p.capabilities].sort(), opensAt: p.opensAt ?? 0, closesAt: p.closesAt ?? 1439
    }));
    const people = input.npcs.map(p => ({ id: p.id, name: p.name, kind: 'NPC', job: p.job ?? 'Freie Tätigkeit',
        homeId: p.homeId ?? base, workId: p.workId ?? base, goals: p.goals ?? ['Alltag gestalten', 'Soziale Kontakte pflegen'],
        tension: p.tension ?? 'Eigene Wünsche und Verpflichtungen', detail: 'FOCUS' }));
    people.push({ id: observerId, name: 'Fiktiver Beobachter', kind: 'PLAYER', job: 'Observer', homeId: base, workId: base,
        goals: ['Welt beobachten', 'Autonomie der NPCs respektieren'], tension: 'Keine angenommene Biografie', detail: 'PLAYER' });
    const seed = { schemaVersion: 2, rulesetVersion: 1, worldId: input.worldId, confirmedByUser: true,
        simMinute: input.simMinute ?? 0, protagonistId: observerId,
        forbiddenPlayerHistory: ['FAMILY', 'ROMANCE', 'PARENTHOOD'],
        people, locations: places, groups: clone(input.groups ?? []), relationships: clone(input.relationships ?? []),
        obligations: clone(input.obligations ?? []), sources: [], claims: [],
        portablePersonalities: generatePortablePersonalities(input.npcs, input.personalitySeed ?? 509),
        ...(input.adaptiveMemory === false ? {} : { portableMemory: { schemaVersion: 1, ruleVersion: 1 } }),
        portablePlaceTags,
        ...(declaredVenues.length ? { portableVenues: declaredVenues } : {}) };
    validateSeed(seed);
    return seed;
}
