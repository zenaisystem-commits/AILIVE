import type { Change, DomainEvent, EngineTask, WorldState } from './types.js';
export declare const HELP_IMPACT_EVENTS: Set<string>;
export declare const SUPPORT_MINUTES = 10;
export type HelpCase = {
    contractVersion: 1;
    caseId: string;
    requestId: string;
    requestEventId: string;
    ownerId: string;
    kind: 'EMOTIONAL_SUPPORT';
    needKey: 'stress';
    observedAt: number;
    observedStress: number;
    status: 'OPEN' | 'IN_SESSION' | 'CLOSED';
    startEventId?: string;
    completionEventId?: string;
    impactEventId?: string;
};
export type SupportSession = {
    contractVersion: 1;
    caseId: string;
    requestId: string;
    fulfillmentEventId: string;
    startedAt: number;
    endsAt: number;
    locationId: string;
    recipientId: string;
    performerId: string;
    taskId: number;
    status: 'ACTIVE' | 'COMPLETED' | 'INTERRUPTED';
    completionEventId?: string;
    outcomeModel?: 'ResourceSensitiveSupportV1';
};
export type SupportOutcomeQuality = 'RELIEF' | 'NO_MEASURABLE_RELIEF' | 'TAXING';
export type SupportOutcomeAssessment = {
    quality: SupportOutcomeQuality;
    reason: 'AVAILABLE_AND_RESOURCED' | 'LIMITED_RESOURCES' | 'OVEREXTENDED' | 'NO_IMMEDIATE_NEED';
    recipientStressDelta: number;
    performerEnergyDelta: number;
};
export type SupportFinishProof = {
    contractVersion: 1;
    caseId: string;
    taskId: number;
    at: number;
    completed: boolean;
    reason: 'COLOCATED' | 'INTERRUPTED';
    startEventId: string;
};
export declare function prepareSupportImpactsEnable(s: WorldState): Change;
/** Opt-in independent of the existing j.1c.1 stress impact contract. Existing sessions
 * retain the exact effect model they captured at start, even if enabled mid-session. */
export declare function prepareSupportOutcomesEnable(s: WorldState): Change;
/** A deterministic, deliberately modest heuristic. Quality is a modeled result,
 * NOT a claim about what either NPC said, meant or emotionally experienced. */
export declare function evaluateSupportOutcome(recipientStress: number, performerEnergy: number, performerStress: number): SupportOutcomeAssessment;
/** Always opened immediately after a genuinely autonomous, new request. */
export declare function prepareHelpCaseOpen(s: WorldState, requestId: string): Change | null;
/** The E1 proof is a prerequisite, not proof of a conversation. */
export declare function prepareSupportStart(s: WorldState, requestId: string): Change | null;
export declare function ongoingSession(s: WorldState, id: string, at: number): SupportSession | null;
export declare function expectedSupportFinish(s: WorldState, t: EngineTask): SupportFinishProof | null;
export declare function supportCompleteChange(s: WorldState, proof: SupportFinishProof): Change;
export declare function prepareHelpImpact(s: WorldState, caseId: string): Change | null;
/** The performed action and its costs are one atomic, replayable effect.
 * Nothing is written if the verified ten-minute interaction was interrupted. */
export declare function prepareSupportOutcome(s: WorldState, caseId: string): Change | null;
export declare function validateHelpImpactEvent(s: WorldState, e: DomainEvent): void;
export declare function applyHelpImpactEvent(s: WorldState, e: DomainEvent): void;
export declare function validateHelpImpactState(s: WorldState): void;
