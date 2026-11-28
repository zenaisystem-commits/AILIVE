import { WorldError } from './types.js';
import { validateCharacterFoundation } from './personality.js';
import { validatePortablePersonalities, validatePortableTags } from './portable-personality.js';
import { validatePortableMemoryConfig } from './portable-memory.js';
function fail(message) { throw new WorldError('INVALID_SEED', message); }
function uniq(values, what) {
    if (values.some(x => typeof x !== 'string' || !x.trim()))
        fail(`${what}: empty ID`);
    if (new Set(values).size !== values.length)
        fail(`${what}: duplicate ID`);
}
function sensibleInt(value, label) {
    if (!Number.isSafeInteger(value) || value < 0)
        fail(`Invalid ${label}`);
}
/**
 * Portable seed profile v2 changes only the validated initialization payload,
 * NOT the v1 event/ruleset envelope. Existing v1 archives remain untouched.
 * Historical fixture-specific modules are not automatically enabled for v2.
 */
function validatePortableSeed(s) {
    if (s.rulesetVersion !== 1 || s.confirmedByUser !== true)
        fail('Portable seeds require confirmed ruleset v1');
    if (typeof s.worldId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(s.worldId))
        fail('Invalid portable world id');
    sensibleInt(s.simMinute, 'simMinute');
    if (!Array.isArray(s.people) || s.people.length < 3 || s.people.length > 65 ||
        s.people.filter(p => p.kind === 'PLAYER').length !== 1 ||
        s.people.filter(p => p.kind === 'NPC').length !== s.people.length - 1)
        fail('Portable seeds require 2..64 NPCs and one host-controlled observer');
    uniq(s.people.map(p => p.id), 'People');
    const safeId = (id) => typeof id === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(id) &&
        !['__proto__', 'prototype', 'constructor'].includes(id);
    if (s.people.some(p => !safeId(p.id)))
        fail('Invalid portable character id');
    if (!safeId(s.protagonistId) || s.people.find(p => p.id === s.protagonistId)?.kind !== 'PLAYER')
        fail('Invalid observer id');
    if (!Array.isArray(s.locations) || s.locations.length < 1 || s.locations.length > 128)
        fail('Portable worlds require 1..128 locations');
    uniq(s.locations.map(p => p.id), 'Locations');
    if (s.locations.some(p => !safeId(p.id) || typeof p.name !== 'string' || !p.name.trim() || !Array.isArray(p.connections)))
        fail('Invalid portable location');
    const locations = new Map(s.locations.map(l => [l.id, l]));
    for (const l of s.locations) {
        uniq(l.connections, `Connections at ${l.id}`);
        if (l.connections.some(id => id === l.id || !locations.has(id) || !locations.get(id).connections.includes(l.id)))
            fail('Unknown or asymmetric location connection');
    }
    const visited = new Set([s.locations[0].id]);
    const queue = [s.locations[0].id];
    for (let i = 0; i < queue.length; i++)
        for (const next of locations.get(queue[i]).connections) {
            if (!visited.has(next)) {
                visited.add(next);
                queue.push(next);
            }
        }
    if (visited.size !== s.locations.length)
        fail('Portable location graph must be connected');
    for (const p of s.people) {
        if (!p || typeof p.name !== 'string' || !p.name.trim() || typeof p.job !== 'string' ||
            !locations.has(p.homeId) || !locations.has(p.workId) || !Array.isArray(p.goals) || p.goals.length < 2 ||
            p.goals.some(g => typeof g !== 'string' || !g.trim()) || typeof p.tension !== 'string' ||
            p.detail !== (p.kind === 'NPC' ? 'FOCUS' : 'PLAYER'))
            fail(`Invalid portable person ${p?.id}`);
    }
    if (!Array.isArray(s.groups) || !Array.isArray(s.relationships) || !Array.isArray(s.sources) ||
        !Array.isArray(s.claims) || !Array.isArray(s.obligations) || !Array.isArray(s.forbiddenPlayerHistory))
        fail('Missing portable collections');
    const persons = new Set(s.people.map(p => p.id));
    uniq(s.groups.map(g => g.id), 'Groups');
    if (s.groups.some(g => !safeId(g.id) || !Array.isArray(g.members) || g.members.length < 2 ||
        new Set(g.members).size !== g.members.length || g.members.some(id => !persons.has(id))))
        fail('Invalid portable group');
    const relKeys = new Set();
    for (const r of s.relationships) {
        if (!persons.has(r.fromId) || !persons.has(r.toId) || r.fromId === r.toId)
            fail('Invalid relation endpoints');
        const key = `${r.fromId}/${r.toId}`;
        if (relKeys.has(key) || [r.familiarity, r.sympathy, r.trust].some(n => !Number.isSafeInteger(n) || n < -100 || n > 100))
            fail('Invalid relation score or duplicate');
        relKeys.add(key);
    }
    uniq(s.sources.map(x => x.id), 'Sources');
    uniq(s.claims.map(x => x.id), 'Claims');
    const sources = new Set(s.sources.map(x => x.id));
    if (s.claims.some(c => !persons.has(c.holderId) || !sources.has(c.sourceId) || typeof c.text !== 'string' ||
        !c.text.trim() || !['PRIVATE', 'PUBLIC'].includes(c.visibility)))
        fail('Invalid knowledge claim');
    uniq(s.obligations.map(x => x.id), 'Obligations');
    for (const o of s.obligations) {
        if (!safeId(o.id) || !persons.has(o.ownerId) || !locations.has(o.locationId) ||
            !Number.isSafeInteger(o.startsAt) || !Number.isSafeInteger(o.endsAt) || o.startsAt < 0 || o.endsAt <= o.startsAt ||
            !['SHIFT', 'SOCIAL'].includes(o.kind) || o.status !== 'CONFIRMED' || o.origin !== 'SEED')
            fail('Invalid portable obligation');
    }
    for (const owner of persons) {
        const obligations = s.obligations.filter(o => o.ownerId === owner).sort((a, b) => a.startsAt - b.startsAt);
        for (let i = 1; i < obligations.length; i++)
            if (obligations[i].startsAt < obligations[i - 1].endsAt)
                fail('Overlapping portable obligations');
    }
    if (s.forbiddenPlayerHistory.some(x => !['FAMILY', 'ROMANCE', 'PARENTHOOD'].includes(x)))
        fail('Invalid player-history policy');
    if (s.claims.some(c => c.holderId === s.protagonistId))
        fail('Portable observer cannot have invented personal history');
    if (s.characters !== undefined)
        fail('Legacy character foundation is not enabled for portable worlds');
    if (s.portablePersonalities !== undefined) {
        validatePortablePersonalities(s.portablePersonalities, s.people);
        if (!s.portablePlaceTags || Object.keys(s.portablePlaceTags).length !== s.locations.length ||
            Object.keys(s.portablePlaceTags).some(id => !locations.has(id)))
            fail('Portable place tags must cover all locations');
        for (const [id, tags] of Object.entries(s.portablePlaceTags)) {
            if (JSON.stringify(tags) !== JSON.stringify(validatePortableTags(tags, `place ${id}`)))
                fail('Invalid/unsorted place tags');
        }
    }
    else if (s.portablePlaceTags !== undefined)
        fail('Portable place tags require the personality foundation');
    if (s.portableMemory !== undefined) {
        if (!s.portablePersonalities)
            fail('Portable memory requires the portable personality foundation');
        validatePortableMemoryConfig(s.portableMemory);
    }
    if (s.portableVenues !== undefined) {
        if (!Array.isArray(s.portableVenues) || !s.portableVenues.length)
            fail('Invalid portable venue configuration');
        // Full capability and opening-time checks run before world publication.
        for (const v of s.portableVenues)
            if (!v || !locations.has(v.locationId))
                fail('Portable venue references an unknown location');
    }
}
export function validateSeed(s) {
    if (s?.schemaVersion === 2)
        return validatePortableSeed(s);
    if (s.schemaVersion !== 1 || s.rulesetVersion !== 1 || s.confirmedByUser !== true)
        fail('Only user-confirmed v1 seeds accepted');
    if (s.portableMemory !== undefined)
        fail('Portable memory requires seed v2');
    if (!s.worldId || !s.protagonistId)
        fail('Missing world or protagonist');
    sensibleInt(s.simMinute, 'simMinute');
    if (s.people.length !== 9 || s.people.filter(p => p.kind === 'NPC').length !== 8 || s.people.filter(p => p.kind === 'PLAYER').length !== 1)
        fail('Exactly eight NPCs and one player required');
    uniq(s.people.map(p => p.id), 'People');
    const persons = new Set(s.people.map(p => p.id));
    if (s.people.find(p => p.id === s.protagonistId)?.kind !== 'PLAYER')
        fail('Invalid player id');
    if (s.locations.length !== 8)
        fail('Exactly eight locations in P0 fixture');
    uniq(s.locations.map(x => x.id), 'Locations');
    const locs = new Set(s.locations.map(x => x.id));
    if (s.characters !== undefined) {
        validateCharacterFoundation(s.characters, s.people);
        if (s.characters.profiles.some(p => !locs.has(p.preferredVenueId)))
            fail('Unknown character venue');
    }
    for (const loc of s.locations) {
        uniq(loc.connections, `Connection at ${loc.id}`);
        for (const other of loc.connections)
            if (!locs.has(other))
                fail(`Unknown connected location ${other}`);
    }
    for (const loc of s.locations)
        for (const other of loc.connections) {
            if (!s.locations.find(x => x.id === other).connections.includes(loc.id))
                fail('Asymmetric location connection');
        }
    for (const p of s.people) {
        if (!locs.has(p.homeId) || !locs.has(p.workId) || !p.name || !p.job || p.goals.length < 2 || !p.tension)
            fail(`Incomplete person ${p.id}`);
        if (p.kind === 'NPC' && p.detail !== 'FOCUS')
            fail(`Wrong NPC detail: ${p.id}`);
    }
    if (s.groups.length !== 3)
        fail('Three overlapping social circles expected');
    uniq(s.groups.map(g => g.id), 'Groups');
    for (const g of s.groups) {
        uniq(g.members, `Group ${g.id}`);
        if (g.members.length < 2 || g.members.some(x => !persons.has(x)))
            fail(`Invalid group ${g.id}`);
    }
    uniq(s.sources.map(x => x.id), 'Knowledge sources');
    const sources = new Set(s.sources.map(x => x.id));
    uniq(s.claims.map(x => x.id), 'Claims');
    for (const c of s.claims) {
        if (!persons.has(c.holderId) || !sources.has(c.sourceId) || !c.text.trim())
            fail(`Broken claim ${c.id}`);
    }
    for (const p of s.people.filter(x => x.kind === 'NPC')) {
        if (s.claims.filter(c => c.holderId === p.id && c.visibility === 'PRIVATE').length < 1)
            fail(`No private knowledge for ${p.id}`);
        if (s.relationships.filter(r => r.fromId === p.id).length < 2)
            fail(`Fewer than two directed relations for ${p.id}`);
    }
    const rels = new Set();
    for (const r of s.relationships) {
        if (!persons.has(r.fromId) || !persons.has(r.toId) || r.fromId === r.toId)
            fail('Invalid relation endpoints');
        const key = `${r.fromId}/${r.toId}`;
        if (rels.has(key))
            fail('Duplicate directed relation');
        rels.add(key);
        for (const value of [r.familiarity, r.sympathy, r.trust])
            if (!Number.isSafeInteger(value) || value < -100 || value > 100)
                fail('Invalid relation score');
    }
    uniq(s.obligations.map(o => o.id), 'Obligations');
    for (const o of s.obligations) {
        if (!persons.has(o.ownerId) || !locs.has(o.locationId) || o.startsAt >= o.endsAt)
            fail(`Bad obligation ${o.id}`);
        sensibleInt(o.startsAt, 'obligation start');
        sensibleInt(o.endsAt, 'obligation end');
        if (o.status !== 'CONFIRMED' || o.origin !== 'SEED')
            fail('Unexpected seed obligation state');
    }
    for (const ownerId of persons) {
        const obligations = s.obligations.filter(o => o.ownerId === ownerId).sort((a, b) => a.startsAt - b.startsAt);
        if (obligations.length < 1)
            fail(`Missing obligation for ${ownerId}`);
        for (let i = 1; i < obligations.length; i++)
            if (obligations[i].startsAt < obligations[i - 1].endsAt)
                fail(`Overlapping obligations of ${ownerId}`);
    }
    if (!Array.isArray(s.forbiddenPlayerHistory))
        fail('Missing player history policy');
    if (s.forbiddenPlayerHistory.some(x => !['FAMILY', 'ROMANCE', 'PARENTHOOD'].includes(x)))
        fail('Unknown exclusion');
    // Seed intentionally does not accept historical partnerships or unilateral player biography changes.
    if (s.claims.some(c => c.holderId === s.protagonistId && /\b(ex|partner|romance|parent|mother|father)\b/i.test(c.text)))
        fail('Unconfirmed personal past');
}
