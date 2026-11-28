/**
 * M1b.1: place-agnostic, deterministic initial personality for portable worlds.
 * This is a fictional trait allocation, not a biography or an inferred fact.
 * Legacy CharacterFoundation V1 is intentionally left untouched.
 */
import type { Person, WorldState } from './types.js';
export declare const PORTABLE_TRAITS: readonly ["initiative", "disclosure", "curiosity", "persistence", "quietPreference", "uncertaintyTolerance"];
export type PortableTrait = typeof PORTABLE_TRAITS[number];
export type PortableTraitOverrides = Partial<Record<PortableTrait, number>>;
export interface PortablePersonalityInput {
    id: string;
    interests?: string[];
    traits?: PortableTraitOverrides;
}
export interface PortablePersonalityProfile {
    personId: string;
    traits: Record<PortableTrait, number>;
    /** Author-defined tags; no built-in profession, hobby, venue or culture vocabulary. */
    interests: string[];
}
export interface PortablePersonalityFoundation {
    schemaVersion: 1;
    generatorVersion: 1;
    generationSeed: number;
    profiles: PortablePersonalityProfile[];
}
export declare function validatePortableTags(input: unknown, label: string): string[];
export declare function generatePortablePersonalities(npcs: PortablePersonalityInput[], generationSeed?: number): PortablePersonalityFoundation;
/** Domain V2 generator: permits a single NPC while preserving the per-ID stream. */
export declare function generateDomainPersonalities(npcs: PortablePersonalityInput[], generationSeed?: number): {
    generatorVersion: 2;
    schemaVersion: 1;
    generationSeed: number;
    profiles: PortablePersonalityProfile[];
};
/** Validation is also run when reading/replaying a seed from disk. */
export declare function validatePortablePersonalities(f: PortablePersonalityFoundation, people: Person[]): void;
/** Host-only private read. Never include this in public world snapshots. */
export declare function portablePersonalityFor(state: WorldState, personId: string): PortablePersonalityProfile | undefined;
export declare function validatePortablePersonalityState(state: WorldState): void;
