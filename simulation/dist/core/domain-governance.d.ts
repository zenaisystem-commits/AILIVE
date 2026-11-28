import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const GOVERNANCE_EVENTS: readonly ["GovernanceFoundedV1", "GovernanceElectionOpenedV1", "GovernanceVoteCastV1", "GovernanceElectionClosedV1"];
interface Election {
    openedAt: number;
    closesAt: number;
    electorate: string[];
    votes: Record<string, string>;
}
interface ElectionResult {
    closedAt: number;
    winnerId: string | null;
    turnout: number;
    electorateSize: number;
}
export interface GovernanceState {
    leaderId: string;
    founderId: string;
    appointedAt: number;
    nextElectionAt: number;
    mandate: 'FOUNDING' | 'ELECTED';
    election: Election | null;
    lastResult: ElectionResult | null;
}
export type GovernanceAction = {
    type: 'GOVERNANCE_FOUND';
    actorId: 'world';
    draw: number;
} | {
    type: 'GOVERNANCE_OPEN_ELECTION' | 'GOVERNANCE_CLOSE_ELECTION';
    actorId: 'world';
} | {
    type: 'GOVERNANCE_VOTE';
    actorId: string;
    candidateId: string;
};
export declare function leadershipStyle(s: DomainStateV2): "COMMUNITY" | "SUPPLY" | "BUILD" | null;
export declare function prepareGovernanceAction(s: DomainStateV2, a: GovernanceAction): Change;
export declare function applyGovernanceEvent(s: DomainStateV2, type: string, actorId: string | null, p: Record<string, any>): void;
export declare function validateGovernance(s: DomainStateV2): void;
export {};
