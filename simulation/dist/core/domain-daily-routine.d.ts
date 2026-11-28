/** Versioned model-clock phase detection; no performed-work or sleep claim. */
import type { DomainStateV2 } from './domain-v2.js';
export interface DailyRoutineV2 {
    personId: string;
    homeContextId: string;
    workContextId?: string;
    workDays?: number[];
    workStartMinute?: number;
    workEndMinute?: number;
    restStartMinute: number;
    restEndMinute: number;
}
export type RoutinePhaseV2 = 'REST' | 'WORK' | 'FREE';
export declare const clockMinute: (at: number) => number;
export declare function dailyPhase(r: DailyRoutineV2, at: number): RoutinePhaseV2;
export declare function routineFor(s: DomainStateV2, actorId: string): DailyRoutineV2 | null;
export declare function untilProtected(r: DailyRoutineV2, at: number): number;
