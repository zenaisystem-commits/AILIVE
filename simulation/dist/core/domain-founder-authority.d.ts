import type { DomainStateV2, DomainSeedV3 } from './domain-v2.js';
import type { Change } from './types.js';
export declare const FOUNDER_SCOPES: readonly ["PROCUREMENT", "EXTERNAL_WORK", "ADMISSION"];
export type FounderScope = typeof FOUNDER_SCOPES[number];
export interface FounderAuthorityState {
    ruleVersion: 1 | 2;
    founderIds: string[];
    mandates: Record<string, Partial<Record<FounderScope, number>>>;
    approvals?: ConstructionApproval[];
}
export type FounderMandateAction = {
    type: 'FOUNDER_MANDATE_SET';
    actorId: string;
    scope: FounderScope;
    expiresAt: number | null;
};
export type ConstructionCommitment = {
    type: 'CONSTRUCTION_REGISTER';
    actorId: 'world';
    proposalId: string;
} | {
    type: 'CONSTRUCTION_ORDER';
    actorId: 'world';
    projectId: string;
};
export type FounderApprovalAction = {
    type: 'FOUNDER_CONSTRUCTION_APPROVE';
    actorId: string;
    commitment: ConstructionCommitment;
    maxCostCents: number;
    expiresAt: number;
} | {
    type: 'FOUNDER_CONSTRUCTION_REVOKE';
    actorId: string;
    commitment: ConstructionCommitment;
};
interface ConstructionApproval {
    actorId: string;
    commitment: ConstructionCommitment;
    terms: string;
    maxCostCents: number;
    expiresAt: number;
}
export declare const LARGE_CONSTRUCTION_COST_CENTS = 10000;
export declare function initialFounderAuthority(ids: string[], ruleVersion?: 1 | 2): FounderAuthorityState;
/** Migration provenance comes from the independently checked genesis, never
 * from a current population list or from an event's self-asserted roster. */
export declare function prepareFounderAuthorityMigration(s: DomainStateV2, genesis?: DomainSeedV3): Change;
/** Explicit policy upgrade after the independently verified V1 activation. */
export declare function prepareFounderApprovalUpgrade(s: DomainStateV2): Change;
export declare function founderHasMandate(s: DomainStateV2, id: string, scope: FounderScope): boolean;
export declare function assertFounderAction(s: DomainStateV2, type: string, actorId: string, action?: unknown): void;
export declare function prepareFounderMandate(s: DomainStateV2, a: FounderMandateAction): Change;
export declare function applyFounderMandate(s: DomainStateV2, actorId: string, p: {
    scope: FounderScope;
    expiresAt: number | null;
}): void;
export declare function validateFounderAuthority(s: DomainStateV2): void;
/** Domain event paths are rechecked during canonical replay, including events
 * with actorId=null whose original command was a trusted-world command. */
export declare function assertFounderEvent(s: DomainStateV2, type: string, actorId: string | null, p: Record<string, any>): void;
export declare function constructionCommitmentFromEvent(type: string, p: Record<string, any>): ConstructionCommitment | undefined;
export declare function prepareFounderApproval(s: DomainStateV2, a: FounderApprovalAction): Change;
export declare function applyFounderApproval(s: DomainStateV2, type: string, p: Record<string, any>, actorId: string | null): void;
export declare function consumeConstructionApproval(s: DomainStateV2, a: ConstructionCommitment, actorId?: string): void;
export {};
