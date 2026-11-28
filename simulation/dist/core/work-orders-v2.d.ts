import type { WorldState, Change, DomainEvent, AgentRuntime, EngineTask } from './types.js';
export declare const WORK_V2_EVENTS: Set<string>;
export declare const WORK_V2_MINUTES = 40;
export type WorkOrderV2 = {
    contractVersion: 2;
    id: string;
    personId: string;
    workplaceId: string;
    sourceShiftId: string;
    shiftDay: number;
    openedAt: number;
    expiresAt: number;
    requiredWorkMinutes: 40;
    completedMinutes: number;
    status: 'OPEN' | 'COMPLETED' | 'EXPIRED';
    runStartedAt: number | null;
    finishAt: number | null;
    attempts: number;
};
export type WorkOrdersV2State = {
    contractVersion: 2;
    enabledByEventId: string;
    byNpc: Record<string, {
        active: WorkOrderV2 | null;
        recent: WorkOrderV2[];
    }>;
};
export declare function prepareWorkOrdersV2Enable(state: WorldState): Change;
export declare function activeWorkOrderV2(state: WorldState, personId: string): WorkOrderV2 | null;
export declare function openWorkOrderV2(state: WorldState, task: EngineTask, at: number, attended: boolean): Change[];
export declare function interruptWorkV2(state: WorldState, personId: string, at: number, reason: 'SHIFT_PRIORITY' | 'HELP_PRIORITY' | 'CALENDAR_PRIORITY'): Change[];
export type WorkV2Directive = {
    handled: boolean;
    choice: string;
    destination?: string;
    finishAt?: number;
    orderId?: string;
    changes: Change[];
};
/** Optional V2 scheduler policy. A skillless, confirmed-shift worker can use any workplace template. */
export declare function decideWorkV2(state: WorldState, agent: AgentRuntime, at: number, travelTime: (from: string, to: string) => number): WorkV2Directive | null;
export declare function finishWorkV2(state: WorldState, agent: AgentRuntime, task: EngineTask): Change[];
export declare function applyWorkV2Event(state: WorldState, event: DomainEvent): void;
export declare function validateWorkV2Event(state: WorldState, event: DomainEvent): void;
export declare function validateWorkV2State(state: WorldState): void;
