/** Scheduler initial needs v2.
 *
 * No array index, enumeration order, global RNG or mutable person data may
 * affect another agent's starting state. The identity is deliberately the
 * *canonical person ID*, not a display name. An ID change can change that
 * one person's starting needs, but cannot affect anyone else.
 *
 * v1 snapshots remain valid: historical SchedulerInitialized events already
 * carry the complete scheduler (including each agent's actual needs).
 */
export const INITIAL_NEEDS_VERSION = 2 as const;

function stableHash(input: string): number {
  // FNV-1a over UTF-16 code units. JS-defined arithmetic and traversal make
  // this repeatable on Node, browsers and every supported platform.
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash = Math.imul(hash ^ input.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

function bounded(personId: string, dimension: string, min: number, max: number): number {
  return min + stableHash(`${dimension}\u0000${personId}`) % (max - min + 1);
}

/** Read-only pure function; used only for new scheduler initialization. */
export function initialNeedsV2(personId: string): {energy: number; social: number; stress: number} {
  if (typeof personId !== 'string' || personId.length === 0) {
    throw new TypeError('Canonical person ID is required');
  }
  return {
    energy: bounded(personId, 'energy', 64, 90),
    social: bounded(personId, 'social', 32, 82),
    stress: bounded(personId, 'stress', 18, 50)
  };
}
