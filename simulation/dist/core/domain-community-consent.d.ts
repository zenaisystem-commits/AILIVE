/** H0: explicit, event-sourced community consent for *proposed* changes.
 * This is a social authorization record, NOT a property title, construction
 * permit, material receipt or geometry publisher. No world mutation occurs.
 * Initially all residents in the proposal's frozen electorate must vote YES.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { SupplierResponseV1 } from './domain-supplier-directory.js';
export type CommunityVote = 'YES' | 'NO';
declare const POSITION_PREFERENCES: {
    readonly FREE_ROOM: "OFFER_ROOM";
    readonly NEED_LAPSED: "WAIT";
    readonly HOUSING_UNAVAILABLE: "WAIT";
    readonly OFFER_EXPIRED: "WAIT";
    readonly RESERVE_TOO_LOW: "WAIT";
    readonly CAPACITY_FULL: "BUILD";
};
type HousingPositionReason = keyof typeof POSITION_PREFERENCES;
export interface HousingPositionV1 {
    minute: number;
    preference: 'OFFER_ROOM' | 'WAIT' | 'BUILD';
    reason: HousingPositionReason;
    costCents: number;
    reserveCents: number;
    balanceCents: number;
}
export interface CommunityProposalV1 {
    id: string;
    areaId: 'courtyard-commons';
    summary: string;
    proposerId: string;
    createdAt: number;
    electorate: string[];
    votes: Record<string, CommunityVote>;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    housingProspectId?: string;
    positions?: Record<string, HousingPositionV1>;
}
export interface SupplierSearchV1 {
    proposalId: string;
    initiatorId: string;
    requestedAt: number;
    status: 'SEARCH_REQUESTED_NO_VERIFIED_LEAD';
}
export interface CommunityConsentStateV1 {
    schemaVersion: 1;
    proposals: Record<string, CommunityProposalV1>;
    supplierSearches?: Record<string, SupplierSearchV1>;
    supplierResponses?: Record<string, SupplierResponseV1>;
    archived?: {
        count: number;
        ids: string[];
        lastTrade: Record<string, {
            proposalId: string;
            attempt: number;
        }>;
    };
}
export type CommunityAction = {
    type: 'COMMUNITY_ARCHIVE';
    actorId: 'world';
} | {
    type: 'COMMUNITY_PROPOSE';
    actorId: string;
    proposalId: string;
    areaId: 'courtyard-commons';
    summary: string;
    housingProspectId?: string;
} | {
    type: 'COMMUNITY_POSITION';
    actorId: string;
    proposalId: string;
} | {
    type: 'COMMUNITY_VOTE';
    actorId: string;
    proposalId: string;
    vote: CommunityVote;
} | {
    type: 'COMMUNITY_SEARCH_SUPPLIER';
    actorId: string;
    proposalId: string;
} | {
    type: 'COMMUNITY_SUPPLIER_RESPOND';
    actorId: 'world';
    proposalId: string;
};
export declare const delegatedApproval: (p: CommunityProposalV1) => boolean;
export declare const supplierSearchAuthorized: (p: CommunityProposalV1, actorId: string, leaderId?: string) => boolean;
/** A position is based on the resident's own risk tolerance and shared evidence at the time of speaking. */
export declare function assessHousingPosition(s: DomainStateV2, proposal: CommunityProposalV1 | undefined, actorId: string): HousingPositionV1 | null;
export declare function prepareCommunityAction(s: DomainStateV2, a: CommunityAction): Change;
export declare function applyCommunityEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateCommunityConsent(s: DomainStateV2): void;
export {};
