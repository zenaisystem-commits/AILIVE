/** Canonical local space geometry; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { LocalSpaceConfigV1 } from './domain-local-space.js';
import type { TilePoint, TileGrid } from './local-navigation.js';
export declare function grid(c: LocalSpaceConfigV1, doors: Record<string, boolean>, excludedContexts?: string[], occupied?: TilePoint[], personId?: string): TileGrid;
/** M3b opt-in: observation is grounded in direct, currently unobstructed sight.
 * Technical person IDs identify entities for replay; they do NOT imply the NPC
 * recognises a stranger, knows the other's intentions, or hears conversations. */
export declare function directSight(s: DomainStateV2, from: TilePoint, to: TilePoint): boolean;
