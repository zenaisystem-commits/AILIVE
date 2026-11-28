import type { WorldState, Change, DomainEvent, AgentRuntime, EngineTask } from './types.js';
export declare const WORK_V3_EVENTS: Set<string>;
export type WorkOrderV3 = {
    contractVersion: 3;
    id: string;
    templateId: string;
    personId: string;
    workplaceId: string;
    sourceShiftId: string;
    shiftDay: number;
    openedAt: number;
    expiresAt: number;
    requiredWorkMinutes: number;
    maxChunkMinutes: 30;
    completedMinutes: number;
    status: 'OPEN' | 'COMPLETED' | 'EXPIRED';
    runStartedAt: number | null;
    finishAt: number | null;
    attempts: number;
};
export type WorkProfilesV3State = {
    contractVersion: 3;
    enabledByEventId: string;
    byNpc: Record<string, {
        active: WorkOrderV3 | null;
        recent: WorkOrderV3[];
    }>;
};
export declare function prepareWorkProfilesV3Enable(state: WorldState): Change;
export declare function activeWorkOrderV3(state: WorldState, personId: string): WorkOrderV3 | null;
export declare function openWorkOrderV3(state: WorldState, task: EngineTask, at: number, attended: boolean): Change[];
export declare function interruptWorkV3(state: WorldState, personId: string, at: number, reason: 'SHIFT_PRIORITY' | 'HELP_PRIORITY' | 'CALENDAR_PRIORITY'): Change[];
export type WorkV3Directive = {
    handled: boolean;
    choice: string;
    destination?: string;
    finishAt?: number;
    orderId?: string;
    changes: Change[];
};
export declare function decideWorkV3(state: WorldState, agent: AgentRuntime, at: number, travelTime: (from: string, to: string) => number): WorkV3Directive | null;
export declare function expireWorkV3(state: WorldState, personId: string, task: EngineTask): Change[];
export declare function finishWorkV3(state: WorldState, agent: AgentRuntime, task: EngineTask): Change[];
export declare function applyWorkV3Event(s: WorldState, event: DomainEvent): void;
export declare function validateWorkV3Event(s: WorldState, e: DomainEvent): void;
export declare function validateWorkV3State(s: WorldState): void;
