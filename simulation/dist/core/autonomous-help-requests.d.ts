import type { AgentRuntime, Change, DomainEvent, HelpRequest, WorldState } from './types.js';
export declare const AUTONOMOUS_REQUEST_EVENTS: Set<string>;
export type HelpProposal = {
    contractVersion: 1;
    model: 'StressOverloadHelpRequestV1';
    taskId: number;
    at: number;
    observedStress: number;
    request: HelpRequest;
};
export declare function prepareAutonomousHelpRequestsEnable(s: WorldState): Change;
/** Read-only. Uses one real need, eligible directed ties and future calendar/route checks.
 * Its results are re-derived in replay validation, never accepted from an NPC prompt.
 */
export declare function planAutonomousHelpRequest(s: WorldState, agent: AgentRuntime, at: number, taskId: number): HelpProposal | null;
export declare function autonomousRequestChange(s: WorldState, proposal: HelpProposal): Change;
export declare function validateAutonomousRequestEvent(s: WorldState, e: DomainEvent): void;
export declare function applyAutonomousRequestEvent(s: WorldState, e: DomainEvent): void;
export declare function validateAutonomousRequestState(s: WorldState): void;
