import type { AgentRuntime, Change, DomainEvent, WorldState } from './types.js';
export declare const SOCIAL_NEED_EVENTS: Set<string>;
export type SocialNeedRoute = 'SELF_CARE_FIRST' | 'EMOTIONAL_SUPPORT' | 'COMPANIONSHIP' | 'NO_SOCIAL_NEED';
export type SocialNeedAssessment = {
    contractVersion: 1;
    model: 'SocialNeedRouterV1';
    route: SocialNeedRoute;
    observed: {
        energy: number;
        social: number;
        stress: number;
        hunger: number | null;
        rest: number | null;
    };
    rationale: string;
};
export declare function prepareSocialNeedsRouterEnable(s: WorldState): Change;
export declare function assessSocialNeed(s: WorldState, a: AgentRuntime): SocialNeedAssessment | null;
export declare function validateSocialNeedsEvent(s: WorldState, e: DomainEvent): void;
export declare function validateSocialNeedsState(s: WorldState): void;
