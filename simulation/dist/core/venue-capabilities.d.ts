import type { Change, DomainEvent, WorldState } from './types.js';
/** P1.7: optional, versioned venue rules. Absent means the exact historical cafe/park behavior. */
export type VenueCapability = 'SOCIAL' | 'CONVERSATION' | 'MUSIC' | 'DANCE' | 'QUIET' | 'ERRANDS';
export interface VenueDefinitionV1 {
    locationId: string;
    capabilities: VenueCapability[];
    /** Local simulation clock minute (0..1439); overnight windows are supported. */
    opensAt: number;
    closesAt: number;
}
export interface VenueRegistryV1 {
    contractVersion: 1;
    enabledByEventId: string;
    venues: Record<string, VenueDefinitionV1>;
}
export declare function prepareVenueCapabilitiesEnable(state: WorldState, definitions: VenueDefinitionV1[]): Change;
export declare function validateVenueCapabilitiesEvent(state: WorldState, event: DomainEvent): void;
export declare function enabledVenueRegistry(state: WorldState, event: DomainEvent): VenueRegistryV1;
export declare function validateVenueRegistry(state: WorldState): void;
export { venueOpen } from './activity-policy.js';
export declare function venueSupportsSocial(state: WorldState, locationId: string, at: number): boolean;
/** True for a registered social venue regardless of whether it is open right now. */
export declare function socialVenueDefined(state: WorldState, locationId: string): boolean;
/** A reachable, currently open venue. No attendance is predicted or invented. */
export declare function selectSocialVenue(state: WorldState, personId: string, fromId: string, at: number, rng: number, steps: (from: string, to: string) => number, memoryPreferredId?: string): string | null;
