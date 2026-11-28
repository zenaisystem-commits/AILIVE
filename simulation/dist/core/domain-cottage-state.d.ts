/** Canonical domain cottage state; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { FoodKind } from './domain-life.js';
export declare const COTTAGE_START_CENTS = 2400;
export declare const FOOD_BATCH = 4;
export declare const cottageMember: (s: DomainStateV2, id: string) => import("./domain-cottage.js").CottageHousehold | undefined;
export declare function cottageHouse(s: DomainStateV2): import("./domain-construction.js").BuiltStructureV1 | undefined;
export declare const cottageEscrow: (s: DomainStateV2, food: FoodKind) => 0 | 4;
