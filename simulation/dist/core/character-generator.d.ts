/** Deterministic, zero-LLM light-contact identity.
 * Historic contract: numeric tendencies first; three readable sentences summarize
 * essence, social behavior, motive, weakness, contradiction and growth potential.
 * This is a fictional initial bias, NOT an inferred private biography or fact.
 */
export type ContactTrait = 'sociability' | 'initiative' | 'spontaneity' | 'adventure' | 'reliability' | 'trust' | 'conflictResponse' | 'sensitivity';
export interface ContactBlueprint {
    schemaVersion: 1;
    generatorVersion: 1 | 2;
    traits: Record<ContactTrait, number>;
    facets: {
        essence: string;
        social: string;
        drive: string;
        weakness: string;
        contradiction: string;
        growth: string;
    };
    summary: string[];
}
export declare function generateContactBlueprint(seed: number, id: string, authorSentences?: string[], generatorVersion?: 1 | 2): ContactBlueprint;
export declare function initialContactReaction(blueprint: ContactBlueprint, actorId: string, sourceSeed: number, meetingOrdinal: number): 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
export declare function validateContactBlueprint(b: ContactBlueprint): boolean;
