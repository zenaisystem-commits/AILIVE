export { opportunityKinds } from './social-opportunity-kinds.js';
import type { Change, DomainEvent, WorldState } from './types.js';
import type { GuestReaction } from './population.js';
export type OpportunityKind = 'PARTY' | 'WORKPLACE' | 'FRIEND_INTRO' | 'PUBLIC' | 'SHOPPING' | 'NEIGHBORHOOD' | 'SHARED_HOBBY' | 'PUBLIC_EVENT' | 'SCHOOL_REUNION' | 'FAMILY_CONNECTION' | 'STRANGER_CONVERSATION';
export interface OpportunityRequest {
    kind: OpportunityKind;
    locationId: string;
    participantIds: string[];
    sketchIds: string[];
    ambientCount: number;
    facilitatorId: string | null;
    guestIds?: string[];
    historyId?: string;
    witnessEventId?: string;
}
export interface RecognizeRequest {
    opportunityId: string;
    actorId: string;
    target: {
        kind: 'AMBIENT';
        seat: number;
    } | {
        kind: 'SKETCH';
        id: string;
    };
    reaction: GuestReaction;
    introducedById: string | null;
}
export interface Opportunity {
    eventId: string;
    at: number;
    expiresAt: number;
    kind: OpportunityKind;
    locationId: string;
    participantIds: string[];
    sketchIds: string[];
    ambientCount: number;
    facilitatorId: string | null;
    usedTargets: string[];
    guestIds?: string[];
    historyId?: string;
    witnessEventId?: string;
    graphResolved?: boolean;
}
export interface SocialOrigins {
    schemaVersion: 1;
    opportunities: Record<string, Opportunity>;
    registeredCount: number;
}
export declare function prepareOriginsEnable(state: WorldState): Change;
export declare function prepareOpportunity(state: WorldState, r: OpportunityRequest): Change;
export declare function prepareContactRecognition(state: WorldState, r: RecognizeRequest): Change;
export declare function applySocialOrigin(state: WorldState, e: DomainEvent): void;
export declare function validateOrigins(state: WorldState): void;
/** Never expose other people's encounters or personal reactions on a person-bound port. */
export declare function originView(state: WorldState, personId: string): {
    schemaVersion: number;
    personId: string;
    contacts: ({
        id: string;
        name: string;
        firstMetAt: number;
        locationId: string;
        sourceEventId: string;
        origin: {
            opportunityEventId: string;
            opportunityKind: string;
            introducedById: string | null;
            evidence: "HOST_ATTESTED";
            targetKey: string;
            historyEventId?: string;
        };
        sentences: string[];
    } | {
        id: string;
        name: string;
        firstMetAt: number;
        locationId: string;
        sourceEventId: string;
        origin: {
            opportunityEventId: string | null;
            opportunityKind: string;
            introducedById: null;
            evidence: string;
            targetKey: string;
        };
        sentences: string[];
    })[];
};
