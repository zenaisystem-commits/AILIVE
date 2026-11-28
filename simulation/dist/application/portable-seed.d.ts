import type { Seed, Group, Relationship, Obligation } from '../core/types.js';
import type { PortableTraitOverrides } from '../core/portable-personality.js';
import type { VenueCapability } from '../core/venue-capabilities.js';
/** Portable v2 fixture: not a second simulation engine or a new event ruleset. */
export interface PortableNpcInput {
    id: string;
    name: string;
    job?: string;
    homeId?: string;
    workId?: string;
    goals?: string[];
    tension?: string;
    interests?: string[];
    traits?: PortableTraitOverrides;
}
export interface PortablePlaceInput {
    id: string;
    name: string;
    connectedPlaceIds?: string[];
    /** Arbitrary setting vocabulary: e.g. "crafting", "metal", "guild", "nature". */
    tags?: string[];
    /** Behaviors arise from declared capabilities, not from the location name/ID. */
    capabilities?: VenueCapability[];
    opensAt?: number;
    closesAt?: number;
}
export interface PortableWorldInput {
    worldId: string;
    simMinute?: number;
    observerId?: string;
    personalitySeed?: number;
    /** New worlds learn by default. False creates the earlier static M1b profile. */
    adaptiveMemory?: boolean;
    npcs: PortableNpcInput[];
    places: PortablePlaceInput[];
    groups?: Group[];
    relationships?: Relationship[];
    obligations?: Obligation[];
}
/**
 * Caller supplies actual geography, characters and ties: no Berlin-specific content.
 * A silent, host-owned observer preserves PLAYER consent boundaries of ruleset v1.
 * Portable v2 deliberately does not activate legacy fixture-specific personalities.
 */
export declare function createPortableSeedV2(input: PortableWorldInput): Seed;
