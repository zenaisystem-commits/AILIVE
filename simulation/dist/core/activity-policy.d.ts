import type { AgentRuntime } from './types.js';
import type { CharacterProfile } from './personality.js';
import type { VenueDefinitionV1 } from './venue-capabilities.js';
import type { VenueActionKindV1 } from './venue-actions.js';
type Needs = AgentRuntime['needs'];
export interface MeasuredRestAccrual {
    energyPer30Minutes: number;
    stressReliefPer30Minutes: number;
    isRestSpan: (modelMinute: number) => boolean;
    /** Optional (V9+): deterministic, trait-aware WAIT drift outside of protected REST spans. */
    waitDrift?: (needs: Needs) => {
        energyDelta: number;
        socialDelta: number;
        stressDelta: number;
    };
    /** Optional opt-in per-span recovery for daytime naps vs scheduled sleep. */
    restGainPer30Minutes?: (startMinute: number) => number;
}
export declare function advanceNeeds(agent: (Pick<AgentRuntime, 'updatedAt' | 'needs'> & {
    activity: AgentRuntime['activity'] | 'ACTION';
}), until: number, measuredRest?: MeasuredRestAccrual): void;
export declare function venueOpen(venue: VenueDefinitionV1, at: number): boolean;
export declare function musicActivity(venue: VenueDefinitionV1, needs: Needs, profile?: Pick<CharacterProfile, 'traits'> & {
    interests: readonly string[];
}): VenueActionKindV1;
export declare function applyMusicEffects(needs: Needs, kind: VenueActionKindV1): void;
export declare function rankSocialVenue(venues: VenueDefinitionV1[], needs: Needs | undefined, profile: (Pick<CharacterProfile, 'traits'> & {
    interests: readonly string[];
}) | undefined, at: number, rng: number, travelTime: (to: string) => number, memoryPreferredId?: string, tagAffinity?: (placeId: string) => number): string | null;
export {};
