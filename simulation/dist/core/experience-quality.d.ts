/** P1.6-A2-01D — conservative, read-only first-hand social outcome evidence.
 * This module does NOT update LearningState, decide contacts, or attribute an action
 * to one participant. `actorId` identifies the host-submitted action initiator,
 * not who offered support, caused a conflict, or broke a promise.
 */
import type { DomainEvent, WorldState } from './types.js';
export declare const QUALITY_SHADOW_RULE_VERSION: 1;
export type QualityOutcome = 'SUPPORT' | 'CONFLICT' | 'PROMISE_BROKEN';
export type QualityProvenance = 'HOST_CONFIRMED_SHARED_INTERACTION';
export interface QualityEvidence {
    ownerId: string;
    counterpartId: string;
    sourceEventId: string;
    memoryId: string;
    at: number;
    kind: QualityOutcome;
    hypothesisValue: number;
    provenance: QualityProvenance;
    attribution: 'SHARED_OUTCOME_NO_ACTOR_BLAME';
}
export interface QualitySummary {
    ownerId: string;
    counterpartId: string;
    observations: number;
    netHypothesisScore: number;
    at: number;
    evidenceIds: string[];
    kinds: Record<QualityOutcome, number>;
    attribution: 'SHARED_OUTCOME_NO_ACTOR_BLAME';
}
/** Hypothetical signed weights; not evidence of relative moral responsibility. */
export declare const QUALITY_HYPOTHESIS_VALUES: Readonly<Record<QualityOutcome, number>>;
/** After a committed/replayed event only. If its exact private memories cannot be
 * checked, the audit must fail closed rather than silently invent a signal. */
export declare function qualityEvidenceFromInteraction(state: WorldState, event: DomainEvent): QualityEvidence[];
/** A separate shadow ledger: no writes, no backfill, no implied event attribution. */
export declare function summarizeQualityEvidence(evidence: readonly QualityEvidence[], at: number): QualitySummary[];
