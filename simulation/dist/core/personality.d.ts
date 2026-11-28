import { AgentRuntime, Change, Person, Relationship, Seed, WorldState } from './types.js';
/** Initial allocations, not levels or a constraint on future learned dispositions. */
export declare const CHARACTER_SCHEMA: Readonly<{
    readonly contact: Readonly<{
        dimensions: readonly ["initiative", "disclosure"];
        budget: 12;
    }>;
    readonly activity: Readonly<{
        dimensions: readonly ["curiosity", "persistence"];
        budget: 12;
    }>;
    readonly regulation: Readonly<{
        dimensions: readonly ["quietPreference", "uncertaintyTolerance"];
        budget: 12;
    }>;
}>;
export type Trait = 'initiative' | 'disclosure' | 'curiosity' | 'persistence' | 'quietPreference' | 'uncertaintyTolerance';
declare const INTERESTS: readonly ["reading", "craft", "nature", "music", "cooking", "technology"];
declare const VALUES: readonly ["fairness", "autonomy", "reliability"];
declare const MOTIVATIONS: readonly ["discover", "create", "connect", "understand"];
declare const BOUNDARIES: readonly ["privateTopics", "predictablePlans", "quietBreaks"];
export interface CharacterProfile {
    personId: string;
    traits: Record<Trait, number>;
    interests: (typeof INTERESTS[number])[];
    preferredVenueId: 'cafe' | 'park' | 'library';
    value: typeof VALUES[number];
    motivation: typeof MOTIVATIONS[number];
    boundary: typeof BOUNDARIES[number];
}
export interface CharacterFoundation {
    schemaVersion: 1;
    generatorVersion: 1;
    behaviorVersion: 1;
    rendererVersion: 1;
    generationSeed: number;
    profiles: CharacterProfile[];
}
export interface CharacterState extends CharacterFoundation {
    initializedEventId: string;
}
export interface CharacterOptions {
    generationSeed: number;
    generatorVersion: 1;
}
export declare function generateCharacterFoundation(people: Person[], o: CharacterOptions): CharacterFoundation;
export declare function validateCharacterFoundation(f: CharacterFoundation, people: Person[], verifyGeneration?: boolean): void;
export declare function validateCharacterState(state: WorldState): void;
/** New-world builder. The original v1 fixture/legacy create path remains unchanged. */
export declare function withCharacterFoundation(seed: Seed, o: CharacterOptions): Seed;
export declare function prepareCharacterInitialization(state: WorldState, o: CharacterOptions): Change;
export declare function profileFor(state: WorldState, id: string): CharacterProfile | undefined;
/** Portable profiles intentionally have no preferredVenueId; behavior reads just numeric traits and interests. */
export declare function activityProfileFor(state: WorldState, id: string): import("./portable-personality.js").PortablePersonalityProfile | undefined;
export interface ActivityEvaluation {
    ruleVersion: 1;
    choice: 'REST' | 'SOCIAL' | 'WAIT';
    scores: {
        rest: number;
        social: number;
        wait: number;
    };
    terms: {
        initiative: number;
        quiet: number;
        variation: number;
    };
}
/** Only existing needs plus two dispositions; no extra RNG draws or invented mood. */
export declare function evaluatePersonalityActivity(p: Pick<CharacterProfile, 'traits'>, needs: AgentRuntime['needs'], rand: number): ActivityEvaluation;
export declare function evaluatePersonalityEncounter(p: Pick<CharacterProfile, 'traits'>, needs: AgentRuntime['needs'], relationship: Relationship | undefined, rand: number, memory?: {
    score: number;
    evidenceIds: string[];
}): {
    memory?: {
        score: number;
        evidenceIds: string[];
    } | undefined;
    ruleVersion: 1;
    choice: "INITIATE" | "NONE";
    chance: number;
    roll: number;
    terms: {
        expectation?: number | undefined;
        base: number;
        initiative: number;
        quiet: number;
        socialNeed: number;
        familiarity: number;
        sympathy: number;
        stress: number;
        fatigue: number;
    };
};
export declare const DESCRIPTION_FUNCTIONS: readonly ["core", "social", "drive", "difficulty", "contradiction", "potential"];
/** Developer-only full projection. No text is written back as a fact or NPC knowledge. */
export declare function describeCharacterForDebug(state: WorldState, personId: string, rendererVersion?: number): {
    rendererVersion: number;
    personId: string;
    sourceEventId: string;
    sections: {
        core: string;
        social: string;
        drive: string;
        difficulty: string;
        contradiction: string;
        potential: string;
    };
    text: string;
};
export {};
