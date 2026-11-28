import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { effectivePortablePersonality } from './portable-memory.js';
/** Initial allocations, not levels or a constraint on future learned dispositions. */
export const CHARACTER_SCHEMA = Object.freeze({
    contact: Object.freeze({ dimensions: Object.freeze(['initiative', 'disclosure']), budget: 12 }),
    activity: Object.freeze({ dimensions: Object.freeze(['curiosity', 'persistence']), budget: 12 }),
    regulation: Object.freeze({ dimensions: Object.freeze(['quietPreference', 'uncertaintyTolerance']), budget: 12 })
});
const INTERESTS = ['reading', 'craft', 'nature', 'music', 'cooking', 'technology'];
const VALUES = ['fairness', 'autonomy', 'reliability'];
const MOTIVATIONS = ['discover', 'create', 'connect', 'understand'];
const BOUNDARIES = ['privateTopics', 'predictablePlans', 'quietBreaks'];
function valid(ok, message) {
    if (!ok)
        throw new WorldError('INVALID_CHARACTER', message);
}
function exact(value, keys) {
    valid(!!value && typeof value === 'object' && !Array.isArray(value), 'Expected character object');
    valid(canonical(Object.keys(value).sort()) === canonical([...keys].sort()), 'Unknown or missing character fields');
}
function optionsValid(o) {
    exact(o, ['generationSeed', 'generatorVersion']);
    valid(o.generatorVersion === 1, 'Unsupported character generator');
    valid(Number.isSafeInteger(o.generationSeed) && o.generationSeed >= 0 && o.generationSeed <= 0xffffffff, 'Character seed must be uint32');
}
/** Stable UTF-16 FNV-1a followed by a private LCG stream. Never touches WorldState.rng. */
function stream(seed, id) {
    let x = (2166136261 ^ seed) >>> 0;
    for (let i = 0; i < id.length; i++)
        x = Math.imul(x ^ id.charCodeAt(i), 16777619) >>> 0;
    return () => x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
}
function pick(items, r) { return items[(r() >>> 8) % items.length]; }
export function generateCharacterFoundation(people, o) {
    optionsValid(o);
    valid(Array.isArray(people) && people.length > 0 && people.every(p => p && typeof p.id === 'string' && p.id.length > 0 && ['NPC', 'PLAYER'].includes(p.kind)), 'Invalid character population');
    valid(new Set(people.map(p => p.id)).size === people.length, 'Duplicate character reference');
    const profiles = people.filter(p => p.kind === 'NPC').sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(p => {
        const r = stream(o.generationSeed, p.id), traits = {};
        for (const category of Object.values(CHARACTER_SCHEMA)) {
            const total = 6 + (r() >>> 8) % 7; // variable 6..12, no universal total-strength assumption
            const lo = Math.max(0, total - 10), hi = Math.min(10, total);
            const a = lo + (r() >>> 8) % (hi - lo + 1);
            traits[category.dimensions[0]] = a;
            traits[category.dimensions[1]] = total - a;
        }
        const pool = [...INTERESTS], first = pick(pool, r);
        pool.splice(pool.indexOf(first), 1);
        return { personId: p.id, traits, interests: [first, pick(pool, r)], preferredVenueId: pick(['cafe', 'park', 'library'], r),
            value: pick(VALUES, r), motivation: pick(MOTIVATIONS, r), boundary: pick(BOUNDARIES, r) };
    });
    return { schemaVersion: 1, generatorVersion: 1, behaviorVersion: 1, rendererVersion: 1, generationSeed: o.generationSeed, profiles };
}
export function validateCharacterFoundation(f, people, verifyGeneration = true) {
    exact(f, ['schemaVersion', 'generatorVersion', 'behaviorVersion', 'rendererVersion', 'generationSeed', 'profiles']);
    valid(f.schemaVersion === 1 && f.behaviorVersion === 1 && f.rendererVersion === 1, 'Unsupported character schema/rules/renderer');
    optionsValid({ generationSeed: f.generationSeed, generatorVersion: f.generatorVersion });
    valid(Array.isArray(f.profiles), 'Missing profiles');
    valid(f.profiles.every(p => p && typeof p === 'object' && typeof p.personId === 'string'), 'Invalid profile record');
    const npcIds = people.filter(p => p.kind === 'NPC').map(p => p.id).sort();
    valid(canonical(f.profiles.map(p => p?.personId).sort()) === canonical(npcIds), 'Missing, duplicate, unknown or avatar profile');
    for (const p of f.profiles) {
        exact(p, ['personId', 'traits', 'interests', 'preferredVenueId', 'value', 'motivation', 'boundary']);
        exact(p.traits, Object.values(CHARACTER_SCHEMA).flatMap(c => [...c.dimensions]));
        for (const c of Object.values(CHARACTER_SCHEMA)) {
            valid(c.dimensions.every(d => Number.isSafeInteger(p.traits[d]) && p.traits[d] >= 0 && p.traits[d] <= 10), 'Traits must be integers 0..10');
            valid(c.dimensions.reduce((n, d) => n + p.traits[d], 0) <= c.budget, 'Initial category budget exceeded');
        }
        valid(Array.isArray(p.interests) && p.interests.length === 2 && new Set(p.interests).size === 2 && p.interests.every(x => INTERESTS.includes(x)), 'Invalid interests');
        valid(['cafe', 'park', 'library'].includes(p.preferredVenueId) && VALUES.includes(p.value) && MOTIVATIONS.includes(p.motivation) && BOUNDARIES.includes(p.boundary), 'Invalid character preference/value/motive/boundary');
    }
    if (verifyGeneration)
        valid(canonical(f) === canonical(generateCharacterFoundation(people, { generationSeed: f.generationSeed, generatorVersion: f.generatorVersion })), 'Initial profiles differ from generator/version');
}
export function validateCharacterState(state) {
    if (state.characters === undefined)
        return;
    const { initializedEventId, ...foundation } = state.characters;
    valid(typeof initializedEventId === 'string' && initializedEventId.startsWith(`${state.worldId}:`), 'Missing profile provenance');
    const seq = Number(initializedEventId.slice(state.worldId.length + 1));
    valid(Number.isSafeInteger(seq) && seq >= 1 && seq <= state.version && initializedEventId === `${state.worldId}:${seq}`, 'Invalid profile source event');
    // Reproduction runs at seed/event/import boundaries, not for every loaded task.
    validateCharacterFoundation(foundation, Object.values(state.people), false);
    valid(foundation.profiles.every(p => Object.hasOwn(state.locations, p.preferredVenueId)), 'Unknown preferred venue');
}
/** New-world builder. The original v1 fixture/legacy create path remains unchanged. */
export function withCharacterFoundation(seed, o) {
    valid(seed.characters === undefined, 'World seed already has character profiles');
    return { ...clone(seed), characters: generateCharacterFoundation(seed.people, o) };
}
export function prepareCharacterInitialization(state, o) {
    valid(state.characters === undefined, 'Character foundation already initialized');
    const foundation = generateCharacterFoundation(Object.values(state.people), o);
    valid(foundation.profiles.every(p => Object.hasOwn(state.locations, p.preferredVenueId)), 'Unknown preferred venue');
    return { type: 'CharacterFoundationInitialized', actorId: null, affectedIds: foundation.profiles.map(p => p.personId), payload: { foundation }, visibility: 'INTERNAL' };
}
export function profileFor(state, id) {
    return state.characters?.profiles.find(p => p.personId === id);
}
/** Portable profiles intentionally have no preferredVenueId; behavior reads just numeric traits and interests. */
export function activityProfileFor(state, id) {
    return profileFor(state, id) ?? effectivePortablePersonality(state, id);
}
/** Only existing needs plus two dispositions; no extra RNG draws or invented mood. */
export function evaluatePersonalityActivity(p, needs, rand) {
    const terms = { initiative: p.traits.initiative * 5, quiet: p.traits.quietPreference * 3, variation: ((rand >>> 12) % 61) - 30 };
    const scores = { rest: (100 - needs.energy) * 2 + needs.stress + terms.quiet,
        social: (100 - needs.social) * 2 - needs.stress + terms.initiative - terms.quiet + terms.variation, wait: 55 };
    const max = Math.max(scores.rest, scores.social, scores.wait);
    const choices = ['REST', 'SOCIAL', 'WAIT'].filter(x => scores[x === 'REST' ? 'rest' : x === 'SOCIAL' ? 'social' : 'wait'] === max);
    return { ruleVersion: 1, choice: choices[rand % choices.length], scores, terms };
}
export function evaluatePersonalityEncounter(p, needs, relationship, rand, memory) {
    const terms = { base: 20, initiative: p.traits.initiative * 5, quiet: -p.traits.quietPreference * 3,
        socialNeed: Math.floor((100 - needs.social) / 5), familiarity: Math.floor((relationship?.familiarity ?? 0) / 5),
        sympathy: Math.floor((relationship?.sympathy ?? 0) / 10), stress: -Math.floor(needs.stress / 3), fatigue: -Math.floor((100 - needs.energy) / 3),
        ...(memory ? { expectation: Math.trunc(memory.score / 2) } : {}) };
    const chance = Math.max(0, Math.min(90, Object.values(terms).reduce((a, b) => a + b, 0)));
    const roll = (rand >>> 16) % 100;
    return { ruleVersion: 1, choice: roll < chance ? 'INITIATE' : 'NONE', chance, roll, terms, ...(memory ? { memory } : {}) };
}
export const DESCRIPTION_FUNCTIONS = Object.freeze(['core', 'social', 'drive', 'difficulty', 'contradiction', 'potential']);
/** Developer-only full projection. No text is written back as a fact or NPC knowledge. */
export function describeCharacterForDebug(state, personId, rendererVersion = 1) {
    valid(rendererVersion === 1, 'Unsupported portrait renderer');
    const p = profileFor(state, personId);
    valid(p, 'No stored NPC profile');
    const t = p.traits, name = state.people[personId].name;
    const initiative = t.initiative >= 7 ? 'geht oft den ersten Schritt' : t.initiative <= 3 ? 'lässt Kontakte eher auf sich zukommen' : 'ergreift je nach Gelegenheit selbst die Initiative';
    const core = t.persistence >= 7 ? `${name} bleibt gern an Vorhaben dran und ${initiative}.` :
        t.curiosity >= 7 ? `${name} sucht neue Eindrücke und ${initiative}.` : `${name} ${initiative}; ${t.curiosity <= 3 ? 'vertraute Themen liegen dabei näher als die Suche nach Neuem' : 'neue Eindrücke bekommen Raum, ohne alles andere zu verdrängen'}.`;
    const social = t.disclosure <= 3 ? 'Persönliche Themen bleiben zunächst eher im eigenen Bereich.' : t.disclosure >= 7 ? 'Persönliches zu teilen liegt dieser Figur vergleichsweise nahe.' : 'Wie viel Persönliches Raum bekommt, wird eher abgewogen.';
    const motives = { discover: 'Neues zu entdecken', create: 'etwas Eigenes zu gestalten', connect: 'Verbindung zu anderen zu finden', understand: 'Zusammenhänge zu verstehen' };
    const values = { fairness: 'faire Behandlung', autonomy: 'eigene Entscheidungsfreiheit', reliability: 'Verlässlichkeit' };
    const interests = { reading: 'Lesen', craft: 'Handwerk', nature: 'Natur', music: 'Musik', cooking: 'Kochen', technology: 'Technik' };
    const boundaries = { privateTopics: 'persönliche Themen zu schützen', predictablePlans: 'Pläne vorher einordnen zu können', quietBreaks: 'ruhige Pausen zu haben' };
    const drive = `Ein innerer Antrieb ist, ${motives[p.motivation]}; dabei zählt ${values[p.value]}. Interessen gelten ${p.interests.map(i => interests[i]).join(' und ')}.`;
    const difficulty = t.uncertaintyTolerance <= 3 ? 'Offene Ausgänge könnten das Handeln erschweren.' : t.persistence <= 3 ? 'Länger an einer Sache zu bleiben könnte Mühe kosten.' : t.quietPreference >= 7 ? 'Dauernde Anregung könnte dem Wunsch nach Ruhe entgegenstehen.' : 'Eigene Vorhaben und die jeweilige Situation könnten unterschiedliche Richtungen nahelegen.';
    const contradiction = t.initiative >= 6 && t.disclosure <= 4 ? 'Kontakt zu beginnen bedeutet hier nicht, sich auch persönlich rasch zu öffnen.' :
        t.initiative <= 4 && t.curiosity >= 6 ? 'Neue Eindrücke reizen, während der erste Schritt zu Menschen eher zurückhaltend ausfällt.' :
            t.initiative >= 6 && t.quietPreference >= 6 ? 'Eigeninitiative und ein ausgeprägter Wunsch nach Ruhe bestehen nebeneinander.' :
                `${t.quietPreference >= 6 ? 'Ruhige Phasen haben viel Gewicht' : t.quietPreference <= 3 ? 'Ruhe steht selten im Vordergrund' : 'Auch Ruhe bekommt Raum'}, während ${t.disclosure >= 6 ? 'persönliche Offenheit vergleichsweise leichtfällt' : t.disclosure <= 3 ? 'Persönliches eher zurückgehalten wird' : 'persönliche Offenheit abgewogen wird'}; ein einziger Eindruck erfasst beides kaum.`;
    const potential = t.uncertaintyTolerance <= 4 ? 'Überschaubare, verlässliche Erfahrungen könnten den Umgang mit Ungewissheit erleichtern.' :
        t.curiosity >= 6 ? 'Gelegenheiten zum Ausprobieren könnten neue Schwerpunkte eröffnen.' : 'Wiederholte passende Erfahrungen könnten bestehende Schwerpunkte vertiefen oder verschieben.';
    const sections = { core, social: `${social} Dabei ist wichtig, ${boundaries[p.boundary]}.`, drive, difficulty, contradiction, potential };
    return { rendererVersion: 1, personId, sourceEventId: state.characters.initializedEventId, sections, text: DESCRIPTION_FUNCTIONS.map(k => sections[k]).join(' ') };
}
