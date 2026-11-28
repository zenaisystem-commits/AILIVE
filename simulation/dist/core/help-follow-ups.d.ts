import type { AgentRuntime, Change, DomainEvent, HelpRequest, WorldState } from './types.js';
export declare const FOLLOW_UP_EVENTS: Set<string>;
export type HelpFollowUp = {
    contractVersion: 1;
    originalRequestId: string;
    sourceMissedEventId: string;
    requestId: string;
    requestedAt: number;
    reason: string;
    requestedEventId: string;
};
export type FollowUpProposal = {
    contractVersion: 1;
    model: 'NeutralMissedHelpFollowUpV1';
    taskId: number;
    at: number;
    originalRequestId: string;
    sourceMissedEventId: string;
    reason: string;
    request: HelpRequest;
};
export declare function prepareFollowUpsEnable(s: WorldState): Change;
/** Candidate is read from an actual missed outcome, not inferred from old status alone.
 * This is a limited follow-up, never an automatic acceptance or instant resolution.
 */
export declare function planHelpFollowUp(s: WorldState, agent: AgentRuntime, at: number, taskId: number): FollowUpProposal | null;
export declare function helpFollowUpChange(s: WorldState, p: FollowUpProposal): Change;
export declare function validateFollowUpEvent(s: WorldState, e: DomainEvent): void;
export declare function applyFollowUpEvent(s: WorldState, e: DomainEvent): void;
export declare function validateFollowUpState(s: WorldState): void;
