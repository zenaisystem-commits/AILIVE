/** House H2b: optional, canonical bathroom needs, exclusive occupancy and verified use.
 * H2/H1 worlds and legacy seeds never acquire this state implicitly.
 * No need is relieved before a complete series of one-minute observations.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export type CareKind = 'TOILET' | 'SHOWER';
export interface CareResident {
    hygieneBase: number;
    bladderBase: number;
    atMinute: number;
}
export interface CareReservation {
    personId: string;
    kind: CareKind;
    requestedAt: number;
}
export interface CareSession {
    personId: string;
    kind: CareKind;
    startedAt: number;
    observedAt: number;
    minutes: number;
}
export interface CareRecord {
    id: string;
    personId: string;
    kind: CareKind;
    result: 'COMPLETED' | 'INTERRUPTED' | 'CANCELLED';
    minute: number;
    minutes: number;
}
export interface HouseCareStateV1 {
    schemaVersion: 1;
    waterRemaining: number;
    waterUsed: number;
    residents: Record<string, CareResident>;
    reservation: CareReservation | null;
    session: CareSession | null;
    history: CareRecord[];
}
export interface CareSlot {
    reservation: CareReservation | null;
    session: CareSession | null;
}
/** H4 (Layout 2): several independent sanitary rooms, each with its own exclusive lease. */
export interface HouseCareStateV2 {
    schemaVersion: 2;
    waterRemaining: number;
    waterUsed: number;
    residents: Record<string, CareResident>;
    rooms: Record<string, CareSlot>;
    history: CareRecord[];
}
export type HouseCareState = HouseCareStateV1 | HouseCareStateV2;
export interface CareRoomConfig {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    doorId: string;
    fixtures: Partial<Record<CareKind, {
        x: number;
        y: number;
    }>>;
}
export type CareAction = {
    type: 'CARE_OPEN';
    actorId: 'world';
} | {
    type: 'CARE_RESERVE';
    actorId: string;
    kind: CareKind;
    roomId?: string;
} | {
    type: 'CARE_START';
    actorId: string;
    kind: CareKind;
} | {
    type: 'CARE_OBSERVE';
    actorId: 'world';
    personId: string;
} | {
    type: 'CARE_REVIEW';
    actorId: 'world';
} | {
    type: 'CARE_FINISH';
    actorId: string;
} | {
    type: 'CARE_CANCEL';
    actorId: string;
};
export declare const CARE_WATER_UNITS: Readonly<{
    TOILET: 1;
    SHOWER: 5;
}>;
export declare const CARE_REQUEST_THRESHOLDS: Readonly<{
    TOILET: 73;
    SHOWER: 43;
}>;
export declare const careDuration: (kind: CareKind) => number;
export declare const nominalUtilityWaterPerDay: (residents: number) => number;
export declare function careRooms(s: DomainStateV2): CareRoomConfig[] | null;
/** Unified read helper for every consumer (local space, life, water, property). */
export declare function careActivity(s: DomainStateV2, personId: string): {
    roomId: string;
    kind: CareKind;
    phase: 'RESERVED' | 'IN_USE';
} | null;
/** Sanitary rooms another person may not enter right now (privacy lease). */
export declare function careClosedRects(s: DomainStateV2, personId: string): {
    x: number;
    y: number;
    w: number;
    h: number;
    doorId: string;
}[];
export declare function careFixture(s: DomainStateV2, personId: string): {
    x: number;
    y: number;
} | null;
export declare function careNeeds(s: DomainStateV2, id: string): {
    hygiene: number;
    bladder: number;
} | null;
export declare function newCareResident(id: string, simMinute: number): CareResident;
export declare function prepareCareAction(s: DomainStateV2, a: CareAction): Change;
export declare function applyCareEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateCare(s: DomainStateV2): void;
