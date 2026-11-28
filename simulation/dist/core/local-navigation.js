const key = (p) => `${p.x},${p.y}`;
const integer = (v) => Number.isSafeInteger(v);
const moves = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function tileIsOpen(grid, p) {
    return integer(p.x) && integer(p.y) && p.x >= 0 && p.x < grid.width && p.y >= 0 && p.y < grid.height && !grid.blocked.has(key(p));
}
// Only coordinate strings are reused across searches. The blocked set is
// checked afresh for each path, including current doors and occupancies.
let lastGridSize = '', lastTileKeys = [];
export function findTilePath(grid, from, to) {
    if (!tileIsOpen(grid, from) || !tileIsOpen(grid, to))
        return null;
    const { width, height, blocked } = grid;
    if (!integer(width) || !integer(height) || width > 128 || height > 128)
        return findLargeTilePath(grid, from, to);
    const size = `${width},${height}`, cellCount = width * height;
    if (lastGridSize !== size) {
        lastGridSize = size;
        lastTileKeys = Array.from({ length: cellCount }, (_, i) => `${i % width},${Math.floor(i / width)}`);
    }
    const tileKeys = lastTileKeys;
    const start = from.y * width + from.x, target = to.y * width + to.x;
    const parents = new Int16Array(cellCount).fill(-2);
    const queue = new Int16Array(cellCount);
    parents[start] = -1;
    queue[0] = start;
    let length = 1;
    // Preserve the fixed neighbor order of the original shortest-path search.
    for (let i = 0; i < length; i++) {
        const here = queue[i], x = here % width, y = Math.floor(here / width);
        if (here === target) {
            const path = [];
            for (let at = target; at !== -1; at = parents[at])
                path.push({ x: at % width, y: Math.floor(at / width) });
            return path.reverse();
        }
        for (const [dx, dy] of moves) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height)
                continue;
            const next = ny * width + nx;
            if (parents[next] !== -2 || blocked.has(tileKeys[next]))
                continue;
            parents[next] = here;
            queue[length++] = next;
        }
    }
    return null;
}
function findLargeTilePath(grid, from, to) {
    const start = key(from), target = key(to), queue = [{ ...from }], parents = new Map([[start, null]]);
    for (let i = 0; i < queue.length; i++) {
        const here = queue[i], hereKey = key(here);
        if (hereKey === target) {
            const path = [];
            let current = target;
            while (current !== null) {
                const [x, y] = current.split(',').map(Number);
                path.push({ x, y });
                current = parents.get(current) ?? null;
            }
            return path.reverse();
        }
        for (const [dx, dy] of moves) {
            const next = { x: here.x + dx, y: here.y + dy }, k = key(next);
            if (!tileIsOpen(grid, next) || parents.has(k))
                continue;
            parents.set(k, hereKey);
            queue.push(next);
        }
    }
    return null;
}
export function sampleTilePath(path, ratio) {
    if (path.length === 0 || !Number.isFinite(ratio))
        return null;
    const index = Math.max(0, Math.min(path.length - 1, Math.floor(Math.max(0, Math.min(1, ratio)) * (path.length - 1) + 1e-9)));
    return { ...path[index] };
}
/** Assign stable, non-overlapping positions in ID order; this is an observer
 * read-model collision projection, NOT an authoritative movement command. */
export function separateProjectedPositions(grid, agents) {
    const result = Object.create(null), reserved = new Set();
    for (const agent of [...agents].sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
        if (!tileIsOpen(grid, agent.desired))
            throw new Error(`INVALID_DESIRED_TILE:${agent.id}`);
        const q = [agent.desired], seen = new Set([key(agent.desired)]);
        let placed;
        for (let i = 0; i < q.length; i++) {
            const p = q[i], k = key(p);
            if (!reserved.has(k)) {
                placed = p;
                break;
            }
            for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                const n = { x: p.x + dx, y: p.y + dy }, nk = key(n);
                if (tileIsOpen(grid, n) && !seen.has(nk)) {
                    seen.add(nk);
                    q.push(n);
                }
            }
        }
        if (!placed)
            throw new Error(`NO_LOCAL_SPACE:${agent.id}`);
        reserved.add(key(placed));
        result[agent.id] = { ...placed };
    }
    return result;
}
