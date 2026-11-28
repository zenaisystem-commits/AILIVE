import type { Change, DomainEvent, WorldState } from './types.js';
export declare const OBSERVATION_RETENTION: number;
export declare const WITNESS_GAP = 360;
export declare const MAX_WITNESSES = 128;
export interface GuestWitnessRequest {
    guestId: string;
    witnessId: string;
    locationId: string;
}
export interface WitnessRecord {
    eventId: string;
    guestId: string;
    witnessId: string;
    locationId: string;
    at: number;
    source: 'HOST_WITNESSED';
}
export interface WitnessLedger {
    schemaVersion: 1;
    records: Record<string, WitnessRecord>;
    total: number;
}
export declare function prepareGuestWitness(s: WorldState, request: GuestWitnessRequest): Change;
export declare function applyGuestWitness(s: WorldState, e: DomainEvent): void;
export declare function witnessedPresenceView(s: WorldState): {
    schemaVersion: number;
    simMinute: number;
    total: number;
    records: WitnessRecord[];
    caveat: string;
};
export declare function validateWitnesses(s: WorldState): void;
