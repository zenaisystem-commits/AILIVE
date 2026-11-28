/** P1.0 developmental plasticity: an evidence-linked behavioral overlay, never a
 * rewrite of a seed trait or an LLM-authored personality. All times are sim minutes.
 */
import type { WorldState } from './types.js';
export interface Development {
    ownerId: string;
    withdrawal: number;
    baselineInitiativeDelta: number;
    updatedAt: number;
    negativeDays: number[];
    positiveDays: number[];
    negativeMilestone: number;
    positiveMilestone: number;
    negativeCount: number;
    positiveCount: number;
    evidenceIds: string[];
}
export interface AdaptationState {
    schemaVersion: 1;
    byNpc: Record<string, Development>;
}
export declare function initialAdaptation(): AdaptationState;
export declare function developmentAt(record: Development, at: number): Development;
/** Exactly one significant valenced experience per person/day counts toward
 * a durable change. Repeated insults, chatter and inferred gossip are inert.
 * Persistent effects require five distinct negative or supportive days in 60d.
 */
export declare function recordDevelopment(state: WorldState, ownerId: string, sourceEventId: string, valence: 'NEGATIVE' | 'SUPPORT'): void;
export declare function behavioralDisposition(state: WorldState, id: string, at?: number): {
    withdrawal: number;
    initiativeOffset: number;
    baselineInitiativeDelta: number;
    phase: 'BASELINE' | 'RECOVERING' | 'WITHDRAWN';
};
export declare function validateAdaptation(state: WorldState): void;
