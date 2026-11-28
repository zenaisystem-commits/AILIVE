import type { Change, DomainEvent, WorldState } from './types.js';
export declare const MAX_DYNAMIC_FOCUS = 4;
export type ContactTier = 'LIGHT' | 'FOCUS';
export type TierReason = 'REPEATED_CONTACT' | 'FOCUS_RELEASED';
export interface TierTransition {
    guestId: string;
    tier: ContactTier;
    reason: TierReason;
    at: number;
    eventId: string;
    evidenceEventId: string;
    note: string;
}
export interface ContactLifecycle {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    roster: Record<string, TierTransition>;
    transitionCount: number;
}
export interface TierChangeRequest {
    guestId: string;
    targetTier: ContactTier;
    reason: TierReason;
    evidenceEventId: string;
    note: string;
}
export declare function focusGuestIds(s: WorldState): string[];
export declare function prepareLifecycleEnable(s: WorldState): Change;
export declare function prepareTierChange(s: WorldState, r: TierChangeRequest): Change;
export declare function applyLifecycleEvent(s: WorldState, e: DomainEvent): void;
export declare function contactLifecycleView(s: WorldState): {
    schemaVersion: number;
    simMinute: number;
    focusCap: number;
    activeFocusIds: string[];
    transitionCount: number;
    roster: {
        name: string;
        fullAgent: boolean;
        guestId: string;
        tier: ContactTier;
        reason: TierReason;
        at: number;
        eventId: string;
        evidenceEventId: string;
        note: string;
    }[];
};
export declare function validateContactLifecycle(s: WorldState): void;
