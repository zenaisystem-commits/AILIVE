/** Canonical domain life needs; extracted without changing rules. */
import type { DomainStateV2 } from './domain-v2.js';
import type { LifeResident } from './domain-life.js';
export declare const clamp: (n: number) => number;
export declare const HUNGER_POINT_MINUTES = 30;
export declare function hungerAt(r: LifeResident, minute: number): number;
export declare function lifeHunger(s: DomainStateV2, id: string): number | null;
