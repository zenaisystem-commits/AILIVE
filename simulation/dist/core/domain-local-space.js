import { localPathSearch, localPath } from './local-space-path.js';
export { localPath } from './local-space-path.js';
import { grid, directSight } from './local-space-geometry.js';
export { directSight } from './local-space-geometry.js';
import { doorCanClose, doorWear } from './domain-tool-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { careActivity, careClosedRects, careFixture, careNeeds } from './domain-house-care.js';
import { lifeHunger } from './domain-life-needs.js';
import { workingOnWaterCatchment } from './domain-water-state.js';
import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { accrueDomainNeeds } from './domain-recovery.js';
import { ownRecovery, inRestWindow, atOwnRestPoint, recoveryProtected } from './domain-home-recovery.js';
import { constructionBlock, constructionOnDuty } from './domain-construction-worker-policy.js';
import { workshopOnDuty } from './domain-workshop-state.js';
import { marketOnDuty } from './local-market-state.js';
import { findTilePath, tileIsOpen } from './local-navigation.js';
import { validateSocialClaims } from './domain-social-claims.js';
import { validateLocationReports } from './domain-location-reports.js';
import { validateClaimReactions } from './domain-claim-reactions.js';
const NAV_FAILURE_COOLDOWN_MINUTES = 45;
const NAV_FAILURE_MAX_ENTRIES = 3;
const fail = (message)=>{
    throw new WorldError('LOCAL_SPACE_INVALID', message);
};
const int = (n, min, max)=>Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const k = (p)=>`${p.x},${p.y}`;
const pt = (p)=>!!p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length === 2 && Object.prototype.propertyIsEnumerable.call(p, 'x') && Object.prototype.propertyIsEnumerable.call(p, 'y') && int(p.x, 0, 1023) && int(p.y, 0, 1023);
const shape = (v, keys)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((k)=>keys.includes(k)) && Object.keys(v).length === keys.length;
const inZone = (c, contextId, p)=>c.zones.some((z)=>z.contextId === contextId && p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h);
const contextAt = (c, p)=>c.zones.find((z)=>p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h)?.contextId ?? null;
const hasOpenLocalContact = (s, id)=>(s.localSpace?.config.schemaVersion ?? 0) >= 9 && Object.values(s.socialContacts?.records ?? {}).some((r)=>(r.status === 'INVITED' || r.status === 'ACCEPTED') && (r.initiatorId === id || r.recipientId === id));
export function validateLocalSpaceConfig(c, seed) {
    if (![
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9
    ].includes(c?.schemaVersion) || !shape(c, [
        'schemaVersion',
        'width',
        'height',
        'blocked',
        'zones',
        'doors',
        'spawns',
        ...c.schemaVersion >= 2 ? [
            'autonomy'
        ] : [],
        ...c.schemaVersion === 3 ? [
            'exits'
        ] : [],
        ...c.schemaVersion >= 5 ? [
            'perception'
        ] : [],
        ...c.privateRooms !== undefined ? [
            'privateRooms'
        ] : [],
        ...c.careBathroom !== undefined ? [
            'careBathroom'
        ] : [],
        ...c.houseProfile !== undefined ? [
            'houseProfile'
        ] : []
    ]) || c.schemaVersion === 1 && c.autonomy !== undefined || !int(c.width, 3, 512) || !int(c.height, 3, 512) || !Array.isArray(c.blocked) || c.blocked.length > 65536 || !Array.isArray(c.zones) || c.zones.length < 1 || c.zones.length > 128 || !Array.isArray(c.doors) || c.doors.length > 128 || !Array.isArray(c.spawns) || c.spawns.length !== seed.people.length) fail('Invalid local config');
    if (c.privateRooms !== undefined) {
        if (c.schemaVersion !== 9 || !Array.isArray(c.privateRooms) || c.privateRooms.length !== seed.people.length) fail('Invalid private-room policy');
        const owners = new Set(), doorsUsed = new Set();
        for (const room of c.privateRooms){
            if (!shape(room, [
                'personId',
                'x',
                'y',
                'w',
                'h',
                'doorId'
            ]) || typeof room.personId !== 'string' || !seed.people.some((p)=>p.id === room.personId) || owners.has(room.personId) || !int(room.x, 0, c.width - 1) || !int(room.y, 0, c.height - 1) || !int(room.w, 3, c.width - room.x) || !int(room.h, 3, c.height - room.y) || typeof room.doorId !== 'string' || doorsUsed.has(room.doorId)) fail('Invalid private room');
            const door = c.doors.find((d)=>d.id === room.doorId);
            const spawn = c.spawns.find((p)=>p.personId === room.personId);
            const inside = (p)=>p.x >= room.x && p.x < room.x + room.w && p.y >= room.y && p.y < room.y + room.h;
            if (!door || !inside(door) || !spawn || !inside(spawn)) fail('Private room lacks owner spawn and door');
            owners.add(room.personId);
            doorsUsed.add(room.doorId);
        }
        for(let i = 0; i < c.privateRooms.length; i++)for(let j = i + 1; j < c.privateRooms.length; j++){
            const a = c.privateRooms[i], b = c.privateRooms[j];
            if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) fail('Overlapping private rooms');
        }
    }
    const blockedKeys = new Set();
    for (const b of c.blocked){
        if (!pt(b) || b.x >= c.width || b.y >= c.height || blockedKeys.has(k(b))) fail('Invalid blocked tile');
        blockedKeys.add(k(b));
    }
    const zoneIds = new Set();
    for (const z of c.zones){
        if (!shape(z, [
            'contextId',
            'x',
            'y',
            'w',
            'h'
        ]) || typeof z.contextId !== 'string' || !seed.contexts.some((s)=>s.id === z.contextId && s.kind === 'SPATIAL') || c.schemaVersion < 4 && zoneIds.has(z.contextId) || !int(z.x, 0, c.width - 1) || !int(z.y, 0, c.height - 1) || !int(z.w, 1, c.width - z.x) || !int(z.h, 1, c.height - z.y)) fail('Invalid zone');
        zoneIds.add(z.contextId);
    }
    if (c.schemaVersion >= 4) {
        const cells = new Uint16Array(c.width * c.height);
        const contextCodes = new Map([
            ...zoneIds
        ].map((id, index)=>[
                id,
                index + 1
            ]));
        for (const z of c.zones){
            const code = contextCodes.get(z.contextId);
            for(let y = z.y; y < z.y + z.h; y++)for(let x = z.x; x < z.x + z.w; x++){
                const index = y * c.width + x, prior = cells[index];
                if (prior && prior !== code) fail('Overlapping seamless context regions');
                cells[index] = code;
            }
        }
        for(let y = 0; y < c.height; y++)for(let x = 0; x < c.width; x++)if (!cells[y * c.width + x] && !blockedKeys.has(`${x},${y}`)) fail('Unlabelled seamless walkable tile');
    }
    if (c.careBathroom !== undefined) {
        const b = c.careBathroom;
        if (c.schemaVersion !== 9 || !c.privateRooms || !shape(b, [
            'x',
            'y',
            'w',
            'h',
            'toilet',
            'shower'
        ]) || !int(b.x, 0, c.width - 1) || !int(b.y, 0, c.height - 1) || !int(b.w, 5, c.width - b.x) || !int(b.h, 5, c.height - b.y) || !pt(b.toilet) || !pt(b.shower) || k(b.toilet) === k(b.shower) || [
            b.toilet,
            b.shower
        ].some((t)=>t.x <= b.x || t.x >= b.x + b.w - 1 || t.y <= b.y || t.y >= b.y + b.h - 1 || blockedKeys.has(k(t)) || contextAt(c, t) !== 'street')) fail('Invalid shared bathroom');
    }
    if (c.houseProfile !== undefined) {
        const h = c.houseProfile;
        if (c.schemaVersion !== 9 || c.careBathroom !== undefined || !c.privateRooms || !h || typeof h !== 'object' || h.schemaVersion !== 1 || typeof h.layoutRevision !== 'string' || !Array.isArray(h.careRooms) || !h.careRooms.length || !pt(h.pantry) || !pt({
            x: h.cabinet?.x,
            y: h.cabinet?.y
        }) || !h.wardrobes) fail('Invalid house profile');
        if (h.furnishingPhysics !== undefined && (h.furnishingPhysics !== 1 || h.layoutRevision !== 'ALW_OPEN_COMMONSPACE_PROPOSAL_P07')) fail('Invalid furnishing physics policy');
        if (h.navigation !== undefined && (![
            1,
            2,
            3,
            4
        ].includes(h.navigation?.schemaVersion) || typeof h.navigation.policy !== 'string')) fail('Invalid navigation policy');
        for (const r of h.careRooms){
            if (typeof r.id !== 'string' || !int(r.x, 0, c.width - 1) || !int(r.y, 0, c.height - 1) || !int(r.w, 3, c.width) || !int(r.h, 3, c.height) || typeof r.doorId !== 'string') fail('Invalid care room');
            for (const f of Object.values(r.fixtures ?? {}))if (!pt(f) || blockedKeys.has(k(f)) || f.x <= r.x || f.x >= r.x + r.w - 1 || f.y <= r.y || f.y >= r.y + r.h - 1) fail('Invalid care fixture');
        }
    }
    const doorIds = new Set(), doorTiles = new Set();
    for (const d of c.doors){
        if (!shape(d, [
            'id',
            'x',
            'y',
            'initiallyOpen'
        ]) || typeof d.id !== 'string' || !/^[a-zA-Z][\w-]{0,50}$/.test(d.id) || doorIds.has(d.id) || !pt({
            x: d.x,
            y: d.y
        }) || d.x >= c.width || d.y >= c.height || blockedKeys.has(k(d)) || doorTiles.has(k(d)) || typeof d.initiallyOpen !== 'boolean') fail('Invalid door');
        doorIds.add(d.id);
        doorTiles.add(k(d));
    }
    const personIds = new Set(), spawnTiles = new Set();
    for (const sp of c.spawns){
        if (!shape(sp, [
            'personId',
            'contextId',
            'x',
            'y'
        ]) || typeof sp.personId !== 'string' || personIds.has(sp.personId) || !seed.people.some((p)=>p.id === sp.personId) || !zoneIds.has(sp.contextId) || !pt({
            x: sp.x,
            y: sp.y
        }) || !inZone(c, sp.contextId, sp) || blockedKeys.has(k(sp)) || doorTiles.has(k(sp)) || spawnTiles.has(k(sp))) fail('Invalid local spawn');
        personIds.add(sp.personId);
        spawnTiles.add(k(sp));
    }
    for (const p of seed.people)if (!zoneIds.has(p.contextId)) fail('Missing local context zone');
    if (c.schemaVersion >= 2) {
        const a = c.autonomy;
        if (!a || !shape(a, [
            'schemaVersion',
            'intervalMinutes',
            'landmarks',
            ...a.taskContinuity !== undefined ? [
                'taskContinuity'
            ] : [],
            ...a.basketSupply !== undefined ? [
                'basketSupply'
            ] : []
        ]) || ![
            1,
            2,
            3
        ].includes(a.schemaVersion) || a.taskContinuity !== undefined && (a.taskContinuity !== 1 || a.schemaVersion !== 3) || a.basketSupply !== undefined && (a.basketSupply !== 1 || a.schemaVersion !== 3 || a.taskContinuity !== 1 || !c.houseProfile?.foodDepot) || !int(a.intervalMinutes, 5, 1440) || !Array.isArray(a.landmarks) || a.landmarks.length < 1 || a.landmarks.length > 384) fail('Invalid local autonomy');
        const enabled = a;
        const ids = new Set();
        for (const mark of enabled.landmarks){
            if (!shape(mark, [
                'id',
                'contextId',
                'x',
                'y',
                'purpose'
            ]) || typeof mark.id !== 'string' || !/^[a-zA-Z][\w-]{0,50}$/.test(mark.id) || ids.has(mark.id) || ![
                'SOCIAL',
                'REST',
                'EXPLORE'
            ].includes(mark.purpose) || !pt({
                x: mark.x,
                y: mark.y
            }) || !inZone(c, mark.contextId, mark) || blockedKeys.has(k(mark)) || doorTiles.has(k(mark))) fail('Invalid local landmark');
            ids.add(mark.id);
        }
        for (const zone of c.zones)if (c.schemaVersion < 4 && !enabled.landmarks.some((m)=>m.contextId === zone.contextId)) fail('Zone missing local landmarks');
    }
    if (c.schemaVersion >= 5) {
        const o = c.perception;
        if (!o || !shape(o, [
            'schemaVersion',
            'intervalMinutes',
            'radiusTiles'
        ]) || o.schemaVersion !== 1 || !int(o.intervalMinutes, 2, 120) || !int(o.radiusTiles, 2, 8)) fail('Invalid local perception policy');
    }
    if (c.schemaVersion === 3) {
        if (!Array.isArray(c.exits) || c.exits.length !== c.zones.length) fail('Every context needs one exit');
        const ids = new Set();
        for (const exit of c.exits){
            const door = c.doors.find((d)=>d.id === exit?.doorId);
            if (!shape(exit, [
                'contextId',
                'x',
                'y',
                'doorId'
            ]) || ids.has(exit.contextId) || !zoneIds.has(exit.contextId) || !pt({
                x: exit.x,
                y: exit.y
            }) || !inZone(c, exit.contextId, exit) || !door || door.x !== exit.x || door.y !== exit.y) fail('Invalid local exit gate');
            ids.add(exit.contextId);
        }
    }
}
export function initialLocalSpace(c) {
    return {
        schemaVersion: c.schemaVersion === 3 ? 2 : c.schemaVersion === 4 ? 3 : c.schemaVersion === 5 ? 4 : c.schemaVersion === 6 ? 5 : c.schemaVersion === 7 ? 6 : c.schemaVersion === 8 ? 7 : c.schemaVersion === 9 ? 8 : 1,
        config: clone(c),
        doors: Object.fromEntries(c.doors.map((d)=>[
                d.id,
                d.initiallyOpen
            ])),
        positions: Object.fromEntries(c.spawns.map((sp)=>[
                sp.personId,
                {
                    contextId: sp.contextId,
                    tile: {
                        x: sp.x,
                        y: sp.y
                    },
                    goal: null
                }
            ])),
        ...c.houseProfile?.navigation?.schemaVersion === 4 ? {
            navigationFailures: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    []
                ]))
        } : {},
        ...c.schemaVersion === 3 ? {
            pending: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    null
                ]))
        } : {},
        ...c.schemaVersion >= 5 ? {
            perceptions: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    {
                        lastAt: null,
                        visibleIds: [],
                        lastSeen: {},
                        lastChoice: null,
                        lastTargetId: null,
                        ...c.schemaVersion >= 6 ? {
                            search: null
                        } : {}
                    }
                ]))
        } : {},
        ...c.schemaVersion >= 6 ? {
            moods: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    {
                        at: null,
                        valence: 0,
                        activation: 50,
                        terms: {
                            energy: 0,
                            stress: 0,
                            social: 0,
                            day: 0,
                            contact: 0,
                            momentum: 0
                        },
                        sourceEventIds: []
                    }
                ]))
        } : {},
        ...c.schemaVersion >= 7 ? {
            socialClaims: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    {
                        received: [],
                        spoken: []
                    }
                ]))
        } : {},
        ...c.schemaVersion >= 8 ? {
            locationReports: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    {
                        received: [],
                        sent: [],
                        checks: []
                    }
                ]))
        } : {},
        ...c.schemaVersion >= 9 ? {
            claimReactions: Object.fromEntries(c.spawns.map((sp)=>[
                    sp.personId,
                    {
                        reviewed: [],
                        questionsReceived: []
                    }
                ]))
        } : {}
    };
}
export function validateLocalSpace(s, configAlreadyValidated = false) {
    const l = s.localSpace;
    if (!l) return;
    if (!shape(l, [
        'schemaVersion',
        'config',
        'doors',
        'positions',
        ...l.config.schemaVersion === 3 ? [
            'pending'
        ] : [],
        ...l.config.houseProfile?.navigation?.schemaVersion === 4 ? [
            'navigationFailures'
        ] : [],
        ...l.config.schemaVersion >= 5 ? [
            'perceptions'
        ] : [],
        ...l.config.schemaVersion >= 6 ? [
            'moods'
        ] : [],
        ...l.config.schemaVersion >= 7 ? [
            'socialClaims'
        ] : [],
        ...l.config.schemaVersion >= 8 ? [
            'locationReports'
        ] : [],
        ...l.config.schemaVersion >= 9 ? [
            'claimReactions'
        ] : []
    ]) || l.schemaVersion !== (l.config.schemaVersion === 3 ? 2 : l.config.schemaVersion === 4 ? 3 : l.config.schemaVersion === 5 ? 4 : l.config.schemaVersion === 6 ? 5 : l.config.schemaVersion === 7 ? 6 : l.config.schemaVersion === 8 ? 7 : l.config.schemaVersion === 9 ? 8 : 1)) fail('Invalid local state');
    let taskCounts;
    const countTasks = (kind, id)=>{
        if (!taskCounts) {
            taskCounts = new Map();
            for (const task of s.queue){
                if (task.kind !== 'LOCAL_EXIT' && task.kind !== 'LOCAL_SENSE' && task.kind !== 'LOCAL_STEP' && task.kind !== 'LOCAL_PLAN') continue;
                let byActor = taskCounts.get(task.kind);
                if (!byActor) {
                    byActor = new Map();
                    taskCounts.set(task.kind, byActor);
                }
                byActor.set(task.personId, (byActor.get(task.personId) ?? 0) + 1);
            }
        }
        return taskCounts.get(kind)?.get(id) ?? 0;
    };
    if (l.config.schemaVersion === 3) {
        if (!l.pending || Object.keys(l.pending).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Invalid exit registry');
        for (const [id, pending] of Object.entries(l.pending)){
            const exits = countTasks('LOCAL_EXIT', id);
            if (pending === null) {
                if (exits) fail('Orphaned exit task');
                continue;
            }
            const current = s.people[id].contextId;
            if (!shape(pending, [
                'toContextId',
                'requestedAt',
                'waited',
                'source',
                'destinationId'
            ]) || pending.toContextId === current || !s.contexts[current].connections?.some((e)=>e.contextId === pending.toContextId) || !int(pending.requestedAt, 0, s.simMinute) || !int(pending.waited, 0, 20) || ![
                'MANUAL',
                'SOCIAL'
            ].includes(pending.source) || pending.destinationId !== null && typeof pending.destinationId !== 'string' || !!s.scheduler.agents[id]?.transit || exits !== 1) fail('Invalid pending local exit');
        }
    }
    if (!configAlreadyValidated) validateLocalSpaceConfig(l.config, {
        people: Object.values(s.people),
        contexts: Object.values(s.contexts)
    });
    if (l.config.houseProfile?.navigation?.schemaVersion === 4) {
        if (!l.navigationFailures || Object.keys(l.navigationFailures).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Invalid navigation recovery registry');
        for (const failures of Object.values(l.navigationFailures)){
            if (!Array.isArray(failures) || failures.length > NAV_FAILURE_MAX_ENTRIES) fail('Invalid navigation recovery history');
            const seen = new Set();
            for (const f of failures){
                if (!shape(f, [
                    'target',
                    'reason',
                    'at',
                    'expiresAt'
                ]) || !pt(f.target) || ![
                    'AGENT',
                    'DOOR',
                    'PRIVATE',
                    'RESERVED',
                    'GEOMETRY'
                ].includes(f.reason) || !int(f.at, 0, s.simMinute) || f.expiresAt !== f.at + NAV_FAILURE_COOLDOWN_MINUTES || !contextAt(l.config, f.target) || seen.has(k(f.target))) fail('Invalid navigation recovery evidence');
                seen.add(k(f.target));
            }
        }
    }
    if (l.config.schemaVersion >= 5) {
        if (!l.perceptions || Object.keys(l.perceptions).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Missing perception registry');
        for (const [id, r] of Object.entries(l.perceptions)){
            if (!shape(r, [
                'lastAt',
                'visibleIds',
                'lastSeen',
                'lastChoice',
                'lastTargetId',
                ...l.config.schemaVersion >= 6 ? [
                    'search'
                ] : []
            ]) || !(r.lastAt === null || int(r.lastAt, 0, s.simMinute)) || !Array.isArray(r.visibleIds) || new Set(r.visibleIds).size !== r.visibleIds.length || r.visibleIds.some((x)=>!s.people[x] || x === id) || !r.lastSeen || typeof r.lastSeen !== 'object' || Array.isArray(r.lastSeen) || Object.keys(r.lastSeen).some((otherId)=>{
                const v = r.lastSeen[otherId];
                return !s.people[otherId] || otherId === id || !shape(v, [
                    'at',
                    'tile',
                    'contextId',
                    ...l.config.schemaVersion >= 8 ? [
                        'evidenceEventId'
                    ] : []
                ]) || !int(v.at, 0, s.simMinute) || l.config.schemaVersion >= 8 && (typeof v.evidenceEventId !== 'string' || v.evidenceEventId.length > 128) || !pt(v.tile) || !inZone(l.config, v.contextId, v.tile);
            }) || r.visibleIds.some((otherId)=>r.lastSeen[otherId]?.at !== r.lastAt) || ![
                null,
                'APPROACH',
                'IGNORE',
                'BUSY',
                'NONE',
                'NO_ROUTE'
            ].includes(r.lastChoice) || r.lastTargetId !== null && (!s.people[r.lastTargetId] || !r.visibleIds.includes(r.lastTargetId)) || l.config.schemaVersion >= 6 && r.search !== null && (!r.search || !shape(r.search, [
                'subjectId',
                'clueAt',
                'startedAt',
                'destination',
                'status'
            ]) || !s.people[r.search.subjectId] || r.search.subjectId === id || !int(r.search.clueAt, 0, r.search.startedAt) || !int(r.search.startedAt, 0, s.simMinute) || !pt(r.search.destination) || !contextAt(l.config, r.search.destination) || ![
                'EN_ROUTE',
                'REACHED_CLUE',
                'BLOCKED',
                'CANCELLED'
            ].includes(r.search.status) || r.search.status === 'EN_ROUTE' && !l.positions[id]?.goal)) fail('Invalid actor perception');
            if (s.scheduler.enabled && countTasks('LOCAL_SENSE', id) !== 1) fail('Missing/duplicate perception checkpoint');
        }
    }
    if (l.config.schemaVersion >= 6) {
        if (!l.moods || Object.keys(l.moods).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Missing individual mood registry');
        for (const mood of Object.values(l.moods)){
            if (!shape(mood, [
                'at',
                'valence',
                'activation',
                'terms',
                'sourceEventIds'
            ]) || !(mood.at === null || int(mood.at, 0, s.simMinute)) || !int(mood.valence, -100, 100) || !int(mood.activation, 0, 100) || !shape(mood.terms, [
                'energy',
                'stress',
                'social',
                'day',
                'contact',
                'momentum'
            ]) || Object.values(mood.terms).some((t)=>!int(t, -100, 100)) || !Array.isArray(mood.sourceEventIds) || mood.sourceEventIds.length > 6 || mood.sourceEventIds.some((id)=>typeof id !== 'string' || id.length > 120)) fail('Invalid mood evidence');
        }
    }
    if (l.config.schemaVersion >= 7) {
        validateSocialClaims(s);
    }
    if (l.config.schemaVersion >= 8) {
        validateLocationReports(s);
    }
    if (l.config.schemaVersion >= 9) {
        validateClaimReactions(s);
    }
    if (Object.keys(l.doors).sort().join('|') !== l.config.doors.map((d)=>d.id).sort().join('|') || l.config.doors.some((d)=>typeof l.doors[d.id] !== 'boolean') || Object.keys(l.positions).sort().join('|') !== Object.keys(s.people).sort().join('|')) fail('Invalid local identity map');
    const blocked = new Set(l.config.blocked.map(k));
    for (const door of l.config.doors)if (!l.doors[door.id]) blocked.add(k(door));
    const occupied = new Set();
    for (const [id, pos] of Object.entries(l.positions)){
        if (!shape(pos, [
            'contextId',
            'tile',
            'goal'
        ]) || pos.contextId !== s.people[id].contextId) fail('Invalid local position');
        const transit = s.scheduler.agents[id]?.transit;
        if (transit) {
            if (pos.tile !== null || pos.goal !== null) fail('Travelling actor has local tile');
            continue;
        }
        if (!pt(pos.tile) || !inZone(l.config, pos.contextId, pos.tile) || blocked.has(k(pos.tile))) fail('Invalid stationary tile');
        const validTile = pos.tile;
        if (occupied.has(k(validTile))) fail('Local occupancy collision');
        occupied.add(k(validTile));
        if (pos.goal) {
            if (!shape(pos.goal, [
                'x',
                'y',
                'blockedSteps'
            ]) || !pt({
                x: pos.goal.x,
                y: pos.goal.y
            }) || !int(pos.goal.blockedSteps, 0, [
                2,
                3,
                4
            ].includes(l.config.houseProfile?.navigation?.schemaVersion) ? 7 : 5) || l.config.schemaVersion < 4 && !inZone(l.config, pos.contextId, pos.goal) || l.config.schemaVersion >= 4 && !contextAt(l.config, pos.goal) || countTasks('LOCAL_STEP', id) !== 1) fail('Invalid local goal');
        } else if (countTasks('LOCAL_STEP', id) > 0) fail('Orphaned local task');
        if ((l.config.schemaVersion === 2 || l.config.schemaVersion === 5) && s.scheduler.enabled && countTasks('LOCAL_PLAN', id) !== 1) fail('Local autonomy timer missing or duplicated');
    }
}
export function prepareLocalAction(s, a) {
    const l = s.localSpace;
    if (!l) throw new WorldError('LOCAL_SPACE_INVALID', 'Local space not enabled');
    const p = l.positions[a.actorId];
    if (!p || !p.tile || s.scheduler.agents[a.actorId]?.transit) throw new WorldError('LOCAL_SPACE_INVALID', 'Actor unavailable for local action');
    const careNow = careActivity(s, a.actorId);
    if (careNow?.phase === 'IN_USE') fail('Bathroom use in progress');
    if (careNow?.phase === 'RESERVED') {
        const f = careFixture(s, a.actorId);
        if (a.type === 'MOVE_LOCAL' && (!f || a.x !== f.x || a.y !== f.y)) fail('Care reservation permits only the selected bathroom fixture');
        if (a.type === 'SEEK_LAST_SEEN') fail('Care reservation blocks unrelated tasks');
    }
    if (a.type === 'INTERRUPT_LOCAL') {
        const step = s.queue.find((t)=>t.kind === 'LOCAL_STEP' && t.personId === a.actorId);
        const need = careNeeds(s, a.actorId);
        const project = s.construction?.project;
        const verifiedReason = a.reason === 'FOOD' ? (lifeHunger(s, a.actorId) ?? 0) >= 78 : a.reason === 'CARE' ? !!need && (need.bladder >= 73 || need.hygiene <= 43) : a.reason === 'REST' && (project?.status === 'ASSIGNED' && project.workerId === a.actorId || marketOnDuty(s.localMarket, a.actorId, s.simMinute)) && constructionBlock(s, a.actorId) === 'REST' || a.reason === 'SOCIAL' && s.externalVisits?.visits.some((v)=>v.answer === 'ACCEPTED' && (v.inviterId === a.actorId && [
                'ACCEPTED',
                'WALKING_IN',
                'WAITING'
            ].includes(v.status) || v.inviterId !== a.actorId && [
                'WAITING',
                'MET'
            ].includes(v.status) && v.peerMeetings?.[a.actorId] === undefined)) === true && !(s.livelihood?.active?.actorId === a.actorId || !!gardenActorJob(s.garden, a.actorId) || s.life?.schemaVersion === 2 && s.life.supply.task?.actorId === a.actorId || s.water?.task?.actorId === a.actorId || project?.status === 'ASSIGNED' && project.workerId === a.actorId || marketOnDuty(s.localMarket, a.actorId, s.simMinute)) && (lifeHunger(s, a.actorId) ?? 0) < 78 && !(need && (need.bladder >= 73 || need.hygiene <= 43));
        if (!verifiedReason || !p.goal || !step || careNow || l.pending?.[a.actorId] || l.perceptions?.[a.actorId]?.search?.status === 'EN_ROUTE') fail('Local movement cannot be interrupted');
        return {
            type: 'LocalMoveInterruptedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                personId: a.actorId,
                at: s.simMinute,
                from: {
                    ...p.tile
                },
                to: {
                    x: p.goal.x,
                    y: p.goal.y
                },
                taskId: step.id,
                reason: a.reason
            }
        };
    }
    if (a.type === 'SEEK_LAST_SEEN') {
        if (l.config.schemaVersion !== 6 && l.config.schemaVersion !== 9 || typeof a.subjectId !== 'string' || a.subjectId === a.actorId || !Object.hasOwn(s.people, a.subjectId) || p.goal || l.pending?.[a.actorId] || !s.scheduler.enabled) fail('Last-seen search unavailable');
        const hint = ownPlaceHints(s, a.actorId).find((h)=>h.personId === a.subjectId);
        if (!hint || hint.confidence < 35 || hint.ageMinutes > 1440) fail('No sufficiently recent first-hand clue');
        const verifiedHint = hint;
        const candidates = [
            verifiedHint.tile,
            {
                x: verifiedHint.tile.x + 1,
                y: verifiedHint.tile.y
            },
            {
                x: verifiedHint.tile.x - 1,
                y: verifiedHint.tile.y
            },
            {
                x: verifiedHint.tile.x,
                y: verifiedHint.tile.y + 1
            },
            {
                x: verifiedHint.tile.x,
                y: verifiedHint.tile.y - 1
            }
        ];
        const options = candidates.flatMap((to)=>{
            if (to.x === p.tile.x && to.y === p.tile.y) return [];
            const route = localPath(s, a.actorId, to);
            return route && route.length > 1 ? [
                {
                    to,
                    steps: route.length - 1
                }
            ] : [];
        }).sort((a, b)=>a.steps - b.steps || a.to.y - b.to.y || a.to.x - b.to.x);
        if (!options.length) fail('No route to the last known vicinity');
        const to = options[0].to;
        const task = {
            id: s.scheduler.nextTaskId,
            at: s.simMinute + 1,
            priority: 1,
            personId: a.actorId,
            kind: 'LOCAL_STEP'
        };
        return {
            type: 'LocalSearchRequestedV3',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PRIVATE',
            payload: {
                personId: a.actorId,
                subjectId: a.subjectId,
                clue: {
                    at: verifiedHint.lastSeenAt,
                    tile: verifiedHint.tile,
                    contextId: verifiedHint.contextId
                },
                confidence: verifiedHint.confidence,
                to,
                at: s.simMinute,
                task
            }
        };
    }
    if (a.type === 'MOVE_LOCAL') {
        if (!pt({
            x: a.x,
            y: a.y
        }) || (l.config.schemaVersion >= 4 ? !contextAt(l.config, a) : !inZone(l.config, p.contextId, a)) || p.goal || l.pending?.[a.actorId]) fail('Invalid target or movement already running');
        const route = localPath(s, a.actorId, a);
        if (!route || route.length < 2) fail('Local destination unreachable');
        if (!s.scheduler.enabled) fail('Scheduler not started');
        const task = {
            id: s.scheduler.nextTaskId,
            at: s.simMinute + 1,
            priority: 1,
            personId: a.actorId,
            kind: 'LOCAL_STEP'
        };
        return {
            type: 'LocalMoveRequestedV2',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                personId: a.actorId,
                to: {
                    x: a.x,
                    y: a.y
                },
                at: s.simMinute,
                task
            }
        };
    }
    const d = l.config.doors.find((x)=>x.id === a.doorId);
    if (!d || typeof a.open !== 'boolean' || l.doors[d.id] === a.open || Math.abs(p.tile.x - d.x) + Math.abs(p.tile.y - d.y) !== 1) throw new WorldError('LOCAL_SPACE_INVALID', 'Door unavailable or actor not next to door');
    if (careClosedRects(s, a.actorId).some((r)=>r.doorId === d.id)) fail('Shared bathroom currently reserved');
    if (l.config.privateRooms?.some((r)=>r.doorId === d.id && r.personId !== a.actorId)) fail('Private door requires resident authority');
    if (!a.open && !doorCanClose(s, d.id)) fail('Door requires maintenance before closing');
    if (!a.open && Object.values(l.positions).some((x)=>x.tile && x.tile.x === d.x && x.tile.y === d.y)) fail('Door occupied');
    return {
        type: 'LocalDoorChangedV2',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: a.actorId,
            doorId: d.id,
            open: a.open,
            at: s.simMinute
        }
    };
}
function blockDiagnosis(s, personId, goal) {
    const l = s.localSpace, p = l.positions[personId];
    const closedCare = careClosedRects(s, personId).flatMap((r)=>{
        const out = [];
        for(let y = r.y; y < r.y + r.h; y++)for(let x = r.x; x < r.x + r.w; x++)out.push({
            x,
            y
        });
        return out;
    });
    const free = findTilePath(grid(l.config, l.doors, [], closedCare, personId), p.tile, goal);
    if (free && free.length > 1) {
        const others = new Map(Object.entries(l.positions).filter(([id, x])=>id !== personId && x.tile).map(([id, x])=>[
                k(x.tile),
                id
            ]));
        const hit = free.slice(1).find((t)=>others.has(k(t)));
        return {
            reason: 'AGENT',
            blockedBy: hit ? others.get(k(hit)) : null,
            at: hit ? {
                ...hit
            } : null
        };
    }
    const allDoors = Object.fromEntries(l.config.doors.map((d)=>[
            d.id,
            true
        ]));
    if (findTilePath(grid(l.config, l.doors, [], [], personId), p.tile, goal)) return {
        reason: 'RESERVED',
        blockedBy: null,
        at: null
    };
    if (findTilePath(grid(l.config, allDoors, [], closedCare, personId), p.tile, goal)) return {
        reason: 'DOOR',
        blockedBy: null,
        at: null
    };
    if (findTilePath(grid(l.config, allDoors, [], []), p.tile, goal)) return {
        reason: 'PRIVATE',
        blockedBy: null,
        at: null
    };
    return {
        reason: 'GEOMETRY',
        blockedBy: null,
        at: null
    };
}
function sidestep(s, personId, d) {
    const l = s.localSpace, p = l.positions[personId].tile;
    const blocker = d.blockedBy ? l.positions[d.blockedBy] : null;
    if (d.blockedBy && blocker?.goal && personId < d.blockedBy) return null;
    const taken = new Set(Object.entries(l.positions).filter(([id, x])=>id !== personId && x.tile).map(([, x])=>k(x.tile)));
    const g = grid(l.config, l.doors, [], [], personId);
    const blockedTiles = g.blocked;
    const options = [
        {
            x: p.x,
            y: p.y - 1
        },
        {
            x: p.x + 1,
            y: p.y
        },
        {
            x: p.x,
            y: p.y + 1
        },
        {
            x: p.x - 1,
            y: p.y
        }
    ].filter((t)=>t.x >= 0 && t.y >= 0 && t.x < l.config.width && t.y < l.config.height && !taken.has(k(t)) && !blockedTiles?.has(k(t)) && !(d.at && t.x === d.at.x && t.y === d.at.y) && !l.config.doors.some((dd)=>dd.x === t.x && dd.y === t.y) && !careClosedRects(s, personId).some((r)=>t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h));
    return options[0] ?? null;
}
function routeAwareYield(s, personId, d, goal) {
    const l = s.localSpace, self = l.positions[personId], from = self.tile;
    const blocker = d.blockedBy ? l.positions[d.blockedBy] : null;
    if (d.blockedBy && blocker?.goal && personId < d.blockedBy) return null;
    const others = Object.entries(l.positions).filter(([id, p])=>id !== personId && p.tile).map(([id, p])=>({
            id,
            tile: p.tile
        }));
    const closed = careClosedRects(s, personId);
    const occupied = others.map((p)=>p.tile);
    const base = grid(l.config, l.doors, [], occupied, personId);
    const common = {
        ...base,
        blocked: new Set(base.blocked)
    };
    for (const room of closed)for(let y = room.y; y < room.y + room.h; y++)for(let x = room.x; x < room.x + room.w; x++)common.blocked.add(`${x},${y}`);
    const candidates = [
        {
            x: from.x,
            y: from.y - 1
        },
        {
            x: from.x + 1,
            y: from.y
        },
        {
            x: from.x,
            y: from.y + 1
        },
        {
            x: from.x - 1,
            y: from.y
        }
    ];
    const viable = candidates.flatMap((p, index)=>{
        if (!tileIsOpen(common, p) || l.config.doors.some((door)=>door.x === p.x && door.y === p.y)) return [];
        const ownRoute = findTilePath(common, p, goal);
        let freesBlocker = false;
        if (d.blockedBy && blocker?.tile && blocker.goal) {
            const blockerOccupied = Object.entries(l.positions).filter(([id, x])=>id !== d.blockedBy && id !== personId && x.tile).map(([, x])=>x.tile);
            const blockerBase = grid(l.config, l.doors, [], [
                ...blockerOccupied,
                p
            ], d.blockedBy);
            const blockerGrid = {
                ...blockerBase,
                blocked: new Set(blockerBase.blocked)
            };
            for (const room of careClosedRects(s, d.blockedBy))for(let y = room.y; y < room.y + room.h; y++)for(let x = room.x; x < room.x + room.w; x++)blockerGrid.blocked.add(`${x},${y}`);
            freesBlocker = !!findTilePath(blockerGrid, blocker.tile, blocker.goal);
        }
        if (!ownRoute && !freesBlocker) return [];
        return [
            {
                tile: p,
                ownLength: ownRoute?.length ?? Number.MAX_SAFE_INTEGER,
                freesBlocker,
                index
            }
        ];
    });
    viable.sort((a, b)=>Number(b.freesBlocker) - Number(a.freesBlocker) || a.ownLength - b.ownLength || a.index - b.index);
    return viable[0]?.tile ?? null;
}
function cooperativeIdleYield(s, personId) {
    const l = s.localSpace, self = l.positions[personId], from = self.tile;
    if (!from || self.goal || !s.homeRecovery || recoveryProtected(s, personId, s.simMinute)) return null;
    const agent = s.scheduler.agents[personId];
    if (!agent || agent.needs.energy <= s.homeRecovery.seekEnergyBelow) return null;
    const waiting = Object.entries(l.positions).filter(([id, p])=>id !== personId && p.tile && p.goal && p.goal.blockedSteps >= 1).sort((a, b)=>b[1].goal.blockedSteps - a[1].goal.blockedSteps || a[0].localeCompare(b[0]));
    const reserved = new Set(Object.entries(l.positions).filter(([id, p])=>id !== personId && p.goal).map(([, p])=>k(p.goal)));
    const moves = [
        {
            x: from.x,
            y: from.y - 1
        },
        {
            x: from.x + 1,
            y: from.y
        },
        {
            x: from.x,
            y: from.y + 1
        },
        {
            x: from.x - 1,
            y: from.y
        }
    ];
    for (const [otherId, other] of waiting){
        const d = blockDiagnosis(s, otherId, other.goal);
        if (d.reason !== 'AGENT' || d.blockedBy !== personId) continue;
        const otherOccupied = Object.entries(l.positions).filter(([id, p])=>id !== personId && id !== otherId && p.tile).map(([, p])=>p.tile);
        const care = careClosedRects(s, otherId);
        for (const next of moves){
            if (reserved.has(k(next))) continue;
            if (l.config.doors.some((door)=>door.x === next.x && door.y === next.y)) continue;
            const own = localPath(s, personId, next);
            if (!own || own.length !== 2) continue;
            const peerGrid = grid(l.config, l.doors, [], [
                ...otherOccupied,
                next
            ], otherId);
            const peerBlocked = new Set(peerGrid.blocked);
            for (const r of care)for(let y = r.y; y < r.y + r.h; y++)for(let x = r.x; x < r.x + r.w; x++)peerBlocked.add(`${x},${y}`);
            if (findTilePath({
                ...peerGrid,
                blocked: peerBlocked
            }, other.tile, other.goal)) return next;
        }
    }
    return null;
}
export function nextLocalStep(s) {
    const task = s.queue[0];
    if (task?.kind !== 'LOCAL_STEP') fail('Missing local task');
    const l = s.localSpace, pos = l.positions[task.personId];
    let next = pos.tile, goal = pos.goal;
    const navVersion = l.config.houseProfile?.navigation?.schemaVersion;
    const nav = [
        1,
        2,
        3,
        4
    ].includes(navVersion);
    let diag = null;
    let outcome = 'WAIT_BLOCKED';
    if (!next || !goal || s.scheduler.agents[task.personId]?.transit) {
        goal = null;
        outcome = 'CANCELLED_TRANSIT';
    } else {
        const route = localPath(s, task.personId, goal);
        if (route && route.length > 1) {
            next = route[1];
            goal = {
                ...goal,
                blockedSteps: 0
            };
            outcome = next.x === goal.x && next.y === goal.y ? 'ARRIVED' : 'MOVED';
            if (outcome === 'ARRIVED') goal = null;
        } else if (route?.length === 1) {
            goal = null;
            outcome = 'ARRIVED';
        } else {
            const tries = goal.blockedSteps + 1;
            if (nav) {
                diag = blockDiagnosis(s, task.personId, goal);
                const retryLimit = navVersion >= 2 && diag.reason === 'AGENT' ? 8 : 5;
                const side = diag.reason === 'AGENT' && tries >= 2 && tries < retryLimit ? navVersion >= 2 ? routeAwareYield(s, task.personId, diag, goal) : sidestep(s, task.personId, diag) : null;
                if (side) {
                    next = side;
                    goal = {
                        ...goal,
                        blockedSteps: tries
                    };
                    outcome = 'MOVED';
                    diag = {
                        ...diag,
                        resolution: navVersion >= 2 ? 'YIELD_ROUTE_AWARE_V2' : 'YIELD_SIDESTEP'
                    };
                }
            }
            if (outcome !== 'MOVED') {
                if (tries >= (navVersion >= 2 && diag?.reason === 'AGENT' ? 8 : 5)) {
                    goal = null;
                    outcome = 'ABORT_BLOCKED';
                } else {
                    goal = {
                        ...goal,
                        blockedSteps: tries
                    };
                    outcome = 'WAIT_BLOCKED';
                }
            }
            if (diag && outcome !== 'MOVED') diag = {
                ...diag,
                resolution: outcome === 'ABORT_BLOCKED' ? 'GOAL_ABORTED' : 'RETRY'
            };
        }
    }
    const backoff = nav && outcome === 'WAIT_BLOCKED' ? Math.min(3, goal.blockedSteps) : 1;
    const follow = goal ? {
        id: s.scheduler.nextTaskId,
        at: task.at + backoff,
        priority: 1,
        personId: task.personId,
        kind: 'LOCAL_STEP'
    } : null;
    const enteredContextId = l.config.schemaVersion >= 4 && next ? contextAt(l.config, next) : null;
    return {
        type: 'LocalPositionAdvancedV2',
        actorId: null,
        affectedIds: [
            task.personId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: task.personId,
            taskId: task.id,
            at: task.at,
            tile: next ? {
                ...next
            } : null,
            goal,
            outcome,
            follow,
            ...diag ? {
                blocked: diag
            } : {},
            ...l.config.schemaVersion >= 4 ? {
                enteredContextId: enteredContextId === pos.contextId ? null : enteredContextId
            } : {}
        }
    };
}
export function applyLocalChange(s, type, p) {
    const l = s.localSpace;
    if (type === 'LocalGoalChosenV2') {
        s.simMinute = p.at;
        s.queue.shift();
        s.scheduler.processedTasks++;
        if (p.stepTask) {
            l.positions[p.personId].goal = {
                ...p.target,
                blockedSteps: 0
            };
            s.queue.push(p.stepTask);
        }
        s.queue.push(p.followPlan);
        s.scheduler.nextTaskId += p.stepTask ? 2 : 1;
        s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
    } else if (type === 'LocalWorldRouteRequestedV2') {
        l.positions[p.personId].goal = {
            ...p.to,
            blockedSteps: 0
        };
        s.queue.push(p.task);
        s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
        s.scheduler.nextTaskId++;
    } else if (type === 'LocalSearchRequestedV3') {
        l.positions[p.personId].goal = {
            ...p.to,
            blockedSteps: 0
        };
        l.perceptions[p.personId].search = {
            subjectId: p.subjectId,
            clueAt: p.clue.at,
            startedAt: p.at,
            destination: {
                ...p.to
            },
            status: 'EN_ROUTE'
        };
        s.queue.push(p.task);
        s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
        s.scheduler.nextTaskId++;
    } else if (type === 'LocalMoveRequestedV2') {
        l.positions[p.personId].goal = {
            ...p.to,
            blockedSteps: 0
        };
        s.queue.push(p.task);
        s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
        s.scheduler.nextTaskId++;
    } else if (type === 'LocalMoveInterruptedV1') {
        l.positions[p.personId].goal = null;
        s.queue = s.queue.filter((t)=>t.kind !== 'LOCAL_STEP' || t.personId !== p.personId);
    } else if (type === 'LocalDoorChangedV2') {
        l.doors[p.doorId] = p.open;
        doorWear(s, p.doorId);
    } else if (type === 'LocalPositionAdvancedV2') {
        if (l.navigationFailures) {
            const previous = l.positions[p.personId].goal;
            let failures = l.navigationFailures[p.personId].filter((f)=>f.expiresAt > p.at);
            if (p.outcome === 'ARRIVED' && previous) failures = failures.filter((f)=>k(f.target) !== k(previous));
            if (p.outcome === 'ABORT_BLOCKED' && previous && p.blocked?.reason) {
                failures = failures.filter((f)=>k(f.target) !== k(previous));
                failures.push({
                    target: {
                        x: previous.x,
                        y: previous.y
                    },
                    reason: p.blocked.reason,
                    at: p.at,
                    expiresAt: p.at + NAV_FAILURE_COOLDOWN_MINUTES
                });
                failures = failures.slice(-NAV_FAILURE_MAX_ENTRIES);
            }
            l.navigationFailures[p.personId] = failures;
        }
        if (s.homeRecovery && s.scheduler.agents[p.personId]) accrueDomainNeeds(s, p.personId, s.scheduler.agents[p.personId], p.at);
        s.simMinute = p.at;
        s.queue.shift();
        s.scheduler.processedTasks++;
        l.positions[p.personId].tile = p.tile;
        l.positions[p.personId].goal = p.goal;
        if (l.config.schemaVersion >= 6) {
            const search = l.perceptions?.[p.personId]?.search;
            if (search?.status === 'EN_ROUTE' && !p.goal) search.status = p.outcome === 'ARRIVED' ? 'REACHED_CLUE' : p.outcome === 'ABORT_BLOCKED' ? 'BLOCKED' : 'CANCELLED';
        }
        if (l.config.schemaVersion >= 4 && p.enteredContextId) {
            l.positions[p.personId].contextId = p.enteredContextId;
            s.people[p.personId].contextId = p.enteredContextId;
            s.scheduler.agents[p.personId].contextId = p.enteredContextId;
        }
        if (p.follow) {
            s.queue.push(p.follow);
            s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
            s.scheduler.nextTaskId++;
        }
    }
}
export function reconcileLocalTravel(before, s) {
    const l = s.localSpace;
    if (!l) return;
    for (const id of Object.keys(s.people).sort()){
        const pos = l.positions[id];
        const was = before.scheduler.agents[id]?.transit, now = s.scheduler.agents[id]?.transit;
        if (now) {
            pos.tile = null;
            pos.goal = null;
            s.queue = s.queue.filter((t)=>t.kind !== 'LOCAL_STEP' || t.personId !== id);
            continue;
        }
        if (was && !now) {
            const spawn = l.config.spawns.find((sp)=>sp.personId === id && sp.contextId === s.people[id].contextId) || l.config.spawns.find((sp)=>sp.personId === id);
            const zone = l.config.zones.find((z)=>z.contextId === s.people[id].contextId);
            if (!zone) throw new WorldError('LOCAL_SPACE_INVALID', 'Arrival context has no local zone');
            const target = spawn?.contextId === zone.contextId ? {
                x: spawn.x,
                y: spawn.y
            } : {
                x: zone.x + 1,
                y: zone.y + 1
            };
            const occupied = new Set(Object.entries(l.positions).filter(([who, x])=>who !== id && x.tile).map(([, x])=>k(x.tile)));
            const candidates = [];
            for(let y = zone.y; y < zone.y + zone.h; y++)for(let x = zone.x; x < zone.x + zone.w; x++)candidates.push({
                x,
                y
            });
            candidates.sort((a, b)=>Math.abs(a.x - target.x) + Math.abs(a.y - target.y) - (Math.abs(b.x - target.x) + Math.abs(b.y - target.y)) || a.y - b.y || a.x - b.x);
            const arrivalGrid = grid(l.config, l.doors);
            const selected = candidates.find((t)=>!occupied.has(k(t)) && tileIsOpen(arrivalGrid, t));
            if (!selected) throw new WorldError('LOCAL_SPACE_INVALID', 'No free arrival tile');
            pos.tile = selected;
            pos.goal = null;
            pos.contextId = zone.contextId;
        }
    }
}
function shortStudyOccupation(s, personId, at) {
    const pos = s.localSpace?.positions[personId];
    if (!pos?.tile) return false;
    const study = s.cognition?.intentLedger?.pending?.[personId];
    return !!(study?.kind === 'STUDY' && study.stage === 'ACTIVE' && [
        'STUDY_AT_OBJECT_V1',
        'STUDY_MINUTE_1_V1',
        'STUDY_MINUTE_2_V1'
    ].includes(study.reason ?? '') && at >= study.updatedAt && at - study.updatedAt <= 1 && pos.tile?.x === study.target?.x && pos.tile?.y === study.target?.y && !constructionBlock(s, personId));
}
function committedLocalTask(s, personId) {
    return s.localSpace?.config.autonomy?.taskContinuity === 1 && (!!gardenActorJob(s.garden, personId) || s.life?.schemaVersion === 2 && s.life.supply.task?.actorId === personId);
}
export function nextLocalPlan(s) {
    const task = s.queue[0];
    const l = s.localSpace;
    if (task?.kind !== 'LOCAL_PLAN' || !l || l.config.schemaVersion < 2 || !l.config.autonomy) fail('Missing local autonomy task');
    const space = l;
    const pos = space.positions[task.personId], agent = s.scheduler.agents[task.personId];
    const a = space.config.autonomy;
    const recentFailures = (space.navigationFailures?.[task.personId] ?? []).filter((f)=>f.expiresAt > task.at);
    const avoided = new Set(recentFailures.map((f)=>k(f.target)));
    const recoveryTrace = (selected, choice)=>{
        const last = recentFailures.at(-1);
        if (!last || choice === 'BUSY') return {};
        return {
            recovery: {
                decision: choice === 'MOVE' && selected && k(selected) !== k(last.target) ? 'TRY_ALTERNATIVE' : 'WAIT_OR_CONTINUE',
                failedTarget: {
                    ...last.target
                },
                blockedReason: last.reason,
                failedAt: last.at,
                expiresAt: last.expiresAt
            }
        };
    };
    let choice = 'NO_ROUTE';
    let reason = null;
    let target = null, landmarkId = null;
    const studying = shortStudyOccupation(s, task.personId, task.at);
    if (studying || s.garden?.cooking?.session?.actorId === task.personId || s.furnishings?.orders.some((o)=>o.use?.actorId === task.personId) || s.livelihood?.active?.actorId === task.personId || s.water?.task?.actorId === task.personId || workingOnWaterCatchment(s, task.personId) || !pos.tile || pos.goal || space.pending?.[task.personId] || agent?.transit || agent?.activity !== 'WAIT' || !!careActivity(s, task.personId) || hasOpenLocalContact(s, task.personId) || Object.values(s.officeWork?.leases ?? {}).some((lease)=>lease.personId === task.personId) || constructionOnDuty(s.construction?.project, task.personId) || workshopOnDuty(s, task.personId) || marketOnDuty(s.localMarket, task.personId, task.at)) choice = 'BUSY';
    else {
        const yieldTo = [
            3,
            4
        ].includes(space.config.houseProfile?.navigation?.schemaVersion) ? cooperativeIdleYield(s, task.personId) : null;
        if (yieldTo) {
            const followPlan = {
                id: s.scheduler.nextTaskId,
                at: task.at + a.intervalMinutes,
                priority: 4,
                personId: task.personId,
                kind: 'LOCAL_PLAN'
            };
            const stepTask = {
                id: s.scheduler.nextTaskId + 1,
                at: task.at + 1,
                priority: 1,
                personId: task.personId,
                kind: 'LOCAL_STEP'
            };
            return {
                type: 'LocalGoalChosenV2',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'PUBLIC',
                payload: {
                    personId: task.personId,
                    taskId: task.id,
                    at: task.at,
                    choice: 'MOVE',
                    reason: 'YIELD',
                    landmarkId: null,
                    target: yieldTo,
                    followPlan,
                    stepTask
                }
            };
        }
        let search;
        const routeTo = (target)=>(search ??= localPathSearch(s, task.personId))(target);
        const profile = s.personalities.profiles.find((p)=>p.personId === task.personId);
        const own = ownRecovery(s, task.personId);
        if (own && s.homeRecovery) {
            const bed = space.config.autonomy.landmarks.find((m)=>m.id === own.restLandmarkId);
            const isNight = inRestWindow(own, task.at);
            const untilBed = (own.restStartMinute - (task.at % 1440 + 1440) % 1440 + 1440) % 1440;
            const windingDown = untilBed > 0 && untilBed <= a.intervalMinutes;
            const recovering = atOwnRestPoint(s, task.personId) && agent.needs.energy < s.homeRecovery.resumeEnergyAt;
            if (isNight || windingDown || recovering || agent.needs.energy <= s.homeRecovery.seekEnergyBelow) {
                if (atOwnRestPoint(s, task.personId)) {
                    choice = 'STAY';
                    reason = 'REST';
                    landmarkId = bed.id;
                } else {
                    const options = [
                        {
                            x: bed.x,
                            y: bed.y
                        },
                        {
                            x: bed.x + 1,
                            y: bed.y
                        },
                        {
                            x: bed.x - 1,
                            y: bed.y
                        },
                        {
                            x: bed.x,
                            y: bed.y + 1
                        },
                        {
                            x: bed.x,
                            y: bed.y - 1
                        }
                    ].flatMap((tile)=>{
                        const path = routeTo(tile);
                        return path && path.length > 1 ? [
                            {
                                tile,
                                distance: path.length - 1
                            }
                        ] : [];
                    }).sort((a, b)=>a.distance - b.distance || a.tile.y - b.tile.y || a.tile.x - b.tile.x);
                    if (options.length) {
                        choice = 'MOVE';
                        reason = 'REST';
                        landmarkId = bed.id;
                        target = options[0].tile;
                    } else choice = 'NO_ROUTE';
                }
                const followPlan = {
                    id: s.scheduler.nextTaskId,
                    at: task.at + a.intervalMinutes,
                    priority: 4,
                    personId: task.personId,
                    kind: 'LOCAL_PLAN'
                };
                const stepTask = choice === 'MOVE' ? {
                    id: s.scheduler.nextTaskId + 1,
                    at: task.at + 1,
                    priority: 1,
                    personId: task.personId,
                    kind: 'LOCAL_STEP'
                } : null;
                return {
                    type: 'LocalGoalChosenV2',
                    actorId: null,
                    affectedIds: [
                        task.personId
                    ],
                    visibility: 'PUBLIC',
                    payload: {
                        personId: task.personId,
                        taskId: task.id,
                        at: task.at,
                        choice,
                        reason,
                        landmarkId,
                        target,
                        followPlan,
                        stepTask
                    }
                };
            }
        }
        if (committedLocalTask(s, task.personId)) {
            const followPlan = {
                id: s.scheduler.nextTaskId,
                at: task.at + a.intervalMinutes,
                priority: 4,
                personId: task.personId,
                kind: 'LOCAL_PLAN'
            };
            return {
                type: 'LocalGoalChosenV2',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'PUBLIC',
                payload: {
                    personId: task.personId,
                    taskId: task.id,
                    at: task.at,
                    choice: 'BUSY',
                    reason: null,
                    landmarkId: null,
                    target: null,
                    followPlan,
                    stepTask: null
                }
            };
        }
        if (space.config.schemaVersion >= 9 && s.homeRecovery && agent.needs.social <= 65 && agent.needs.energy >= 60) {
            const social = a.landmarks.filter((m)=>m.purpose === 'SOCIAL');
            const occupied = new Set(Object.entries(space.positions).filter(([id, p])=>id !== task.personId && p.tile).map(([, p])=>k(p.tile)));
            const reservedGoals = new Set(Object.entries(space.positions).filter(([id, p])=>id !== task.personId && p.goal).map(([, p])=>k(p.goal)));
            const gatheringGrid = grid(space.config, space.doors);
            const gathering = social.flatMap((m)=>{
                const tiles = [];
                for(let dy = -2; dy <= 2; dy++)for(let dx = -2; dx <= 2; dx++)if (Math.abs(dx) + Math.abs(dy) <= 2) tiles.push({
                    x: m.x + dx,
                    y: m.y + dy
                });
                return tiles.filter((t)=>contextAt(space.config, t) === m.contextId && !avoided.has(k(t)) && !occupied.has(k(t)) && !reservedGoals.has(k(t)) && tileIsOpen(gatheringGrid, t)).map((t)=>({
                        mark: m,
                        tile: t
                    }));
            });
            const here = gathering.find((g)=>Math.abs(g.tile.x - pos.tile.x) + Math.abs(g.tile.y - pos.tile.y) === 0);
            if (here) {
                choice = 'STAY';
                reason = 'SOCIAL';
                landmarkId = here.mark.id;
            } else {
                const candidates = gathering.sort((x, y)=>Math.abs(x.tile.x - pos.tile.x) + Math.abs(x.tile.y - pos.tile.y) - (Math.abs(y.tile.x - pos.tile.x) + Math.abs(y.tile.y - pos.tile.y)) || x.mark.id.localeCompare(y.mark.id) || x.tile.y - y.tile.y || x.tile.x - y.tile.x);
                const best = candidates.find((g)=>{
                    const path = routeTo(g.tile);
                    return !!path && path.length > 1;
                });
                if (best) {
                    choice = 'MOVE';
                    reason = 'SOCIAL';
                    landmarkId = best.mark.id;
                    target = best.tile;
                }
            }
            if (choice === 'MOVE' || choice === 'STAY') {
                const followPlan = {
                    id: s.scheduler.nextTaskId,
                    at: task.at + a.intervalMinutes,
                    priority: 4,
                    personId: task.personId,
                    kind: 'LOCAL_PLAN'
                };
                const stepTask = choice === 'MOVE' ? {
                    id: s.scheduler.nextTaskId + 1,
                    at: task.at + 1,
                    priority: 1,
                    personId: task.personId,
                    kind: 'LOCAL_STEP'
                } : null;
                return {
                    type: 'LocalGoalChosenV2',
                    actorId: null,
                    affectedIds: [
                        task.personId
                    ],
                    visibility: 'PUBLIC',
                    payload: {
                        personId: task.personId,
                        taskId: task.id,
                        at: task.at,
                        choice,
                        reason,
                        landmarkId,
                        target,
                        followPlan,
                        stepTask
                    }
                };
            }
        }
        const reserved = new Set(Object.entries(l.positions).filter(([id, p])=>id !== task.personId && p.goal).map(([, p])=>`${p.goal.x},${p.goal.y}`));
        const options = a.landmarks.filter((m)=>(space.config.schemaVersion >= 4 || m.contextId === pos.contextId) && !reserved.has(k(m)) && !avoided.has(k(m)) && (!s.homeRecovery || !s.homeRecovery.routines.some((r)=>r.restLandmarkId === m.id) || own?.restLandmarkId === m.id)).map((m)=>{
            const path = routeTo(m);
            const mood = space.config.schemaVersion >= 6 ? space.moods?.[task.personId] : null;
            const socialMood = mood ? Math.round(mood.valence / 4) : 0;
            const restMood = mood ? Math.round(-mood.valence / 4) : 0;
            const score = m.purpose === 'SOCIAL' ? 100 - agent.needs.social + (10 - (profile?.traits.quietPreference ?? 5)) * 2 + socialMood : m.purpose === 'REST' ? 100 - agent.needs.energy + agent.needs.stress + restMood : 8 + (profile?.traits.curiosity ?? 5) * 4;
            return {
                m,
                path,
                score: score - (path?.length ?? 999)
            };
        }).filter((o)=>o.path && (o.path.length > 1 || a.schemaVersion >= 2 && o.path.length === 1)).sort((a, b)=>b.score - a.score || a.m.id.localeCompare(b.m.id));
        const selected = options[0];
        if (selected) {
            choice = a.schemaVersion >= 2 && selected.path.length === 1 ? 'STAY' : 'MOVE';
            target = choice === 'MOVE' ? {
                x: selected.m.x,
                y: selected.m.y
            } : null;
            reason = selected.m.purpose;
            landmarkId = selected.m.id;
        } else if (a.landmarks.some((m)=>(space.config.schemaVersion >= 4 || m.contextId === pos.contextId) && m.x === pos.tile.x && m.y === pos.tile.y)) choice = 'STAY';
    }
    const followPlan = {
        id: s.scheduler.nextTaskId,
        at: task.at + a.intervalMinutes,
        priority: 4,
        personId: task.personId,
        kind: 'LOCAL_PLAN'
    };
    const stepTask = choice === 'MOVE' ? {
        id: s.scheduler.nextTaskId + 1,
        at: task.at + 1,
        priority: 1,
        personId: task.personId,
        kind: 'LOCAL_STEP'
    } : null;
    return {
        type: 'LocalGoalChosenV2',
        actorId: null,
        affectedIds: [
            task.personId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: task.personId,
            taskId: task.id,
            at: task.at,
            choice,
            reason,
            landmarkId,
            target,
            followPlan,
            stepTask,
            ...recoveryTrace(target, choice)
        }
    };
}
export function prepareSeamlessContextWalk(s, personId, toContextId) {
    const l = s.localSpace;
    if ((l?.config.schemaVersion ?? 0) < 4 || !l?.config.autonomy) fail('Seamless walking not available');
    const space = l;
    const pos = space.positions[personId];
    if (!pos?.tile || pos.goal || s.scheduler.agents[personId]?.transit || !s.scheduler.enabled) fail('Seamless actor is busy or unavailable');
    const occupied = new Set(Object.entries(space.positions).filter(([id, p])=>id !== personId && p.tile).map(([, p])=>k(p.tile)));
    const options = space.config.autonomy.landmarks.filter((m)=>m.contextId === toContextId && !occupied.has(k(m))).map((m)=>({
            m,
            route: localPath(s, personId, m)
        })).filter((o)=>o.route && o.route.length > 1).sort((a, b)=>a.route.length - b.route.length || a.m.id.localeCompare(b.m.id));
    const chosen = options[0];
    if (!chosen) fail('No walkable destination in target context');
    const task = {
        id: s.scheduler.nextTaskId,
        at: s.simMinute + 1,
        priority: 1,
        personId,
        kind: 'LOCAL_STEP'
    };
    return {
        type: 'LocalWorldRouteRequestedV2',
        actorId: personId,
        affectedIds: [
            personId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId,
            toContextId,
            to: {
                x: chosen.m.x,
                y: chosen.m.y
            },
            landmarkId: chosen.m.id,
            at: s.simMinute,
            task
        }
    };
}
export function prepareLocalExitRequest(s, personId, toContextId) {
    const l = s.localSpace;
    if (l?.config.schemaVersion !== 3 || !l.pending || l.pending[personId] || !l.positions[personId]?.tile) fail('Local exit request unavailable');
    const source = s.people[personId]?.contextId;
    if (!source || source === toContextId || !s.contexts[source]?.connections?.some((e)=>e.contextId === toContextId)) fail('No direct physical exit route');
    const task = {
        id: s.scheduler.nextTaskId,
        at: s.simMinute + 1,
        priority: 2,
        personId,
        kind: 'LOCAL_EXIT'
    };
    return {
        type: 'LocalExitRequestedV2',
        actorId: personId,
        affectedIds: [
            personId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId,
            toContextId,
            at: s.simMinute,
            source: 'MANUAL',
            destinationId: null,
            task
        }
    };
}
export function queuePendingLocalExit(s, personId, toContextId, source, destinationId) {
    const l = s.localSpace;
    if (l.config.schemaVersion !== 3 || !l.pending || l.pending[personId]) fail('Conflicting local exit request');
    if (!s.contexts[s.people[personId].contextId]?.connections?.some((e)=>e.contextId === toContextId)) fail('Missing physical link');
    l.pending[personId] = {
        toContextId,
        requestedAt: s.simMinute,
        waited: 0,
        source,
        destinationId
    };
    s.queue.push({
        id: s.scheduler.nextTaskId++,
        at: s.simMinute + 1,
        priority: 2,
        personId,
        kind: 'LOCAL_EXIT'
    });
    s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
}
export function nextLocalExit(s) {
    const task = s.queue[0];
    const l = s.localSpace;
    if (task?.kind !== 'LOCAL_EXIT' || l?.config.schemaVersion !== 3 || !l.pending) fail('Missing local exit checkpoint');
    const space = l;
    const pending = space.pending[task.personId], position = space.positions[task.personId];
    if (!pending || !position.tile || s.scheduler.agents[task.personId]?.transit) fail('Missing pending exit');
    const gate = space.config.exits.find((e)=>e.contextId === position.contextId);
    const atGate = position.tile.x === gate.x && position.tile.y === gate.y;
    let outcome;
    let nextStepTask = null;
    if (atGate && space.doors[gate.doorId]) outcome = 'DEPART';
    else if (pending.waited >= 19) outcome = 'ABORT_BLOCKED';
    else if (position.goal?.x === gate.x && position.goal.y === gate.y) outcome = 'APPROACH';
    else if (localPath(s, task.personId, {
        x: gate.x,
        y: gate.y
    })?.length) {
        outcome = 'APPROACH';
        nextStepTask = {
            id: s.scheduler.nextTaskId,
            at: task.at + 1,
            priority: 1,
            personId: task.personId,
            kind: 'LOCAL_STEP'
        };
    } else outcome = 'WAIT_BLOCKED';
    const gateOccupied = Object.entries(space.positions).some(([id, p])=>id !== task.personId && p.tile?.x === gate.x && p.tile?.y === gate.y);
    const reason = outcome === 'DEPART' ? 'EXIT_REACHED' : !space.doors[gate.doorId] ? 'CLOSED_DOOR' : gateOccupied ? 'EXIT_OCCUPIED' : outcome === 'ABORT_BLOCKED' ? 'RETRY_LIMIT' : 'ROUTE_IN_PROGRESS';
    const edge = s.contexts[position.contextId].connections.find((e)=>e.contextId === pending.toContextId);
    const nextExitTask = outcome === 'DEPART' || outcome === 'ABORT_BLOCKED' ? null : {
        id: s.scheduler.nextTaskId + (nextStepTask ? 1 : 0),
        at: task.at + 1,
        priority: 2,
        personId: task.personId,
        kind: 'LOCAL_EXIT'
    };
    return {
        type: 'LocalExitCheckedV2',
        actorId: null,
        affectedIds: [
            task.personId
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: task.personId,
            taskId: task.id,
            at: task.at,
            outcome,
            reason,
            toContextId: pending.toContextId,
            gate: {
                x: gate.x,
                y: gate.y,
                doorId: gate.doorId
            },
            arriveAt: outcome === 'DEPART' ? task.at + edge.minutes : null,
            nextStepTask,
            nextExitTask
        }
    };
}
export function applyLocalExitChange(s, type, p) {
    const l = s.localSpace;
    if (type === 'LocalExitRequestedV2') {
        queuePendingLocalExit(s, p.personId, p.toContextId, 'MANUAL', null);
        return;
    }
    const pending = l.pending[p.personId], pos = l.positions[p.personId];
    s.simMinute = p.at;
    s.queue.shift();
    s.scheduler.processedTasks++;
    if (p.outcome === 'DEPART') {
        const agent = s.scheduler.agents[p.personId];
        agent.activity = 'TRAVEL';
        agent.transit = {
            fromContextId: agent.contextId,
            toContextId: pending.toContextId,
            departAt: p.at,
            arriveAt: p.arriveAt
        };
        if (pending.source === 'SOCIAL' && s.socialVisits && pending.destinationId === pending.toContextId && s.socialVisits.config.venues.some((v)=>v.contextId === pending.destinationId)) {
            s.socialVisits.lastDepartures[p.personId] ??= {};
            s.socialVisits.lastDepartures[p.personId][pending.destinationId] = p.at;
        }
        s.queue.push({
            id: s.scheduler.nextTaskId++,
            at: p.arriveAt,
            priority: 0,
            personId: p.personId,
            kind: 'ARRIVE'
        });
        l.pending[p.personId] = null;
    } else if (p.outcome === 'ABORT_BLOCKED') {
        pos.goal = null;
        l.pending[p.personId] = null;
        s.queue = s.queue.filter((t)=>t.kind !== 'LOCAL_STEP' || t.personId !== p.personId);
    } else {
        pending.waited++;
        if (p.nextStepTask) {
            pos.goal = {
                x: p.gate.x,
                y: p.gate.y,
                blockedSteps: 0
            };
            s.queue = s.queue.filter((t)=>t.kind !== 'LOCAL_STEP' || t.personId !== p.personId);
            s.queue.push(p.nextStepTask);
            s.scheduler.nextTaskId++;
        }
        s.queue.push(p.nextExitTask);
        s.scheduler.nextTaskId++;
    }
    s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
}
export function ownLocalPerception(s, personId) {
    if (!Object.hasOwn(s.people, personId)) throw new WorldError('UNKNOWN_PERSON', 'Unknown NPC');
    return (s.localSpace?.config.schemaVersion ?? 0) >= 5 ? clone(s.localSpace.perceptions[personId]) : null;
}
export function ownPlaceHints(s, personId) {
    if (!Object.hasOwn(s.people, personId)) throw new WorldError('UNKNOWN_PERSON', 'Unknown NPC');
    const own = ownLocalPerception(s, personId);
    if (!own) return [];
    return Object.entries(own.lastSeen).map(([id, seen])=>{
        const ageMinutes = Math.max(0, s.simMinute - seen.at), currentlyVisible = own.visibleIds.includes(id) && own.lastAt === seen.at && s.simMinute === own.lastAt;
        const confidence = currentlyVisible ? 100 : Math.max(0, 90 - Math.floor(ageMinutes / 12));
        return {
            personId: id,
            lastSeenAt: seen.at,
            contextId: seen.contextId,
            tile: {
                ...seen.tile
            },
            ageMinutes,
            confidence,
            status: currentlyVisible ? 'CURRENTLY_VISIBLE' : confidence >= 35 ? 'RECENT_CLUE' : 'STALE_CLUE',
            source: 'DIRECT_SIGHT'
        };
    }).sort((a, b)=>a.personId.localeCompare(b.personId));
}
export function ownLocalMood(s, personId) {
    if (!Object.hasOwn(s.people, personId)) throw new WorldError('UNKNOWN_PERSON', 'Unknown NPC');
    return (s.localSpace?.config.schemaVersion ?? 0) >= 6 ? clone(s.localSpace.moods[personId]) : null;
}
const moodClamp = (x)=>Math.max(-100, Math.min(100, x));
function dayBias(seed, id, day) {
    let h = (2166136261 ^ seed ^ day) >>> 0;
    for(let i = 0; i < id.length; i++)h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
    return h % 37 - 18;
}
export function evaluateLocalMood(s, personId, at) {
    const prev = s.localSpace?.moods?.[personId];
    if (!prev) fail('Mood policy disabled');
    const n = s.scheduler.agents[personId].needs;
    const windowStart = prev.at ?? at - 12;
    const recent = Object.values(s.socialContacts?.records ?? {}).filter((r)=>(r.initiatorId === personId || r.recipientId === personId) && r.endedAt !== null && r.endedAt > windowStart && r.endedAt <= at && !!r.terminalEventId).sort((a, b)=>a.endedAt - b.endedAt || a.id.localeCompare(b.id)).slice(-6);
    const contact = recent.reduce((v, r)=>v + (r.status === 'COMPLETED' ? 15 : r.status === 'INTERRUPTED' ? -10 : r.status === 'EXPIRED' ? -8 : r.status === 'DECLINED' ? -13 : 0), 0);
    const terms = {
        energy: Math.round((n.energy - 50) / 3.3),
        stress: -Math.round(n.stress / 3.5),
        social: Math.round((n.social - 50) / 5),
        day: dayBias(s.personalities.generationSeed, personId, Math.floor(at / 1440)),
        contact: moodClamp(contact),
        momentum: Math.round(prev.valence * 0.55)
    };
    const valence = moodClamp(Math.round((terms.energy + terms.stress + terms.social + terms.day + terms.contact) * 0.45) + terms.momentum);
    const activation = Math.max(0, Math.min(100, Math.round(38 + n.stress * 0.38 + (100 - n.energy) * 0.18 + recent.length * 5)));
    return {
        at,
        valence,
        activation,
        terms,
        sourceEventIds: recent.map((r)=>r.terminalEventId)
    };
}
export function nextLocalSense(s) {
    const task = s.queue[0], l = s.localSpace;
    if (task?.kind !== 'LOCAL_SENSE' || (l?.config.schemaVersion ?? 0) < 5 || !l.perceptions || !l?.config.perception) fail('Missing scheduled perception task');
    const space = l;
    const policy = space.config.perception;
    const observer = space.positions[task.personId], actor = s.scheduler.agents[task.personId];
    const visible = observer.tile ? Object.entries(space.positions).filter(([id, pos])=>id !== task.personId && !!pos.tile && Math.abs(pos.tile.x - observer.tile.x) + Math.abs(pos.tile.y - observer.tile.y) <= policy.radiusTiles && directSight(s, observer.tile, pos.tile)).map(([id, pos])=>({
            personId: id,
            tile: {
                ...pos.tile
            },
            contextId: pos.contextId
        })).sort((a, b)=>a.personId.localeCompare(b.personId)) : [];
    const profile = s.personalities.profiles.find((p)=>p.personId === task.personId);
    const busy = committedLocalTask(s, task.personId) || (space.config.autonomy?.schemaVersion ?? 0) >= 2 && shortStudyOccupation(s, task.personId, task.at) || !observer.tile || !!observer.goal || !!space.pending?.[task.personId] || !!actor.transit || actor.activity !== 'WAIT' || recoveryProtected(s, task.personId, task.at) || hasOpenLocalContact(s, task.personId) || marketOnDuty(s.localMarket, task.personId, task.at);
    const mood = space.config.schemaVersion >= 6 ? evaluateLocalMood(s, task.personId, task.at) : null;
    const moodImpulse = mood ? mood.valence >= 25 ? 2 : mood.valence <= -20 ? -3 : 0 : 0;
    const interested = (profile?.traits.initiative ?? 0) + (profile?.traits.curiosity ?? 0) - (profile?.traits.quietPreference ?? 10) + moodImpulse >= 5 && actor.needs.social < 80;
    let choice = busy ? 'BUSY' : !visible.length ? 'NONE' : !interested ? 'IGNORE' : 'NO_ROUTE';
    let target = null, personId = null;
    if (choice === 'NO_ROUTE' && observer.tile) {
        const occupied = new Set(Object.entries(space.positions).filter(([id, p])=>id !== task.personId && p.tile).map(([, p])=>k(p.tile)));
        const reserved = new Set(Object.entries(space.positions).filter(([id, p])=>id !== task.personId && p.goal).map(([, p])=>k(p.goal)));
        const options = visible.flatMap((v)=>{
            const distance = Math.abs(v.tile.x - observer.tile.x) + Math.abs(v.tile.y - observer.tile.y);
            if (distance <= 2) return [];
            return [
                [
                    1,
                    0
                ],
                [
                    -1,
                    0
                ],
                [
                    0,
                    1
                ],
                [
                    0,
                    -1
                ]
            ].flatMap(([dx, dy])=>{
                const tile = {
                    x: v.tile.x + dx,
                    y: v.tile.y + dy
                };
                if (occupied.has(k(tile)) || reserved.has(k(tile))) return [];
                const route = localPath(s, task.personId, tile);
                return route && route.length > 1 ? [
                    {
                        id: v.personId,
                        tile,
                        steps: route.length - 1
                    }
                ] : [];
            });
        }).sort((a, b)=>a.steps - b.steps || a.id.localeCompare(b.id) || a.tile.y - b.tile.y || a.tile.x - b.tile.x);
        if (options.length) {
            choice = 'APPROACH';
            personId = options[0].id;
            target = options[0].tile;
        } else if (visible.every((v)=>Math.abs(v.tile.x - observer.tile.x) + Math.abs(v.tile.y - observer.tile.y) <= 2)) choice = 'IGNORE';
    }
    const followSenseTask = {
        id: s.scheduler.nextTaskId,
        at: task.at + policy.intervalMinutes,
        priority: 3,
        personId: task.personId,
        kind: 'LOCAL_SENSE'
    };
    const stepTask = target ? {
        id: s.scheduler.nextTaskId + 1,
        at: task.at + 1,
        priority: 1,
        personId: task.personId,
        kind: 'LOCAL_STEP'
    } : null;
    return {
        type: 'LocalPerceptionEvaluatedV2',
        actorId: null,
        affectedIds: [
            task.personId
        ],
        visibility: 'PRIVATE',
        payload: {
            personId: task.personId,
            taskId: task.id,
            at: task.at,
            visible,
            choice,
            approachPersonId: personId,
            target,
            followSenseTask,
            stepTask,
            source: 'DIRECT_LINE_OF_SIGHT',
            ...mood ? {
                mood
            } : {}
        }
    };
}
export function applyLocalSenseChange(s, p, eventId) {
    const l = s.localSpace;
    const own = l.perceptions[p.personId];
    if (s.homeRecovery && s.scheduler.agents[p.personId]) accrueDomainNeeds(s, p.personId, s.scheduler.agents[p.personId], p.at);
    s.simMinute = p.at;
    s.queue.shift();
    s.scheduler.processedTasks++;
    if (l.config.schemaVersion >= 6) l.moods[p.personId] = clone(p.mood);
    own.lastAt = p.at;
    own.visibleIds = p.visible.map((v)=>v.personId);
    for (const seen of p.visible)own.lastSeen[seen.personId] = {
        at: p.at,
        tile: seen.tile,
        contextId: seen.contextId,
        ...l.config.schemaVersion >= 8 ? {
            evidenceEventId: eventId
        } : {}
    };
    own.lastChoice = p.choice;
    own.lastTargetId = p.approachPersonId;
    if (p.stepTask) {
        l.positions[p.personId].goal = {
            ...p.target,
            blockedSteps: 0
        };
        s.queue.push(p.stepTask);
    }
    s.queue.push(p.followSenseTask);
    s.scheduler.nextTaskId += p.stepTask ? 2 : 1;
    s.queue.sort((a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id);
}
