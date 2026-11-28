import type { DecisionEvidenceV1 } from './domain-decision.js';
import type { SocialDecisionEvidenceV1 } from './domain-commitments.js';
import type { DomainStateV2, DomainPerson } from './domain-v2.js';
import type { ActionPackV1, ActionScope } from './capabilities.js';
export interface DomainGoalV1 {
    id: string;
    scope: ActionScope;
    key: string;
    desired: number;
    weight: number;
    /** Omitted means every NPC. Host-defined applicability, not name-based rules. */
    personIds?: string[];
    /** Rule V5 only: optional partner whose verified experience scales this goal. */
    partnerId?: string;
}
export interface DomainPlanningPolicyV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    autoExecute: boolean;
    minUtility: number;
    maxCandidates: number;
    memoryWeight: number;
    durationPenalty: number;
    goals: DomainGoalV1[];
}
/** Explicit opt-in: V1's one-step policy and traces remain byte-for-byte stable. */
export interface DomainPlanningPolicyV2 extends Omit<DomainPlanningPolicyV1, 'ruleVersion'> {
    ruleVersion: 2;
    maxDepth: number;
    maxSearchNodes: number;
    stepPenalty: number;
}
/** Explicitly declared preferences: these do not create social facts or stochastic outcomes. */
export interface DomainGoalPriorityV3 {
    personId: string;
    goalId: string;
    multiplier: number;
}
export interface DomainCommitmentV3 {
    id: string;
    personId: string;
    goalId: string;
    dueAt: number;
    urgencyWindowMinutes: number;
    urgencyWeight: number;
    latePenalty: number;
    beneficiaryId?: string;
}
export interface DomainActionRiskV3 {
    actionId: string;
    exposure: number;
}
export interface DomainRiskProfileV3 {
    personId: string;
    aversion: number;
}
export interface DomainPlanningPolicyV3 extends Omit<DomainPlanningPolicyV2, 'ruleVersion'> {
    ruleVersion: 3;
    goalPriorities: DomainGoalPriorityV3[];
    commitments: DomainCommitmentV3[];
    actionRisks: DomainActionRiskV3[];
    riskProfiles: DomainRiskProfileV3[];
    switchPenalty: number;
}
/** New opt-in runtime rules. V3 is frozen for historic journal compatibility. */
export interface DomainPlanningPolicyV4 extends Omit<DomainPlanningPolicyV3, 'ruleVersion'> {
    ruleVersion: 4;
}
/** Rule V5: bilateral social commitments and verified partner experiences in goal planning. */
export interface DomainPlanningPolicyV5 extends Omit<DomainPlanningPolicyV4, 'ruleVersion'> {
    ruleVersion: 5;
    socialCommitmentBaseValue: number;
    socialCommitmentUrgencyWindowMinutes: number;
    socialCommitmentUrgencyBonus: number;
    socialCommitmentMissPenalty: number;
    relationshipGainPct: number;
    minPartnerWeightPct: number;
    maxPartnerWeightPct: number;
}
export type DomainPlanningPolicy = DomainPlanningPolicyV1 | DomainPlanningPolicyV2 | DomainPlanningPolicyV3 | DomainPlanningPolicyV4 | DomainPlanningPolicyV5;
export type DomainPlanningOptions = (Partial<Omit<DomainPlanningPolicyV1, 'goals'>> & Pick<DomainPlanningPolicyV1, 'goals'>) | (Partial<Omit<DomainPlanningPolicyV2, 'goals' | 'ruleVersion'>> & {
    ruleVersion: 2;
    goals: DomainGoalV1[];
}) | (Partial<Omit<DomainPlanningPolicyV3, 'goals' | 'ruleVersion'>> & {
    ruleVersion: 3;
    goals: DomainGoalV1[];
}) | (Partial<Omit<DomainPlanningPolicyV4, 'goals' | 'ruleVersion'>> & {
    ruleVersion: 4;
    goals: DomainGoalV1[];
}) | (Partial<Omit<DomainPlanningPolicyV5, 'goals' | 'ruleVersion'>> & {
    ruleVersion: 5;
    goals: DomainGoalV1[];
});
export declare const isMultiStepPlanning: (p?: DomainPlanningPolicy) => p is DomainPlanningPolicyV2 | DomainPlanningPolicyV3 | DomainPlanningPolicyV4 | DomainPlanningPolicyV5;
export declare const hasReviewHardening: (p?: DomainPlanningPolicy) => p is DomainPlanningPolicyV4 | DomainPlanningPolicyV5;
export interface PlanStepV2 {
    actionId: string;
    targetId: string | null;
}
export interface DomainIntentionV2 {
    schemaVersion: 1;
    createdAt: number;
    updatedAt: number;
    revision: number;
    remainingSteps: number;
    steps: PlanStepV2[];
}
export interface PlanTraceV2 extends Omit<PlanTraceV1, 'ruleVersion'> {
    ruleVersion: 2;
    steps: PlanStepV2[];
    plannedUtility: number | null;
    searchNodes: number;
    searchTruncated: boolean;
    scoreComponents: {
        goals: number;
        memory: number;
        duration: number;
        steps: number;
    } | null;
    activeIntention: DomainIntentionV2 | null;
}
export declare const DEFAULT_DOMAIN_PLANNING_V2: {
    readonly maxDepth: 3;
    readonly maxSearchNodes: 512;
    readonly stepPenalty: 2;
};
export declare const DEFAULT_DOMAIN_PLANNING_V3: {
    readonly goalPriorities: readonly [];
    readonly commitments: readonly [];
    readonly actionRisks: readonly [];
    readonly riskProfiles: readonly [];
    readonly switchPenalty: 0;
    readonly maxDepth: 3;
    readonly maxSearchNodes: 512;
    readonly stepPenalty: 2;
};
export declare const DEFAULT_DOMAIN_PLANNING_V5: {
    readonly socialCommitmentBaseValue: 100;
    readonly socialCommitmentUrgencyWindowMinutes: 60;
    readonly socialCommitmentUrgencyBonus: 50;
    readonly socialCommitmentMissPenalty: 150;
    readonly relationshipGainPct: 200;
    readonly minPartnerWeightPct: 0;
    readonly maxPartnerWeightPct: 300;
    readonly goalPriorities: readonly [];
    readonly commitments: readonly [];
    readonly actionRisks: readonly [];
    readonly riskProfiles: readonly [];
    readonly switchPenalty: 0;
    readonly maxDepth: 3;
    readonly maxSearchNodes: 512;
    readonly stepPenalty: 2;
};
export interface PlanTraceV3 extends Omit<PlanTraceV2, 'ruleVersion' | 'scoreComponents'> {
    ruleVersion: 3;
    scoreComponents: {
        goals: number;
        commitments: number;
        memory: number;
        duration: number;
        steps: number;
        risk: number;
        continuity: number;
        deadline: number;
    } | null;
    /** Declared obligation metadata only. No claim of verified social promises. */
    consideredCommitments: {
        id: string;
        goalId: string;
        dueAt: number;
        beneficiaryId: string | null;
        urgencyActive: boolean;
        fulfilled: boolean;
    }[];
    riskAssumptions: {
        actionId: string;
        exposure: number;
        aversion: number;
    }[];
}
export interface PlanTraceV4 extends Omit<PlanTraceV3, 'ruleVersion'> {
    ruleVersion: 4;
}
export interface PartnerExperienceTraceV1 {
    partnerId: string;
    score: number;
    base: number;
    weightPct: number;
    evidence: SocialDecisionEvidenceV1[];
}
export interface ConsideredSocialCommitmentV5 {
    id: string;
    partnerId: string;
    actionId: string;
    targetId: string | null;
    dueAt: number;
    urgencyActive: boolean;
    relationshipScore: number;
    partnerWeightPct: number;
    willFulfillInPlan: boolean;
    missedInPlan: boolean;
    evidence: SocialDecisionEvidenceV1[];
}
export interface PlanTraceV5 extends Omit<PlanTraceV4, 'ruleVersion' | 'scoreComponents'> {
    ruleVersion: 5;
    scoreComponents: {
        goals: number;
        relationship: number;
        commitments: number;
        socialCommitments: number;
        socialDeadline: number;
        memory: number;
        duration: number;
        steps: number;
        risk: number;
        continuity: number;
        deadline: number;
    } | null;
    consideredSocialCommitments: ConsideredSocialCommitmentV5[];
    partnerExperiences: PartnerExperienceTraceV1[];
}
export interface PlanGoalImpactV1 {
    goalId: string;
    before: number;
    after: number;
    desired: number;
    weight: number;
    contribution: number;
}
export interface PlanOptionV1 {
    actionId: string;
    targetId: string | null;
    allowed: boolean;
    reason: string | null;
    score: number | null;
    factors: {
        goals: number;
        memory: number;
        duration: number;
    } | null;
    impacts: PlanGoalImpactV1[];
    evidence: DecisionEvidenceV1[];
}
export interface PlanTraceV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    personId: string;
    worldVersion: number;
    simMinute: number;
    chosenActionId: string | null;
    chosenTargetId: string | null;
    minUtility: number;
    options: PlanOptionV1[];
    uncertainty: 'NONE' | 'UNCONFIRMED_INFORMATION';
}
export declare const DEFAULT_DOMAIN_PLANNING: Omit<DomainPlanningPolicyV1, 'goals'>;
export declare function validateDomainPlanningPolicy(value: unknown, people: DomainPerson[], pack: ActionPackV1): asserts value is DomainPlanningPolicy;
export declare function planDomainGoals(s: DomainStateV2, personId: string, request?: {
    targetId?: string;
}): PlanTraceV1 | PlanTraceV2 | PlanTraceV3 | PlanTraceV4 | PlanTraceV5;
