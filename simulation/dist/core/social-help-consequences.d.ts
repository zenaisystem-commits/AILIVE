import type { Change, DomainEvent, EngineTask, WorldState } from './types.js';
export declare const HELP_CONSEQUENCE_EVENTS: Set<string>;
export type HelpFailureReason = 'REQUESTER_UNAVAILABLE' | 'HELPER_WORK_OR_SLEEP' | 'HELPER_ABSENT_UNEXPLAINED' | 'BOTH_PRESENT_NO_VERIFIED_HELP';
export type HelpMissedEvidence = {
    contractVersion: 1;
    requestId: string;
    scheduleEventId: string;
    at: number;
    senderId: string;
    helperId: string;
    locationId: string;
    reason: HelpFailureReason;
    requesterPresent: boolean;
    helperPresent: boolean;
};
export type HelpConsequence = {
    requestId: string;
    kind: 'DECLINED' | 'MISSED';
    sourceEventId: string;
    recordedAt: number;
    senderId: string;
    helperId: string;
    reason: 'EXPLICIT_REFUSAL' | HelpFailureReason;
    requesterPresent: boolean;
};
export declare function prepareHelpConsequencesEnable(s: WorldState): Change;
/** Evaluated at EXACTLY the end-of-window review task, not from an earlier guess. */
export declare function expectedMissedHelp(s: WorldState, t: EngineTask): HelpMissedEvidence | null;
export declare function missedHelpChange(s: WorldState, evidence: HelpMissedEvidence): Change;
/** The refusal itself is an event-backed fact; no secondary synthetic NPC action. */
export declare function applyDirectRefusal(s: WorldState, e: DomainEvent): void;
export declare function validateHelpConsequenceEvent(s: WorldState, e: DomainEvent): void;
export declare function applyHelpConsequenceEvent(s: WorldState, e: DomainEvent): void;
export declare function validateHelpConsequenceState(s: WorldState): void;
/** A refusal is a choice, not moral wrongdoing. Small temporary preference only.
 * Unexplained helper absence receives an even smaller hesitation if requester was present;
 * conflict/sleep/unknown requester absence never has a contact penalty.
 */
export declare function helpConsequencePreference(s: WorldState, ownerId: string, otherId: string, at: number): {
    points: number;
    sourceEventId: string | null;
};
