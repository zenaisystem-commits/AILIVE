import type { DomainStateV2 } from './domain-v2.js';
import type { DomainMemoryRecord, KnowledgeType } from './domain-memory.js';
export interface DomainDecisionPolicyV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    memoryWindowMinutes: number;
    durationPenalty: number;
    completionBonus: number;
    failurePenalty: number;
    experienceWeight: number;
    observationWeight: number;
    reportWeight: number;
}
export type DomainDecisionOptions = Partial<DomainDecisionPolicyV1>;
export declare const DEFAULT_DOMAIN_DECISION: DomainDecisionPolicyV1;
export interface DecisionEvidenceV1 {
    memoryId: string;
    sourceEventId: string;
    memoryEventId: string;
    perceptionEventId: string | null;
    evidenceIds: string[];
    knowledgeType: KnowledgeType;
    status: DomainMemoryRecord['status'];
    outcome: 'COMPLETED' | 'FAILED';
    at: number;
    confidence: number;
    contribution: number;
}
export interface DecisionOptionV1 {
    actionId: string;
    allowed: boolean;
    reason: string | null;
    score: number | null;
    factors: {
        base: number;
        duration: number;
        memory: number;
    } | null;
    evidence: DecisionEvidenceV1[];
}
export interface DecisionTraceV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    personId: string;
    worldVersion: number;
    simMinute: number;
    targetId: string | null;
    chosenActionId: string | null;
    options: DecisionOptionV1[];
    uncertainty: 'NONE' | 'UNCONFIRMED_INFORMATION';
}
export declare function validateDomainDecisionPolicy(v: unknown): asserts v is DomainDecisionPolicyV1;
/** A fixed-size read, with no public feed, global memory lookup or mutation.
 * One canonical source can count only once even if it has been relayed many times.
 * No inference is promoted into confirmed knowledge; no memory may bypass a hard action gate. */
export declare function evaluateDomainDecision(s: DomainStateV2, personId: string, request?: {
    targetId?: string;
}): DecisionTraceV1;
export declare function whyNotDomainDecision(s: DomainStateV2, personId: string, actionId: string, options?: {
    targetId?: string;
}): {
    schemaVersion: 1;
    personId: string;
    actionId: string;
    chosenActionId: string | null;
    selected: boolean;
    reason: string | null;
    option: DecisionOptionV1;
    winningOption: DecisionOptionV1 | null;
    worldVersion: number;
    uncertainty: "NONE" | "UNCONFIRMED_INFORMATION";
};
