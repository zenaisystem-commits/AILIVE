import type { AgentRuntime, WorldState } from './types.js';
import type { Mood, NeedKey, UtilityEvaluation } from './intelligence-types.js';
export declare const NEEDS: NeedKey[];
export declare function validateTimezone(zone: string): void;
export declare function localTime(state: WorldState, id: string, at?: number): {
    day: string;
    minute: number;
};
export declare const inWindow: (minute: number, start: number, end: number) => boolean;
export declare function isSleepingTime(state: WorldState, id: string, at?: number): boolean;
/** Existing energy/social/stress remain authoritative; only missing satisfaction dimensions are added. */
export declare function advanceLifeNeeds(state: WorldState, agent: AgentRuntime, until: number): void;
export declare function moodAt(mood: Mood, at: number, decayMinutes: number): Mood;
export declare function evaluateLifeActivity(state: WorldState, agent: AgentRuntime, at: number, rand: number): UtilityEvaluation;
