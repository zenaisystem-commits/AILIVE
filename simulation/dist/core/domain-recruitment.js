/** M2 Office live recruitment: one domain event is the only authority for a new
 * resident. All dependent registries are extended in the same journal commit.
 * No code-executing agent, job or tool permission is granted by this event. */
import { WorldError } from './types.js';
import { generateDomainPersonalities } from './portable-personality.js';
import { initialDomainMemory } from './domain-memory.js';
import { initialLocalSpace } from './domain-local-space.js';
import { initialNeedsV2 } from './initial-needs.js';
const ROLES = new Set(['manager', 'planner', 'programmer', 'designer', 'qa', 'builder', 'foreman', 'surveyor', 'inspector']);
const identical = (x, keys) => x !== null && typeof x === 'object' && !Array.isArray(x) &&
    Object.keys(x).sort().join('|') === keys.sort().join('|');
const bad = (code) => { throw new WorldError(code, code); };
const integer = (n, max) => Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) < max;
function check(s, a) {
    if (!s.worldId.startsWith('sandbox_office_v1_seed_') || !s.scheduler.enabled || !s.localSpace ||
        s.localSpace.config.schemaVersion !== 9 || !s.homeRecovery || !s.memory ||
        s.socialVisits || s.actions || s.worldInteractions || s.socialCommitments || s.planning || s.decision)
        bad('RECRUITMENT_UNSUPPORTED_WORLD');
    if (Object.keys(s.people).length >= 16)
        bad('STAFF_CAPACITY');
    const c = a.candidate, sp = a.spawn, b = a.bed, l = s.localSpace;
    if (a.actorId !== 'world' || !identical(c, ['id', 'name', 'role', 'contextId', 'color']) ||
        typeof c.id !== 'string' || !/^[a-z][a-z0-9_-]{1,31}$/.test(c.id) ||
        ['constructor', 'prototype', '__proto__', 'world'].includes(c.id) || Object.hasOwn(s.people, c.id) ||
        typeof c.name !== 'string' || c.name.trim() !== c.name || c.name.length < 2 || c.name.length > 64 ||
        /[\u0000-\u001f\u007f<>]/.test(c.name) || !ROLES.has(c.role) ||
        !['home', 'cafe', 'work', 'park'].includes(c.contextId) ||
        typeof c.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c.color))
        bad('INVALID_RECRUIT');
    if (!identical(sp, ['personId', 'contextId', 'x', 'y']) || sp.personId !== c.id || sp.contextId !== c.contextId ||
        !integer(sp.x, l.config.width) || !integer(sp.y, l.config.height) ||
        !l.config.zones.some(z => z.contextId === sp.contextId && sp.x >= z.x && sp.y >= z.y && sp.x < z.x + z.w && sp.y < z.y + z.h) ||
        l.config.blocked.some(t => t.x === sp.x && t.y === sp.y) ||
        l.config.doors.some(d => d.x === sp.x && d.y === sp.y) ||
        l.config.spawns.some(t => t.x === sp.x && t.y === sp.y) ||
        Object.values(l.positions).some(p => p.tile?.x === sp.x && p.tile?.y === sp.y))
        bad('RECRUIT_SPAWN_UNAVAILABLE');
    if (!identical(b, ['id', 'contextId', 'x', 'y', 'purpose']) || b.id !== `home-bed-${c.id}` || b.contextId !== 'home' || b.purpose !== 'REST' ||
        !integer(b.x, l.config.width) || !integer(b.y, l.config.height) ||
        !l.config.zones.some(z => z.contextId === 'home' && b.x >= z.x && b.y >= z.y && b.x < z.x + z.w && b.y < z.y + z.h) ||
        l.config.blocked.some(t => t.x === b.x && t.y === b.y) ||
        l.config.doors.some(d => d.x === b.x && d.y === b.y) ||
        l.config.autonomy.landmarks.some(t => t.id === b.id || t.purpose === 'REST' && t.x === b.x && t.y === b.y) ||
        (b.x === sp.x && b.y === sp.y))
        bad('RECRUIT_BED_UNAVAILABLE');
}
export function prepareOfficeRecruit(s, a) {
    check(s, a);
    return { type: 'OfficeNpcHiredV1', actorId: null, affectedIds: [a.candidate.id], visibility: 'INTERNAL',
        payload: { candidate: a.candidate, spawn: a.spawn, bed: a.bed } };
}
/** This is invoked ONLY after the envelope and deterministic expected change
 * have been compared by the canonical domain reducer. */
export function applyOfficeRecruit(s, a) {
    check(s, a);
    const c = a.candidate, id = c.id, l = s.localSpace, m = s.memory;
    s.people[id] = { id, name: c.name, kind: 'NPC', contextId: c.contextId };
    s.personalities.profiles.push(generateDomainPersonalities([{ id }], s.personalities.generationSeed).profiles[0]);
    const freshMemory = initialDomainMemory(m.config, [s.people[id]]);
    m.byNpc[id] = freshMemory.byNpc[id];
    if (m.development && freshMemory.development)
        m.development[id] = freshMemory.development[id];
    l.config.spawns.push(a.spawn);
    l.config.autonomy.landmarks.push(a.bed);
    const freshLocal = initialLocalSpace(l.config);
    l.positions[id] = freshLocal.positions[id];
    if (l.perceptions && freshLocal.perceptions)
        l.perceptions[id] = freshLocal.perceptions[id];
    if (l.moods && freshLocal.moods)
        l.moods[id] = freshLocal.moods[id];
    if (l.socialClaims && freshLocal.socialClaims)
        l.socialClaims[id] = freshLocal.socialClaims[id];
    if (l.locationReports && freshLocal.locationReports)
        l.locationReports[id] = freshLocal.locationReports[id];
    if (l.claimReactions && freshLocal.claimReactions)
        l.claimReactions[id] = freshLocal.claimReactions[id];
    const existingRoutine = s.homeRecovery.routines[0];
    s.homeRecovery.routines.push({ personId: id, homeContextId: 'home', restLandmarkId: a.bed.id,
        restStartMinute: existingRoutine.restStartMinute, restEndMinute: existingRoutine.restEndMinute });
    s.scheduler.agents[id] = { personId: id, contextId: c.contextId, activity: 'WAIT', transit: null,
        needs: initialNeedsV2(id), updatedAt: s.simMinute, decisions: 0 };
    const entries = [{ id: s.scheduler.nextTaskId++, at: s.simMinute, priority: 5, personId: id, kind: 'DECIDE' }];
    if (s.socialContacts?.config.enabled)
        entries.push({ id: s.scheduler.nextTaskId++, at: s.simMinute + 3, priority: 4, personId: id, kind: 'CONTACT_SEEK' });
    entries.push({ id: s.scheduler.nextTaskId++, at: s.simMinute + 11, priority: 4, personId: id, kind: 'LOCAL_PLAN' });
    entries.push({ id: s.scheduler.nextTaskId++, at: s.simMinute + 2, priority: 3, personId: id, kind: 'LOCAL_SENSE' });
    s.queue.push(...entries);
    s.queue.sort((x, y) => x.at - y.at || x.priority - y.priority || x.id - y.id);
}
