/** Canonical domain water state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
export declare function workingOnWaterCatchment(s: DomainStateV2, id: string): boolean;
export declare function waterStationPresent(s: DomainStateV2, id: string, t: {
    x: number;
    y: number;
}): boolean;
