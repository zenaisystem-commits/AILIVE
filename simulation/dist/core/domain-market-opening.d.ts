/** Canonical domain market opening; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
export declare function openBuildingMarket(s: DomainStateV2, building: {
    id: string;
    blueprintId: string;
    footprint: {
        x: number;
        y: number;
    };
}): void;
