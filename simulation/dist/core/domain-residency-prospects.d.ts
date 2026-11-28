import type { Change } from './types.js';
import type { DomainStateV2 } from './domain-v2.js';
export type ProspectStatus = 'ASKED' | 'INTERESTED' | 'DECLINED' | 'SUPPORTED' | 'REJECTED';
export type ProspectVote = 'YES' | 'NO';
export interface ResidentProspect {
    id: string;
    contactId: string;
    name: string;
    visitId: string;
    sponsorId: string;
    purpose: 'RESIDENCE';
    status: ProspectStatus;
    openedAt: number;
    respondedAt: null | number;
    responseReason: null | 'KNOWN_PERSON' | 'NEEDS_MORE_CONTACT';
    electorate: string[];
    votes: Record<string, ProspectVote>;
}
export interface ResidencyProspectLedger {
    schemaVersion: 1;
    items: ResidentProspect[];
}
export type ResidencyProspectAction = {
    type: 'RESIDENCE_EXPLORE';
    actorId: string;
    visitId: string;
} | {
    type: 'RESIDENCE_GUEST_CONSIDER';
    actorId: 'world';
} | {
    type: 'RESIDENCE_VOTE';
    actorId: string;
    prospectId: string;
    vote: ProspectVote;
};
export declare function meetingsNeededForInterest(contactId: string): number;
export declare function residencyProspectDue(s: DomainStateV2): boolean;
export declare function prepareResidencyProspect(s: DomainStateV2, a: ResidencyProspectAction): Change;
export declare function applyResidencyProspect(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateResidencyProspects(s: DomainStateV2): void;
