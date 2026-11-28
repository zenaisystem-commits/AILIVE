import type { Population } from './population.js';
import type { AdaptationState } from './adaptation.js';
import type { SocialGraph } from './social-graph.js';
import type { ContactLifecycle } from './contact-lifecycle.js';
import type { LightPresence } from './light-presence.js';
import type { WitnessLedger } from './observed-presence.js';
import type { SocialOrigins } from './social-opportunity.js';
import type { Change, DomainEvent, WorldState } from './types.js';
export type ContactStyle = 'OPEN' | 'SELECTIVE' | 'RARE';
export interface SocialNetworkConfig {
    schemaVersion: 1;
    focusIds: [string, string];
    playerAgency: 'CONSENT_REQUIRED';
    observerEnabled: true;
    contacts: {
        personId: string;
        style: ContactStyle;
        avoidIds: string[];
    }[];
    newTies: {
        fromId: string;
        toId: string;
        familiarity: number;
        sympathy: number;
        trust: number;
    }[];
}
export interface CharacterSketch {
    id: string;
    name: string;
    sentences: string[];
    source: 'AUTHOR';
    createdAt: number;
    status: 'DRAFT' | 'INTRODUCED';
}
export interface SocialNetworkState {
    schemaVersion: 1;
    configuredByEventId: string;
    configuredAt?: number;
    config: SocialNetworkConfig;
    lastContactAt: Record<string, number>;
    pairLastContactAt?: Record<string, number>;
    departures: Record<string, {
        status: 'MOVED_AWAY' | 'ARCHIVED';
        reason: 'RELOCATION' | 'LOSS_OF_CONTACT';
        at: number;
        note: string;
    }>;
    sketches: Record<string, CharacterSketch>;
    population?: Population;
    adaptation?: AdaptationState;
    origins?: SocialOrigins;
    graph?: SocialGraph;
    lifecycle?: ContactLifecycle;
    lightPresence?: LightPresence;
    witnesses?: WitnessLedger;
}
export declare function validateSocialNetworkConfig(state: WorldState, config: SocialNetworkConfig): void;
export declare function prepareSocialNetwork(state: WorldState, config: SocialNetworkConfig): Change;
export declare function applySocialNetwork(state: WorldState, e: DomainEvent): void;
/** Narrative sketch records the author's sentences, not unverified AI-derived history. */
export declare function prepareCharacterSketch(state: WorldState, profile: {
    id: string;
    name: string;
    sentences: string[];
}): Change;
export declare function prepareContactDeparture(state: WorldState, request: {
    personId: string;
    status: 'MOVED_AWAY' | 'ARCHIVED';
    reason: 'RELOCATION' | 'LOSS_OF_CONTACT';
    note: string;
}): Change;
export declare function applySocialNetworkLifecycle(state: WorldState, e: DomainEvent): void;
export declare function markActualContact(state: WorldState, a: string, b: string): void;
/** A 30/90-day visibility projection. No source record, history or NPC is deleted. */
export declare function contactPhase(state: WorldState, id: string): 'ACTIVE' | 'DISTANT' | 'OUT_OF_CIRCLE' | 'MOVED_AWAY' | 'ARCHIVED';
/** Passive distance never erases relationship history. Reunions reactivate a pair.
 * Trust remains a separate evidence-bearing dimension, not a global memory wipe.
 */
export declare function tieProjection(state: WorldState, fromId: string, toId: string): {
    fromId: string;
    toId: string;
    phase: string;
    recentFamiliarity: number;
    recordedFamiliarity: number;
};
/** P1.0 policy applies only when explicitly installed. It cannot make an NPC a player. */
export declare function contactAllowed(state: WorldState, senderId: string, recipientId: string): boolean;
export declare function socialNetworkView(state: WorldState): {
    schemaVersion: number;
    simMinute: number;
    focusIds: string[];
    playerAgency: "CONSENT_REQUIRED";
    observerEnabled: true;
    people: {
        personId: string;
        style: ContactStyle;
        phase: "MOVED_AWAY" | "ARCHIVED" | "DISTANT" | "ACTIVE" | "OUT_OF_CIRCLE";
    }[];
    draftCount: number;
    population: {
        schemaVersion: number;
        simMinute: number;
        cap: number;
        fullAgentCount: number;
        guestCount: number;
        dynamicFocusCount: number;
        archivedCount: number;
        generated: number;
        guests: {
            id: string;
            name: string;
            metById: string;
            affinity: number;
            meetings: number;
            origin: import("./population.js").GuestOrigin;
            phase: "MOVED_AWAY" | "ARCHIVED" | "CITY" | "FRONTIER";
            tier: import("./contact-lifecycle.js").ContactTier;
            fullAgent: boolean;
            lastMetAt: number;
        }[];
        estimatedGuestLLMCalls: number;
        estimatedGuestSchedulerTasks: number;
    } | null;
    development: {
        [k: string]: {
            withdrawal: number;
            initiativeOffset: number;
            baselineInitiativeDelta: number;
            phase: "BASELINE" | "RECOVERING" | "WITHDRAWN";
        };
    };
    ties: {
        fromId: string;
        toId: string;
        phase: string;
        recentFamiliarity: number;
        recordedFamiliarity: number;
        familiarity: number;
        sympathy: number;
        trust: number;
    }[];
};
