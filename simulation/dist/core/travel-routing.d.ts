import type { WorldState } from './types.js';
/** P0.3 runs without any provider, wall clock, I/O, or Math.random(). */
export declare const TRAVEL_PER_EDGE = 12;
export declare function route(state: WorldState, from: string, to: string): string[];
export declare function travelMinutes(state: WorldState, from: string, to: string): number;
