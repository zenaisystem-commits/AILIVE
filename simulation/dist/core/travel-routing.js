/** Canonical travel routing; extracted without changing rules. */
import { WorldError } from './types.js';
/** P0.3 runs without any provider, wall clock, I/O, or Math.random(). */
export const TRAVEL_PER_EDGE = 12;
export function route(state, from, to) {
    if (!state.locations[from] || !state.locations[to])
        throw new WorldError('UNKNOWN_LOCATION', 'Invalid route');
    if (from === to)
        return [from];
    const queue = [[from]];
    const visited = new Set([from]);
    while (queue.length) {
        const path = queue.shift();
        for (const id of [...state.locations[path[path.length - 1]].connections].sort()) {
            if (visited.has(id))
                continue;
            const next = [...path, id];
            if (id === to)
                return next;
            visited.add(id);
            queue.push(next);
        }
    }
    throw new WorldError('NO_ROUTE', `${from} cannot reach ${to}`);
}
export function travelMinutes(state, from, to) { return (route(state, from, to).length - 1) * TRAVEL_PER_EDGE; }
