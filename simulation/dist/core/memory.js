import { clone } from './canonical.js';
import { WorldError } from './types.js';
const words = (s) => new Set(s.toLocaleLowerCase('de').match(/[\p{L}\p{N}]+/gu) ?? []);
export function addMemory(state, m) {
    const store = state.intelligence.memories;
    if (store[m.id])
        return;
    m.contradictionIds = Object.values(store).filter(x => x.ownerId === m.ownerId && x.topic === m.topic &&
        x.summary !== m.summary && x.kind === 'semantic' && m.kind === 'semantic').map(x => x.id).sort();
    if (m.contradictionIds.length) {
        m.status = 'conflicting';
        for (const id of m.contradictionIds) {
            store[id].status = 'conflicting';
            store[id].contradictionIds.push(m.id);
        }
    }
    store[m.id] = m;
}
export function memoryFromEvent(state, e, ownerId, summary, entities, source = 'experienced', importance = 50, emotionalImpact = 0, kind = 'episodic', topic = e.type) {
    return { id: `memory:${e.eventId}:${ownerId}:${kind}`, ownerId, kind, summary, entities, timestamp: state.simMinute,
        source, sourceEventId: e.eventId, importance, emotionalImpact, confidence: source === 'experienced' || source === 'confirmed' ? 100 : source === 'reported' ? 75 : 40,
        topic, contradictionIds: [], consolidatedFrom: [], status: source === 'generated' ? 'unconfirmed' : 'active', validUntil: null };
}
/** The caller's identity must be bound by a trusted host; global private events are never searched. */
export function retrieveMemories(state, ownerId, query = '', options = {}) {
    if (!state.intelligence?.mood[ownerId])
        throw new WorldError('MEMORY_DENIED', 'Unknown memory owner');
    const limit = options.limit ?? 8;
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 32 || typeof query !== 'string' || query.length > 2000)
        throw new WorldError('INVALID_MEMORY', 'Invalid retrieval query');
    const tokens = words(query);
    return Object.values(state.intelligence.memories).filter(m => m.ownerId === ownerId &&
        (!options.subjectId || m.entities.includes(options.subjectId)) &&
        (options.includeSocialAction !== false || (!m.socialAction && !m.socialReport)) &&
        (options.includeUnconfirmed || m.status !== 'unconfirmed') && (m.validUntil === null || m.validUntil >= state.simMinute))
        .map(m => {
        const text = words(m.summary), overlap = [...tokens].filter(w => text.has(w)).length;
        const score = 40 * overlap / Math.max(1, tokens.size) + m.importance * .25 + Math.abs(m.emotionalImpact) * .15 +
            20 / (1 + Math.max(0, state.simMinute - m.timestamp) / 1440) + (options.subjectId ? 10 : 0);
        return { memory: clone(m), score };
    }).sort((a, b) => b.score - a.score || a.memory.id.localeCompare(b.memory.id, 'en')).slice(0, limit);
}
/** Bounded once per local day. Source episodes remain intact; summaries never become world facts. */
export function consolidateMemory(state, ownerId, day, event) {
    const s = state.intelligence;
    if (s.lastConsolidatedDay[ownerId] === day)
        return;
    s.lastConsolidatedDay[ownerId] = day;
    const groups = new Map();
    for (const m of Object.values(s.memories))
        if (m.ownerId === ownerId && m.kind === 'episodic' && m.source === 'experienced' && !m.socialAction) {
            const key = m.topic + ':' + m.entities.filter(x => x !== ownerId).sort().join(':');
            groups.set(key, [...(groups.get(key) ?? []), m]);
        }
    // At most one summary per daily consolidation, at most 16 evidence references per summary.
    const candidates = [...groups.entries()].filter(([, ms]) => ms.length >= 3).sort(([a], [b]) => a.localeCompare(b, 'en'));
    for (const [topic, episodes] of candidates) {
        const existing = Object.values(s.memories).find(m => m.ownerId === ownerId && m.topic === `pattern:${topic}`);
        episodes.sort((a, b) => a.timestamp - b.timestamp || Number(a.sourceEventId.slice(state.worldId.length + 1)) - Number(b.sourceEventId.slice(state.worldId.length + 1)) || a.id.localeCompare(b.id, 'en'));
        const evidence = episodes.slice(-16);
        if (existing?.consolidatedFrom.at(-1) === evidence.at(-1).id)
            continue;
        const m = memoryFromEvent(state, event, ownerId, `${episodes.length} eigene Erlebnisse: ${evidence.at(-1).topic}.`, [...new Set(evidence.flatMap(x => x.entities))], 'inferred', 65, 0, 'autobiographical', `pattern:${topic}`);
        m.id = `pattern:${ownerId}:${topic}`;
        m.consolidatedFrom = evidence.map(x => x.id);
        s.memories[m.id] = m;
        break;
    }
}
/** Generated biography is always a claim. Even compatible wording requires explicit confirmation. */
export function biographyClaim(state, event, ownerId, text) {
    const m = memoryFromEvent(state, event, ownerId, text, [ownerId], 'generated', 40, 0, 'autobiographical', 'biography-claim');
    m.status = 'unconfirmed';
    return m;
}
