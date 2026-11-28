/** WGC-2 / A0-A1: canonical, opt-in object placement and collision publication.
 * Does not change historic seeds. The first published move carries a verified
 * inventory of fixed and movable collision cells and bootstraps the registry
 * atomically in the SAME SDK event as the relocation.
 * No generic world-building powers or untrusted executable scripts.
 */
import { clone } from './canonical.js';
import { findTilePath } from './local-navigation.js';
import { WorldError } from './types.js';
const fail = (code) => { throw new WorldError(code, code); };
const integer = (n, min, max) => Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const keys = (v, allowed) => !!v && typeof v === 'object' && !Array.isArray(v) &&
    Object.keys(v).every(k => allowed.includes(k)) && Object.keys(v).length === allowed.length;
const point = (p, w, h) => keys(p, ['x', 'y']) &&
    integer(p.x, 0, w - 1) && integer(p.y, 0, h - 1);
const key = (p) => `${p.x},${p.y}`;
const sorted = (a, b) => a.y - b.y || a.x - b.x;
const posInZone = (s, p) => s.localSpace.config.zones.some(z => p.x >= z.x && p.x < z.x + z.w && p.y >= z.y && p.y < z.y + z.h);
const same = (a, b) => a.x === b.x && a.y === b.y;
function validCatalog(s, c) {
    const config = s.localSpace?.config;
    if (!config)
        throw new WorldError('GEOMETRY_CATALOG_INVALID', 'No local geometry');
    if (config.schemaVersion !== 9 || !keys(c, ['schemaVersion', 'profileId', 'width', 'height', 'fixed', 'objects', ...(Object.hasOwn(c, 'revision') ? ['revision'] : [])]) ||
        c.schemaVersion !== 1 || c.profileId !== 'architecture-office-00' || c.width !== config.width || c.height !== config.height ||
        !Array.isArray(c.fixed) || !Array.isArray(c.objects) || c.fixed.length > 4096 || c.objects.length < 1 || c.objects.length > 128)
        fail('GEOMETRY_CATALOG_INVALID');
    const all = new Set(), ids = new Set();
    for (const p of c.fixed) {
        if (!point(p, c.width, c.height) || all.has(key(p)))
            fail('GEOMETRY_FIXED_INVALID');
        all.add(key(p));
    }
    for (const o of c.objects) {
        if (!keys(o, ['id', 'kind', 'x', 'y']) || !/^[a-z][a-z0-9-]{0,63}$/.test(o.id) || o.kind !== 'DESK' ||
            !point({ x: o.x, y: o.y }, c.width, c.height) || ids.has(o.id) || all.has(key(o)))
            fail('GEOMETRY_OBJECT_INVALID');
        ids.add(o.id);
        all.add(key(o));
    }
    const actual = new Set(config.blocked.map(key));
    if (all.size !== actual.size || [...actual].some(k => !all.has(k)))
        fail('GEOMETRY_BASE_MISMATCH');
    // The classification of fixed obstacles is supplied only by the trusted host.
    // Nothing in the published command can delete or relocate fixed geometry.
    const protectedCells = [...config.doors, ...config.spawns, ...config.autonomy.landmarks];
    for (const p of protectedCells)
        if (all.has(key(p)))
            fail('GEOMETRY_PROTECTED_ANCHOR');
}
export function validateWorldGeometry(s) {
    const g = s.worldGeometry;
    if (!g)
        return;
    if (!keys(g, ['schemaVersion', 'profileId', 'width', 'height', 'fixed', 'objects', 'revision']) ||
        !integer(g.revision, 1, 1000000))
        fail('GEOMETRY_STATE_INVALID');
    validCatalog(s, g);
}
export function prepareWorldGeometryMove(s, a) {
    const local = s.localSpace;
    if (!local)
        throw new WorldError('GEOMETRY_MOVE_INVALID', 'No local geometry');
    if (a.actorId !== 'world' || !keys(a, ['type', 'actorId', 'objectId', 'to', 'expectedRevision', ...(a.catalog ? ['catalog'] : [])]) ||
        local.config.schemaVersion !== 9 || !integer(a.expectedRevision, 0, 1000000) ||
        !point(a.to, local.config.width, local.config.height) ||
        typeof a.objectId !== 'string')
        fail('GEOMETRY_MOVE_INVALID');
    const previous = s.worldGeometry;
    if (previous && a.catalog !== undefined)
        fail('GEOMETRY_CATALOG_ALREADY_REGISTERED');
    if (!previous && !a.catalog)
        fail('GEOMETRY_CATALOG_REQUIRED');
    const c = previous ?? a.catalog;
    validCatalog(s, c);
    const revision = previous?.revision ?? 0;
    if (revision !== a.expectedRevision)
        fail('GEOMETRY_STALE_REVISION');
    const obj = c.objects.find(o => o.id === a.objectId);
    if (!obj)
        throw new WorldError('GEOMETRY_UNKNOWN_OBJECT', 'Unknown geometry object');
    const from = { x: obj.x, y: obj.y }, to = a.to;
    if (same(from, to))
        fail('GEOMETRY_NOOP');
    const blocked = new Set(local.config.blocked.map(key));
    if (!blocked.has(key(from)) || blocked.has(key(to)))
        fail('GEOMETRY_TARGET_BLOCKED');
    if (!posInZone(s, to))
        fail('GEOMETRY_TARGET_UNZONED');
    if (local.config.doors.some(d => same(d, to)) || local.config.spawns.some(p => same(p, to)) ||
        (local.config.autonomy?.landmarks ?? []).some(p => same(p, to)))
        fail('GEOMETRY_TARGET_PROTECTED');
    if (Object.values(local.positions).some(p => p.tile && same(p.tile, to) || p.goal && same(p.goal, to)))
        fail('GEOMETRY_TARGET_OCCUPIED');
    const workPoints = (local.config.autonomy?.landmarks ?? []).filter(p => Object.values(s.officeWork?.leases ?? {}).some(l => l.stationId === p.id));
    if (workPoints.some(p => Math.max(Math.abs(p.x - from.x), Math.abs(p.y - from.y)) <= 1 ||
        Math.max(Math.abs(p.x - to.x), Math.abs(p.y - to.y)) <= 1))
        fail('GEOMETRY_ACTIVE_WORKSTATION');
    blocked.delete(key(from));
    blocked.add(key(to));
    const gr = { width: local.config.width, height: local.config.height, blocked };
    const reference = local.config.spawns[0];
    const mustReach = [...local.config.spawns, ...(local.config.autonomy?.landmarks ?? [])];
    for (const p of mustReach) {
        if (blocked.has(key(p)) || !findTilePath(gr, reference, p))
            fail('GEOMETRY_ACCESS_LOST');
    }
    for (const p of Object.values(local.positions))
        if (p.tile && p.goal && !findTilePath(gr, p.tile, p.goal))
            fail('GEOMETRY_GOAL_BLOCKED');
    return { type: 'WorldGeometryObjectMovedV1', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: {
            schemaVersion: 1, objectId: a.objectId, from, to, expectedRevision: revision,
            ...(previous ? {} : { catalog: clone(c) })
        } };
}
export function applyWorldGeometryMove(s, p) {
    if (!s.worldGeometry) {
        s.worldGeometry = { ...clone(p.catalog), revision: 0 };
    }
    const g = s.worldGeometry;
    const o = g.objects.find(o => o.id === p.objectId);
    o.x = p.to.x;
    o.y = p.to.y;
    g.revision++;
    const local = s.localSpace;
    local.config.blocked = local.config.blocked.filter(b => !same(b, p.from));
    local.config.blocked.push(clone(p.to));
    local.config.blocked.sort(sorted);
}
