import type { SocialExperienceBridge } from './social-experience.js';
import type { Change, DomainEvent, WorldState } from './types.js';
import type { PersonalityProfileV2 } from './personality-v2.js';
import type { Opportunity } from './social-opportunity.js';
export declare const GRAPH_LIMITS: Readonly<{
    edges: 8192;
    histories: 512;
    pairsPerResolution: 12;
    pairGap: 360;
}>;
export declare const GRAPH_EVENTS: Set<string>;
export interface SocialEdge {
    fromId: string;
    toId: string;
    affinity: number;
    trust: number;
    familiarity: number;
    closeness: number;
    meetings: number;
    firstAt: number;
    lastAt: number;
    sourceEventId: string;
    lastEventId: string;
    sourceOpportunityId: string | null;
    firstLocationId: string;
    sourceKind: string;
}
export interface SharedHistory {
    id: string;
    kind: 'SCHOOL' | 'FAMILY' | 'ACQUAINTANCE';
    personIds: [string, string];
    label: string;
    eventId: string;
    at: number;
}
export interface SocialGraph {
    schemaVersion: 1;
    ruleVersion: 1;
    enabledByEventId: string;
    experienceBridge?: SocialExperienceBridge;
    presence: Record<string, {
        at: number;
        locationId: string;
    }>;
    profiles: Record<string, PersonalityProfileV2>;
    edges: Record<string, SocialEdge>;
    histories: Record<string, SharedHistory>;
}
export interface HistoryRequest {
    id: string;
    kind: 'SCHOOL' | 'FAMILY' | 'ACQUAINTANCE';
    personIds: [string, string];
    label: string;
}
export type GraphInteraction = 'AUTO' | 'CONVERSATION' | 'SHARED_ACTIVITY' | 'SUPPORT' | 'CONFLICT';
export interface GraphEncounterRequest {
    opportunityId: string;
    personIds: [string, string];
    interaction: GraphInteraction;
}
export declare const edgeKey: (a: string, b: string) => string;
export declare function socialHash(s: string): number;
export declare function guestFor(state: WorldState, id: string): import("./population.js").Guest | undefined;
export declare function isSocialPerson(state: WorldState, id: string, sketches?: boolean): boolean;
export declare function prepareGraphEnable(state: WorldState): Change;
export declare function prepareSharedHistory(state: WorldState, r: HistoryRequest): Change;
/** Materialized attendees keep their source identity within this opportunity. */
export declare function opportunityAttendees(state: WorldState, o: Opportunity): string[];
export declare function prepareGraphEncounter(state: WorldState, r: GraphEncounterRequest): Change;
export declare function prepareGraphResolution(state: WorldState, r: {
    opportunityId: string;
}): Change;
export declare function applyGraphEvent(state: WorldState, event: DomainEvent): void;
/** Called only after the validated P1.1 identity-admission reducer. */
export declare function recognizeGraphContact(state: WorldState, event: DomainEvent): void;
export declare function graphView(state: WorldState, ownerId?: string): {
    schemaVersion: number;
    simMinute: number;
    ownerId: string | null;
    edges: {
        recentFamiliarity: number;
        recentCloseness: number;
        phase: string;
        fromId: string;
        toId: string;
        affinity: number;
        trust: number;
        familiarity: number;
        closeness: number;
        meetings: number;
        firstAt: number;
        lastAt: number;
        sourceEventId: string;
        lastEventId: string;
        sourceOpportunityId: string | null;
        firstLocationId: string;
        sourceKind: string;
    }[];
};
export declare function validateGraph(state: WorldState): void;
export declare function prepareGraphEvent(state: WorldState, type: string, p: Record<string, unknown>): Change;
