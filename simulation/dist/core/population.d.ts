import type { Change, DomainEvent, WorldState } from './types.js';
import type { ContactBlueprint } from './character-generator.js';
import type { Opportunity, RecognizeRequest } from './social-opportunity.js';
export declare const MAX_GUESTS = 96;
export declare const MAX_ARCHIVED_GUESTS = 4096;
export type GuestOrigin = 'RULED_ENCOUNTER' | 'AUTHOR_SKETCH';
export type GuestReaction = 'AUTO' | 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';
export interface Guest {
    id: string;
    name: string;
    sentences: string[];
    origin: GuestOrigin;
    sourceEventId: string;
    metById: string;
    firstMetAt: number;
    lastMetAt: number;
    locationId: string;
    meetings: number;
    affinity: number;
    status: 'LOCAL' | 'MOVED_AWAY';
    blueprint?: ContactBlueprint;
    introduction?: {
        opportunityEventId: string;
        opportunityKind: string;
        introducedById: string | null;
        evidence: 'HOST_ATTESTED';
        targetKey: string;
        historyEventId?: string;
    };
}
export interface Population {
    schemaVersion: 1;
    lastDiscoveryAt: number;
    guests: Record<string, Guest>;
    archived?: Record<string, Guest>;
}
export declare function initialPopulation(at: number): Population;
/** A trusted author's few sentences introduce a cheap contact, never an NPC schedule. */
export declare function prepareGuestIntroduction(state: WorldState, req: {
    sketchId: string;
    actorId: string;
    locationId: string;
}): Change;
/** Follow-up meetings can recover a faded contact; they never invent a transcript. */
export declare function prepareGuestMeeting(state: WorldState, req: {
    guestId: string;
    actorId: string;
    locationId: string;
    reaction: GuestReaction;
}): Change;
export declare function prepareGuestRelocation(state: WorldState, req: {
    guestId: string;
    reason: 'RELOCATION';
}): Change;
export declare function applyGuestEvent(state: WorldState, e: DomainEvent): void;
/** Emergent introductions from confirmed, co-located NPC encounters.
 * Only one extra person is abstractly encountered, at most once per 7 days.
 * No fake player decisions, LLM, full agents or scheduled tasks.
 */
export declare function maybeDiscoverGuest(state: WorldState, e: DomainEvent): void;
/** P1.1: explicit host-attested co-presence; anonymous attendees are NOT
 * persistent identities until a contact event is actually committed. */
export declare function canAdmitGuest(state: WorldState): boolean;
export declare function admitOpportunityGuest(state: WorldState, e: DomainEvent, o: Opportunity, r: RecognizeRequest): void;
/** Pure projection: inactivity has no per-guest tick, API call, or event explosion. */
export declare function guestPhase(guest: Guest, at: number): 'CITY' | 'FRONTIER' | 'ARCHIVED' | 'MOVED_AWAY';
export declare function populationView(state: WorldState): {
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
        origin: GuestOrigin;
        phase: "MOVED_AWAY" | "ARCHIVED" | "CITY" | "FRONTIER";
        tier: import("./contact-lifecycle.js").ContactTier;
        fullAgent: boolean;
        lastMetAt: number;
    }[];
    estimatedGuestLLMCalls: number;
    estimatedGuestSchedulerTasks: number;
};
export declare function validatePopulation(state: WorldState): void;
