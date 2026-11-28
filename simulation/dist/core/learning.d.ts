import type { EncounterAppraisal } from './appraisal.js';
import type { Change, DomainEvent, WorldState } from './types.js';
/** P0.8b: explicitly enabled, replayable, first-hand *passive* expectations and contact habit. */
export declare const LEARNING_SCHEMA_VERSION: 1;
export declare const LEARNING_RULE_VERSION: 1;
export declare const LEARNING_EVIDENCE_LIMIT: 8;
export declare const LEARNING_COUNTERPART_LIMIT: 16;
export declare const LEARNING_MIN_OBSERVATIONS: 3;
/** Read-time fading: each complete week reduces magnitude by at least one point.
 * Does not generate events, negative experiences, or mutate the world during idle time. */
export declare function fadedScore(score: number, lastAt: number, at: number): number;
export interface LearnedExpectation {
    counterpartId: string;
    observations: number;
    score: number;
    lastAt: number;
    lastEventId: string;
    evidenceIds: string[];
}
export interface LearnedContactHabit {
    observations: number;
    tendency: number;
    warmupSum: number;
    lastAt: number | null;
    lastEventId: string | null;
    evidenceIds: string[];
}
export interface NpcLearning {
    expectations: Record<string, LearnedExpectation>;
    contactHabit: LearnedContactHabit;
}
export interface LearningState {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    byNpc: Record<string, NpcLearning>;
}
export declare function prepareLearningEnable(state: WorldState): Change;
export declare function initialLearningState(state: WorldState, eventId: string): LearningState;
/** Pure transition for one verified, newly committed appraisal.
 * Existing baseline traits, relationship scores, needs, RNG and decisions are never read or changed. */
export declare function learnFromAppraisal(npc: NpcLearning, a: EncounterAppraisal): void;
/** Reducer-only. Called *after* P0.8a recorded both participants of a verified encounter. */
export declare function recordEncounterLearning(state: WorldState, event: DomainEvent): void;
/** Developer-only projection. Current scores fade at the requested simulation time, without persisting a new experience. */
export declare function learningDebugView(state: WorldState, personId: string): {
    schemaVersion: number;
    ruleVersion: number;
    personId: string;
    at: number;
    expectations: {
        [k: string]: {
            effectiveScore: number;
            established: boolean;
            counterpartId: string;
            observations: number;
            score: number;
            lastAt: number;
            lastEventId: string;
            evidenceIds: string[];
        };
    };
    contactHabit: {
        effectiveTendency: number;
        established: boolean;
        observations: number;
        tendency: number;
        warmupSum: number;
        lastAt: number | null;
        lastEventId: string | null;
        evidenceIds: string[];
    };
};
export declare function validateLearningState(state: WorldState): void;
