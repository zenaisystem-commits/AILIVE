/** ACAS-5a observational, read-only calendar capacity bound for V3 work.
 * This is NOT an action provider and never writes to WorldState. Remaining
 * capacity is an optimistic upper bound: travel, rest, fatigue, new duties and
 * actual decisions can reduce it further. It cannot certify completion.
 */
import type { Obligation } from './types.js';
export type WorkCapacityV1 = Readonly<{
    model: 'ACAS5A_CALENDAR_CAPACITY_V1';
    personId: string;
    orderId: string;
    openedAt: number;
    expiresAt: number;
    requiredWorkMinutes: number;
    calendarBlockedMinutes: number;
    optimisticAvailableMinutes: number;
    minimumDeficitMinutes: number;
    structurallyImpossible: boolean;
    limitations: 'CALENDAR_ONLY_UPPER_BOUND';
}>;
export declare function inspectWorkCalendarCapacity(order: Readonly<{
    id: string;
    personId: string;
    openedAt: number;
    expiresAt: number;
    requiredWorkMinutes: number;
}>, commitments: readonly Readonly<Pick<Obligation, 'ownerId' | 'kind' | 'status' | 'startsAt' | 'endsAt'>>[]): WorkCapacityV1;
