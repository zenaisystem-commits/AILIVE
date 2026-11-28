import type { PortablePersonalityProfile, PortableTrait } from './portable-personality.js';
import type { DomainEvent, WorldState } from './types.js';
export declare const PORTABLE_MEMORY_LIMIT = 64;
export declare const PORTABLE_EXPECTATION_LIMIT = 32;
type Traits = Record<PortableTrait, number>;
type Domain = 'HELP' | 'CONTACT';
type Role = 'REQUESTER' | 'RESPONDER' | 'INITIATOR' | 'PARTNER' | 'OWNER';
type Signal = 'REQUESTED' | 'ACCEPTED' | 'DECLINED' | 'COUNTER' | 'SMALL_TALK' | 'COMMITTED' | 'RELATIONSHIP_CHANGED';
type EpisodeKind = 'HelpRequested' | 'HelpResponded' | 'CommitmentMade' | 'RelationshipAdjusted' | 'SocialEncountered';
export interface PortableMemoryConfig {
    schemaVersion: 1;
    ruleVersion: 1;
}
export interface PortableAppraisal {
    ruleVersion: 1;
    valence: number;
    terms: {
        signal: number;
        initiative: number;
        quiet: number;
        uncertainty: number;
        stress: number;
        fatigue: number;
        expectation: number;
    };
    traits: Traits;
    needs: {
        energy: number;
        social: number;
        stress: number;
    } | null;
    needsUpdatedAt: number | null;
    priorExpectation: number;
}
export interface PortableEpisode {
    eventId: string;
    kind: EpisodeKind;
    simMinute: number;
    actorId: string | null;
    ownerId: string;
    subjectId: string | null;
    requestId: string | null;
    locationId: string | null;
    source: 'experienced';
    observation: {
        signal: Signal;
        role: Role;
    };
    appraisal: PortableAppraisal | null;
}
export interface PortableExpectation {
    subjectId: string;
    domain: Domain;
    score: number;
    observations: number;
    lastAt: number;
    evidenceIds: string[];
}
interface DevelopmentDay {
    day: number;
    sourceEventId: string;
    signals: Traits;
}
export interface PortableTraitChange {
    at: number;
    before: Traits;
    after: Traits;
    evidenceIds: string[];
}
export interface PortableDevelopment {
    traitDeltas: Traits;
    lastDay: number | null;
    pendingDays: DevelopmentDay[];
    recentChanges: PortableTraitChange[];
}
export interface PortableNpcMemory {
    episodes: PortableEpisode[];
    expectations: Record<string, PortableExpectation>;
    development: PortableDevelopment;
}
export interface PortableMemoryState extends PortableMemoryConfig {
    byNpc: Record<string, PortableNpcMemory>;
}
export declare function validatePortableMemoryConfig(config: PortableMemoryConfig): void;
export declare function initialPortableMemory(profiles: PortablePersonalityProfile[]): PortableMemoryState;
/** Original profiles remain immutable. Only the behavioral projection changes. */
export declare function effectivePortablePersonality(state: WorldState, id: string): PortablePersonalityProfile | undefined;
export declare function portableExpectationAt(state: WorldState, ownerId: string, subjectId: string, domain: Domain, at?: number): {
    score: number;
    evidenceIds: string[];
};
/** Called only by the reducer, after envelope and domain validation, using
 * the pre-event state so the experience never reads its own consequences. */
export declare function recordPortableExperience(state: WorldState, event: DomainEvent, before: WorldState): void;
/** The existing encounter relation effect becomes directed and personal in M2. */
export declare function portableEncounterSympathy(state: WorldState, ownerId: string, eventId: string): number;
/** Owner-only recall, ranked by current salience; no scan of global events. */
export declare function recallPortableEpisodes(state: WorldState, ownerId: string, subjectId?: string): {
    episode: {
        eventId: string;
        kind: EpisodeKind;
        simMinute: number;
        actorId: string | null;
        subjectId: string | null;
        requestId: string | null;
    };
    memory: PortableEpisode;
    relevance: number;
}[];
export declare function portableDevelopmentFor(state: WorldState, ownerId: string): {
    expectations: {
        effectiveScore: number;
        subjectId: string;
        domain: Domain;
        score: number;
        observations: number;
        lastAt: number;
        evidenceIds: string[];
    }[];
    traitDeltas: Traits;
    lastDay: number | null;
    pendingDays: DevelopmentDay[];
    recentChanges: PortableTraitChange[];
    schemaVersion: 1;
    ruleVersion: 1;
    personId: string;
    at: number;
    baselineTraits: Record<"initiative" | "disclosure" | "curiosity" | "persistence" | "quietPreference" | "uncertaintyTolerance", number>;
    effectiveTraits: Record<"initiative" | "disclosure" | "curiosity" | "persistence" | "quietPreference" | "uncertaintyTolerance", number>;
} | null;
export declare function validatePortableMemoryState(state: WorldState): void;
export {};
