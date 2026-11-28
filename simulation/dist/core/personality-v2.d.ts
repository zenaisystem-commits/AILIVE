import type { WorldState } from './types.js';
import type { ContactTrait } from './character-generator.js';
export declare const TRAITS_V2: readonly ContactTrait[];
export interface PersonalityProfileV2 {
    schemaVersion: 2;
    personId: string;
    core: Record<ContactTrait, number>;
    source: {
        kind: 'NPC_V1' | 'CONTACT_V1' | 'CONTACT_V2';
        eventId: string;
        originalTraits: Record<string, number>;
        neutralDimensions: ContactTrait[];
    };
}
export declare function migratePersonality(state: WorldState, id: string): PersonalityProfileV2;
/** Three timescales have separate fields. Only the already established NPC
 * initiative adaptation is active; new contact core values stay immutable.
 */
export declare function personalityAt(state: WorldState, id: string, at?: number): {
    schemaVersion: number;
    personId: string;
    core: Record<ContactTrait, number>;
    state: {
        withdrawal: number;
    };
    adaptation: {
        initiative: number;
    };
    effective: Record<ContactTrait, number>;
};
export declare function validatePersonalityV2(state: WorldState): void;
