import { tileIsOpen } from './local-navigation.js';
const k = (p) => `${p.x},${p.y}`;
export function grid(c, doors, excludedContexts = [], occupied = [], personId) {
    const blocked = new Set(c.blocked.map(k));
    for (const door of c.doors)
        if (!doors[door.id])
            blocked.add(k(door));
    for (const contextId of excludedContexts)
        for (const z of c.zones.filter(z => z.contextId === contextId))
            for (let y = z.y; y < z.y + z.h; y++)
                for (let x = z.x; x < z.x + z.w; x++)
                    blocked.add(`${x},${y}`);
    for (const p of occupied)
        blocked.add(k(p));
    // Same authoritative path grid for user requests, scheduled motion and social AI.
    // A closed private room is inaccessible to anyone but its registered resident.
    if (personId && c.privateRooms)
        for (const room of c.privateRooms)
            if (room.personId !== personId)
                for (let y = room.y; y < room.y + room.h; y++)
                    for (let x = room.x; x < room.x + room.w; x++)
                        blocked.add(`${x},${y}`);
    return { width: c.width, height: c.height, blocked };
}
/** M3b opt-in: observation is grounded in direct, currently unobstructed sight.
 * Technical person IDs identify entities for replay; they do NOT imply the NPC
 * recognises a stranger, knows the other's intentions, or hears conversations. */
export function directSight(s, from, to) {
    const l = s.localSpace, visibilityGrid = grid(l.config, l.doors);
    // Supercover grid-ray: conservative at corners, where both side tiles
    // must be open. Closed doors and solid walls always occlude the target.
    let x = from.x, y = from.y, ix = 0, iy = 0;
    const nx = Math.abs(to.x - from.x), ny = Math.abs(to.y - from.y);
    const sx = to.x >= from.x ? 1 : -1, sy = to.y >= from.y ? 1 : -1;
    while (ix < nx || iy < ny) {
        const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx;
        if (decision === 0) {
            if (!tileIsOpen(visibilityGrid, { x: x + sx, y }) || !tileIsOpen(visibilityGrid, { x, y: y + sy }))
                return false;
            x += sx;
            y += sy;
            ix++;
            iy++;
        }
        else if (decision < 0) {
            x += sx;
            ix++;
        }
        else {
            y += sy;
            iy++;
        }
        if (!tileIsOpen(visibilityGrid, { x, y }))
            return false;
    }
    return true;
}
