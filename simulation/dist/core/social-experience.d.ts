import type { Change, DomainEvent, WorldState } from './types.js';
import type { Memory } from './intelligence-types.js';
export interface SocialExperienceBridge {
    schemaVersion: 1;
    enabledByEventId: string;
    enabledAt: number;
}
export interface SocialEpisode {
    schemaVersion: 1;
    partnerId: string;
    locationId: string;
    opportunityId: string;
    interaction: 'CONVERSATION' | 'SHARED_ACTIVITY' | 'SUPPORT' | 'CONFLICT';
}
export declare function prepareExperienceBridge(state: WorldState): Change;
export declare function episodeKey(a: string, b: string): string;
export declare function recordLightExperience(state: WorldState, e: DomainEvent, ownerId: string, partnerId: string, reaction: number, interaction: SocialEpisode['interaction'], locationId: string, opportunityId: string): void;
export declare function validateSocialExperiences(state: WorldState): void;
/** A shared batch event is not necessarily a shared personal episode. */
export declare function sameExperiencedEpisode(a: Memory, b: Memory): boolean;
