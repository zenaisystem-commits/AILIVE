export { hasWorkTasks, hasWorkChoice, hasMeasuredRest, hasWorkFairness, hasSingleFairRelease, hasTemporalConsistencyV8, hasIndividualBehaviorV9 } from './domain-visit-versions.js';
import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2, WorldContext } from './domain-v2.js';
import type { ActionPackV1 } from './capabilities.js';
import type { DailyRoutineV2, RoutinePhaseV2 } from './domain-daily-routine.js';
export interface SocialVisitConfigV1 {
    schemaVersion: 1;
    ruleVersion: 1;
    enabled: true;
    intervalMinutes: number;
    needThreshold: number;
    maxRouteMinutes: number;
    dwellMinutes: number;
    venues: {
        contextId: string;
        appeal: number;
    }[];
}
export interface SocialVisitConfigV2 extends Omit<SocialVisitConfigV1, 'ruleVersion'> {
    ruleVersion: 2;
    routines: DailyRoutineV2[];
    minimumSocialMinutes: number;
    commuteBufferMinutes: number;
}
export interface WorkAssignmentV3 {
    personId: string;
    actionId: string;
    targetId?: string;
}
/** Work is a registered action with genuine capability checks and canonical effects. */
export interface SocialVisitConfigV3 extends Omit<SocialVisitConfigV2, 'ruleVersion'> {
    ruleVersion: 3;
    workTasks: WorkAssignmentV3[];
    minimumWorkEnergy: number;
    workBufferMinutes: number;
}
/** V4 adds multi-task, goal-weighted choice. Seed-stable rules; prior versions frozen. */
export interface WorkChoicePolicyV4 {
    schemaVersion: 1;
    minUtility: number;
    goalWeight: number;
    durationPenalty: number;
    energyPenalty: number;
    fatiguePenalty: number;
    promiseBonus: number;
}
export interface SocialVisitConfigV4 extends Omit<SocialVisitConfigV3, 'ruleVersion'> {
    ruleVersion: 4;
    workChoice: WorkChoicePolicyV4;
}
/** Versioned, home-only protected rest: measured in actual 30-model-minute spans. */
export interface RestRecoveryPolicyV5 {
    schemaVersion: 1;
    energyPer30Minutes: number;
    stressReliefPer30Minutes: number;
}
export interface SocialVisitConfigV5 extends Omit<SocialVisitConfigV4, 'ruleVersion'> {
    ruleVersion: 5;
    restRecovery: RestRecoveryPolicyV5;
}
/** Opt-in V6: deterministic contested-target scheduling. Older V1..V5 worlds are unchanged. */
export interface SocialVisitConfigV6 extends Omit<SocialVisitConfigV5, 'ruleVersion'> {
    ruleVersion: 6;
    workFairness: {
        schemaVersion: 1;
        retryDelayMinutes: number;
    };
}
/** V7 opt-in: limit release-triggered retries to a verified willing winner.
 * The V6 replay contract remains frozen. */
export interface SocialVisitConfigV7 extends Omit<SocialVisitConfigV6, 'ruleVersion'> {
    ruleVersion: 7;
}
/** Opt-in V8: consistent projected needs and immediate post-arrival scheduling. */
export interface SocialVisitConfigV8 extends Omit<SocialVisitConfigV7, 'ruleVersion'> {
    ruleVersion: 8;
}
/** Opt-in V9: trait-weighted venue selection, venue tags, cross-context commitment commute,
 * self-care home return, and individualized work choice/pacing. */
