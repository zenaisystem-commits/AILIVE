import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
export declare const WORK_HELP_COMMITMENT_EVENTS: Set<string>;
export type WorkCommitmentStatus = 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'UNWORKED';
export type WorkCommitmentReason = 'AVAILABLE' | 'STALE_ORDER' | 'CALENDAR' | 'TRAVEL' | 'ENERGY' | 'WINDOW';
export type WorkHelpCommitment = {
    contractVersion: 1;
    requestId: string;
    orderId: string;
    ownerId: string;
    helperId: string;
    locationId: string;
    startsAt: number;
    endsAt: number;
    decidedAt: number;
    status: WorkCommitmentStatus;
    reason: WorkCommitmentReason;
    closedAt?: number;
    closeReason?: 'ORDER_CLOSED' | 'WINDOW_ENDED' | 'CALENDAR_CONFLICT';
};
export type WorkHelpCommitmentsState = {
    contractVersion: 1;
    enabledByEventId: string;
    byRequest: Record<string, WorkHelpCommitment>;
};
export type WorkCommitmentDecision = {
    taskId: number;
    at: number;
    requestId: string;
    result: 'CONFIRMED' | 'REJECTED';
    reason: WorkCommitmentReason;
    reservation: WorkHelpCommitment;
};
export type WorkCommitmentClosure = {
    taskId: number;
    at: number;
    requestId: string;
    result: 'CANCELLED' | 'UNWORKED';
    reason: NonNullable<WorkHelpCommitment['closeReason']>;
};
export declare function prepareWorkHelpCommitmentsEnable(s: WorldState): Change;
/** Commit is decided by the OWNER one scheduler tick after helper willingness.
 * Calendars and both routes are checked again against the current world state.
 */
export declare function planWorkCommitment(s: WorldState, agent: AgentRuntime, at: number, taskId: number, requestId?: string): WorkCommitmentDecision | null;
/** Explicitly release the booking. If time passes with no ACAS-5d session,
 * record UNWORKED rather than presenting agreement as completed cooperation.
 */
export declare function planWorkCommitmentClosures(s: WorldState, at: number, taskId: number): WorkCommitmentClosure[];
export declare function workCommitmentChanges(s: WorldState, decision: WorkCommitmentDecision | null, closures: WorkCommitmentClosure[]): Change[];
/** All NPC booking and release events must share the exact scheduler proof.
 * A separate host enable action never grants player or delegated authorization.
 */
export declare function validateWorkCommitmentEvent(s: WorldState, e: DomainEvent): void;
export declare function applyWorkCommitmentEvent(s: WorldState, e: DomainEvent): void;
export declare function validateWorkCommitmentState(s: WorldState): void;
