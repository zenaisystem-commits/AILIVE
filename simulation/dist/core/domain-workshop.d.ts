export { workshopOnDuty } from './domain-workshop-state.js';
/** Event-sourced, actor-owned assembly work at a built production station.
 * Uses the existing PropertyStateV1.items as the ONLY goods ledger; workshop
 * metadata contains orders and canonical receipts, never shadow stock.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export interface WorkshopJob {
    id: string;
    structureId: string;
    actorId: string;
    recipeId: string;
    startedAt: number;
    workedMinutes: number;
    lastWorkedAt: number | null;
    purpose?: 'PRACTICE';
    studyEventId?: string;
    practiceVersion?: 2;
    requiredMinutes?: number;
}
export interface WorkshopReceipt {
    id: string;
    structureId: string;
    actorId: string;
    recipeId: string;
    minute: number;
    startedAt: number;
    workedMinutes: number;
    consumed: {
        itemId: string;
        quantity: number;
    }[];
    outputId: string;
    purpose?: 'PRACTICE';
    studyEventId?: string;
    practiceVersion?: 2;
    requiredMinutes?: number;
}
export interface WorkshopLedger {
    schemaVersion: 1;
    jobs: Record<string, WorkshopJob>;
    receipts: WorkshopReceipt[];
}
export type WorkshopAction = {
    type: 'WORKSHOP_START';
    actorId: string;
    structureId: string;
    recipeId: string;
    jobId: string;
    purpose?: 'PRACTICE';
    practiceVersion?: 2;
} | {
    type: 'WORKSHOP_WORK_MINUTE';
    actorId: string;
    jobId: string;
} | {
    type: 'WORKSHOP_COMPLETE';
    actorId: string;
    jobId: string;
} | {
    type: 'WORKSHOP_CANCEL';
    actorId: string;
    jobId: string;
};
/** Canonical seed landmark; no synthetic building or shadow storage. */
export declare const HOUSE_PRACTICE_STATION = "house-workbench";
export declare function housePracticeStation(s: DomainStateV2): {
    structureId: string;
    storageId: string;
    contextId: string;
    x: number;
    y: number;
    recipeIds: string[];
} | undefined;
export declare function prepareWorkshopAction(s: DomainStateV2, a: WorkshopAction): Change;
export declare function applyWorkshopEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
/** Strict derived accounting for the property ledger and canonical work orders. */
export declare function validateWorkshop(s: DomainStateV2): void;
