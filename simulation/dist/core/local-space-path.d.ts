/** Canonical local space path; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { TilePoint } from './local-navigation.js';
/** A route searcher is scoped to one synchronous, read-only planning decision. */
export declare function localPathSearch(s: DomainStateV2, personId: string): (to: TilePoint) => TilePoint[] | null;
export declare function localPath(s: DomainStateV2, personId: string, to: TilePoint): TilePoint[] | null;
