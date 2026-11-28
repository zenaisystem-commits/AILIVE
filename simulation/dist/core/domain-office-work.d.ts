/** M3c – opt-in, event-sourced office workstation leases.
 * Canonical WorldStore controls who owns a station and whether work minutes
 * happened. External artifact generation remains a separate, non-publisher tool.
 * Historical worlds with no officeWork field are unchanged.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export interface OfficeWorkLeaseV1 {
    orderId: string;
    personId: string;
    stage: 'QUEUED' | 'DRAFTED';
    stationId: string;
    requiredMinutes: number;
    confirmedMinutes: number;
    lastConfirmedMinute: number | null;
    status: 'RESERVED' | 'WORKING';
}
export interface OfficeWorkStateV1 {
    schemaVersion: 1;
    leases: Record<string, OfficeWorkLeaseV1>;
}
export type OfficeWorkAction = {
    type: 'OFFICE_WORK_RESERVE';
    actorId: 'world';
    orderId: string;
    personId: string;
    stage: 'QUEUED' | 'DRAFTED';
    stationId: string;
    requiredMinutes: number;
} | {
    type: 'OFFICE_WORK_OBSERVE';
    actorId: 'world';
    orderId: string;
    personId: string;
} | {
    type: 'OFFICE_WORK_RELEASE';
    actorId: 'world';
    orderId: string;
    personId: string;
    outcome: 'COMPLETE' | 'ABORT';
};
export declare function prepareOfficeWorkAction(s: DomainStateV2, a: OfficeWorkAction): Change;
export declare function applyOfficeWorkEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateOfficeWork(s: DomainStateV2): void;
