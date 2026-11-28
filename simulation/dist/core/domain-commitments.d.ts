import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2, DomainPerson } from './domain-v2.js';
export interface SocialCommitmentConfigV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    maxRecords: number;
}
export interface SocialResponsePolicyV1 {
    schemaVersion: 1;
    baseScore: number;
    acceptThreshold: number;
    fulfilledBonus: number;
    missedPenalty: number;
    cancelledPenalty: number;
    lookbackMinutes: number;
    maxEvidence: number;
}
export interface SocialCommitmentConfigV2 {
    schemaVersion: 1;
    ruleVersion: 2;
    maxRecords: number;
    autoRespond: boolean;
    responsePolicy: SocialResponsePolicyV1;
}
/** Rule V3 is opt-in: autonomously generate a bounded, consent-based request from a real goal. */
export interface SocialCommitmentConfigV3 extends Omit<SocialCommitmentConfigV2, 'ruleVersion'> {
    ruleVersion: 3;
    initiative: {
        enabled: true;
        intervalMinutes: number;
        dueMinutes: number;
        maxOpenPerRequester: number;
        minPartnerScore: number;
    };
}
/** Rule V4: separate, explicitly accepted unsolicited help offers. */
export interface SocialCommitmentConfigV4 extends Omit<SocialCommitmentConfigV3, 'ruleVersion'> {
    ruleVersion: 4;
    offer: {
        enabled: true;
        intervalMinutes: number;
        dueMinutes: number;
        maxOpenPerOfferor: number;
        minPartnerScore: number;
    };
}
export type SocialCommitmentConfig = SocialCommitmentConfigV1 | SocialCommitmentConfigV2 | SocialCommitmentConfigV3 | SocialCommitmentConfigV4;
export declare const DEFAULT_SOCIAL_COMMITMENTS: SocialCommitmentConfigV1;
export declare const DEFAULT_SOCIAL_RESPONSE: SocialResponsePolicyV1;
export interface SocialDecisionEvidenceV1 {
    commitmentId: string;
    sourceEventId: string;
    memoryEventId: string;
    outcome: 'FULFILLED' | 'MISSED' | 'CANCELLED';
    contribution: number;
}
export interface PartnerExperienceV1 {
    partnerId: string;
    score: number;
    base: number;
    threshold: number;
    evidence: SocialDecisionEvidenceV1[];
}
export interface SocialResponseTraceV1 {
    schemaVersion: 1;
    actorId: string;
    partnerId: string;
    commitmentId: string;
    simMinute: number;
    response: 'ACCEPTED' | 'DECLINED';
    score: number;
    threshold: number;
    base: number;
    evidence: SocialDecisionEvidenceV1[];
}
export type SocialCommitmentStatus = 'PROPOSED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED' | 'FULFILLED' | 'MISSED';
export interface SocialCommitmentV1 {
    id: string;
    requesterId: string;
    promisorId: string;
    actionId: string;
    targetId: string | null;
    /** V4 only. An OFFER is initiated by the promisor and needs the beneficiary's consent. */
    origin?: 'REQUEST' | 'OFFER';
    contextId: string;
    dueAt: number;
    status: SocialCommitmentStatus;
    proposedAt: number;
    proposedEventId: string;
    responseEventId: string | null;
    acceptedAt: number | null;
    terminalAt: number | null;
    terminalEventId: string | null;
    proofEventId: string | null;
    cancelledBy: string | null;
}
export interface SocialCommitmentStateV1 {
    schemaVersion: 1;
    config: SocialCommitmentConfig;
    records: Record<string, SocialCommitmentV1>;
    /** Mandatory derived events must remain in the same SQLite transaction. */
    pending: {
        id: string;
        proofEventId: string;
    }[];
    /** Rule V2 only. Owner-only persisted reasons, never included in public projections or counterpart reads. */
    privateDecisions?: Record<string, SocialResponseTraceV1>;
}
export type SocialCommitmentAction = {
    type: 'PROPOSE_COMMITMENT';
    actorId: string;
    commitmentId: string;
    promisorId: string;
    actionId: string;
    targetId?: string;
    dueAt: number;
} | {
    type: 'OFFER_COMMITMENT';
    actorId: string;
    commitmentId: string;
    beneficiaryId: string;
    actionId: string;
    targetId?: string;
    dueAt: number;
} | {
    type: 'RESPOND_COMMITMENT';
    actorId: string;
    commitmentId: string;
    response: 'ACCEPTED' | 'DECLINED';
} | {
    type: 'CANCEL_COMMITMENT';
    actorId: string;
    commitmentId: string;
} | {
    type: 'DECIDE_COMMITMENT';
    actorId: string;
    commitmentId: string;
};
export declare function validateSocialConfig(config: unknown, people: DomainPerson[]): asserts config is SocialCommitmentConfig;
export declare function initialSocialCommitments(config: SocialCommitmentConfig): SocialCommitmentStateV1;
/** Only verified first-hand bilateral experience retained in the actor's private memory. */
export declare function evaluatePartnerExperience(s: DomainStateV2, actorId: string, partnerId: string, policyOverride?: SocialResponsePolicyV1, excludeCommitmentId?: string): PartnerExperienceV1;
export declare function evaluateSocialResponse(s: DomainStateV2, actorId: string, commitmentId: string): SocialResponseTraceV1;
/** Only the deciding NPC can inspect the persisted provenance of its own answer. */
export declare function ownSocialDecision(s: DomainStateV2, actorId: string, commitmentId: string): SocialResponseTraceV1 | null;
export declare function prepareSocialAction(s: DomainStateV2, a: SocialCommitmentAction): Change;
export declare function findVerifiedFulfillments(s: DomainStateV2, e: DomainEventV2): void;
export declare function nextSocialConsequence(s: DomainStateV2): Change | null;
export declare function applySocialChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function nextDueChange(s: DomainStateV2, task: {
    id: number;
    at: number;
    personId: string;
    commitmentId: string;
}): Change | null;
export declare function validateSocialState(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
/** Private on a bound NPC port; never called from snapshot/public events. */
export declare function ownSocialCommitments(s: DomainStateV2, personId: string): SocialCommitmentV1[];
/** Observed bilateral reliability, not unverified reported reputation. */
export declare function ownSocialExpectations(s: DomainStateV2, personId: string): {
    partnerId: string;
    accepted: number;
    fulfilled: number;
    missed: number;
    cancelled: number;
}[];
