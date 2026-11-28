import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
export declare const WORK_HELP_EVENTS: Set<string>;
export type WorkHelpRequestV1 = {
    contractVersion: 1;
    id: string;
    orderId: string;
    ownerId: string;
    helperId: string;
    locationId: string;
    startsAt: number;
    endsAt: number;
    expiresAt: number;
    requestedAt: number;
    evidence: {
        model: 'ACAS5B_LOW_SLACK_V1';
        remainingMinutes: number;
        optimisticAvailableMinutes: number;
        slackMinutes: number;
    };
    status: 'PENDING' | 'WILLING' | 'DECLINED' | 'EXPIRED' | 'LAPSED';
    respondedAt?: number;
    responseReason?: 'AVAILABLE' | 'CALENDAR' | 'RELATIONSHIP' | 'ENERGY' | 'TRAVEL' | 'WINDOW';
};
export type WorkHelpRequestsV1State = {
    contractVersion: 1;
    enabledByEventId: string;
    byOrder: Record<string, WorkHelpRequestV1>;
};
export type WorkHelpProposalV1 = {
    taskId: number;
    at: number;
    request: WorkHelpRequestV1;
};
export type WorkHelpResponseV1 = {
    taskId: number;
    at: number;
    requestId: string;
    helperId: string;
    response: 'WILLING' | 'DECLINED';
    reason: NonNullable<WorkHelpRequestV1['responseReason']>;
};
export type WorkHelpExpirationV1 = {
    taskId: number;
    at: number;
    requestId: string;
};
/** A travelling NPC is located at the *destination* only after arrival. */
export declare function earliestReachableAt(s: WorldState, agent: AgentRuntime, to: string, at: number): number;
export declare function prepareWorkHelpRequestsEnable(s: WorldState): Change;
/** One request per live V3 job. Calendar capacity is only an optimistic bound;
 * ask at <=90 minutes of slack, never claim the work is already impossible.
 */
export declare function planWorkHelpRequest(s: WorldState, agent: AgentRuntime, at: number, taskId: number): WorkHelpProposalV1 | null;
export declare function planWorkHelpResponse(s: WorldState, agent: AgentRuntime, at: number, taskId: number, requestId?: string): WorkHelpResponseV1 | null;
export declare function planWorkHelpExpirations(s: WorldState, at: number, taskId: number): WorkHelpExpirationV1[];
export declare function planWorkHelpLapses(s: WorldState, at: number, taskId: number): WorkHelpExpirationV1[];
export declare function workHelpChanges(s: WorldState, at: number, proposal: WorkHelpProposalV1 | null, response: WorkHelpResponseV1 | null, expirations: WorkHelpExpirationV1[], lapses: WorkHelpExpirationV1[]): Change[];
export declare function validateWorkHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function applyWorkHelpEvent(s: WorldState, e: DomainEvent): void;
export declare function validateWorkHelpState(s: WorldState): void;
