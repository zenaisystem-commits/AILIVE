import type { Change, DomainEvent, WorldState } from './types.js';
export declare const PRESENCE_INTERVAL = 120;
export declare const PRESENCE_RULE_VERSION = 1;
export type PlannedActivity = 'SLEEP' | 'WORK' | 'HOME' | 'SOCIAL' | 'ERRAND';
export interface LightGuestPlan {
    guestId: string;
    at: number;
    until: number;
    dayIndex: number;
    activity: PlannedActivity;
    locationId: string | null;
    source: 'INFERRED_PLAN';
}
export interface LightPresence {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    intervalMinutes: 120;
    lastTickAt: number | null;
    nextTickAt: number;
    tickCount: number;
    entries: Record<string, LightGuestPlan>;
}
/** Fixed world-relative time; no hidden wall clock, timezone invention or provider call. */
export declare function deterministicGuestPlan(s: WorldState, guestId: string, at: number): LightGuestPlan;
export declare function prepareLightPresenceEnable(s: WorldState): Change;
export declare function prepareLightPresenceTick(s: WorldState): Change;
export declare function applyLightPresenceEvent(s: WorldState, e: DomainEvent): void;
/** Developer-only projection: the graph's witnessed attendance remains authoritative. */
export declare function lightPresenceView(s: WorldState): {
    schemaVersion: number;
    ruleVersion: number;
    simMinute: number;
    nextTickAt: number;
    lastTickAt: number | null;
    tickCount: number;
    entries: {
        name: string;
        tier: import("./contact-lifecycle.js").ContactTier;
        witnessedAt: number;
        witnessedLocationId: string;
        guestId: string;
        at: number;
        until: number;
        dayIndex: number;
        activity: PlannedActivity;
        locationId: string | null;
        source: "INFERRED_PLAN";
    }[];
    activeVenuePlans: number;
    estimatedLLMCalls: number;
    estimatedFullNPCAgents: number;
    caveat: string;
};
export declare function validateLightPresence(s: WorldState): void;
