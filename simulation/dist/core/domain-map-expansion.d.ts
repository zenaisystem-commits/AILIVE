import type { DomainStateV2 } from './domain-v2.js';
import type { LocalSpaceConfigV1 } from './domain-local-space.js';
import type { TilePoint } from './local-navigation.js';
import type { Change } from './types.js';
export interface MapBoundsExpansion {
    width: number;
    height: number;
    contextId: string;
    passages: TilePoint[];
}
export type MapExpansionAction = MapBoundsExpansion & {
    type: 'MAP_EXPAND';
    actorId: 'world';
};
export declare function prepareMapExpansion(s: DomainStateV2, a: MapExpansionAction, legacy?: boolean): Change;
export declare function applyMapExpansion(config: LocalSpaceConfigV1, expansion: MapBoundsExpansion, sealFrontier?: boolean): void;