export interface SocialVisitConfigV9 extends Omit<SocialVisitConfigV8, 'ruleVersion' | 'venues'> {
    ruleVersion: 9;
    venues: {
        contextId: string;
        appeal: number;
        tags?: string[];
    }[];
    workBreakMinutes?: number;
}
/** V10 opt-in: one visit timer per NPC; protected arrival dwell and venue-tag stay parity. */
export interface SocialVisitConfigV10 extends Omit<SocialVisitConfigV9, 'ruleVersion'> {
    ruleVersion: 10;
}
export type SocialVisitConfig = SocialVisitConfigV10 | SocialVisitConfigV1 | SocialVisitConfigV2 | SocialVisitConfigV3 | SocialVisitConfigV4 | SocialVisitConfigV5 | SocialVisitConfigV6 | SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9;
export type SocialVisitConfigV3Plus = SocialVisitConfigV3 | SocialVisitConfigV4 | SocialVisitConfigV5 | SocialVisitConfigV6 | SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export type SocialVisitConfigV4Plus = SocialVisitConfigV4 | SocialVisitConfigV5 | SocialVisitConfigV6 | SocialVisitConfigV7 | SocialVisitConfigV8 | SocialVisitConfigV9 | SocialVisitConfigV10;
export interface WorkFairnessStateV1 {
    schemaVersion: 1;
    starts: Record<string, number>;
    lastStartedAt: Record<string, number | null>;
}
export interface WorkChoiceOptionV4 {
    actionId: string;
    targetId: string | null;
    eligible: boolean;
    whyNot: string | null;
    goalProgress: number;
    promiseValue: number;
    energyCost: number;
    fatigueCost: number;
    timeCost: number;
    utility: number | null;
    supportingCommitmentIds: string[];
    /** V9 only: variety bonus/penalty from persistence vs curiosity. */
    varietyBonus?: number;
}
export interface WorkChoiceTraceV4 {
    actorId: string;
    at: number;
    contextId: string;
    energy: number;
    phase: RoutinePhaseV2 | null;
    selectedActionId: string | null;
    selectedTargetId: string | null;
    reason: string;
    options: WorkChoiceOptionV4[];
}
export interface SocialVisitOptionV1 {
    destinationId: string;
    path: string[];
    travelMinutes: number;
    venueAppeal: number;
    rememberedPositive: number;
    rememberedRisk: number;
    recentVisitCost: number;
    effortCost: number;
    utility: number;
    supportingEventIds: string[];
    /** V9 only: interest overlap and curiosity novelty bonus. */
    interestBonus?: number;
    noveltyBonus?: number;
}
export interface SocialVisitTraceV1 {
    actorId: string;
    at: number;
    fromContextId: string;
    socialNeed: number;
    choice: 'TRAVEL' | 'STAY' | 'UNAVAILABLE';
    destinationId: string | null;
    firstHopId: string | null;
    stayUtility: number;
    options: SocialVisitOptionV1[];
    routinePhase?: RoutinePhaseV2 | 'COMMUTE_HOME' | 'COMMUTE_WORK' | 'COMMUTE_COMMITMENT' | 'SELF_CARE_HOME' | 'COMMUTE_MEETING';
    protectedDestinationId?: string | null;
}
export interface SocialVisitStateV1 {
    schemaVersion: 1;
    config: SocialVisitConfig;
    lastDecisions: Record<string, SocialVisitTraceV1>;
    /** The actor's own recent travel decisions, not observed location of others. */
    lastDepartures: Record<string, Record<string, number>>;
    workFairness?: WorkFairnessStateV1;
    /** V10 only: actor-owned arrival evidence for an enforced local dwell. */
    lastArrivals?: Record<string, {
        contextId: string;
        at: number;
    }>;
}
export declare function validateSocialVisitConfig(c: unknown, contexts: WorldContext[], people?: string[], actionPack?: ActionPackV1): asserts c is SocialVisitConfig;
export declare function initialSocialVisits(c: SocialVisitConfig): SocialVisitStateV1;
export declare function evaluateSocialVisit(s: DomainStateV2, actorId: string): SocialVisitTraceV1;
export declare function ownSocialVisitDecision(s: DomainStateV2, actorId: string): SocialVisitTraceV1 | null;
export declare function nextSocialVisitChange(s: DomainStateV2, task: {
    id: number;
    at: number;
    personId: string;
}): Change;
export declare function applySocialVisitChange(s: DomainStateV2, e: DomainEventV2): void;
export declare function validateSocialVisitState(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
/** Called by the WORK_ACTION scheduler branch, never by the host or a provider. */
export declare function selectScheduledWork(s: DomainStateV2, personId: string, at: number): WorkAssignmentV3 | null;
/** V7+ only: choose at most one willing recipient when a shared work target
 * becomes free. This is a read-only advisory decision, NOT a reservation:
 * the queued WORK_ACTION must still pass every gate at execution time. */
export declare function selectWorkReleaseRecipient(s: DomainStateV2, targetId: string, at: number): string | null;
/** Private, read-only V4+ work planner. Re-run at each WORK_ACTION task to replan
 * against canonical resources, fatigue, shift boundaries and new commitments.
 * A valid action is never a proof of a future completion. */
export declare function evaluateWorkChoice(s: DomainStateV2, personId: string, at?: number, ignoreFairness?: boolean, alreadyProjected?: boolean): WorkChoiceTraceV4;
