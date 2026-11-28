import type { ActionOpportunityV1, CapabilityActionId } from './acas.js';
import type { WorldState } from './types.js';
export declare const ACAS_SHADOW_MODEL: "ACAS_UTILITY_SHADOW_V1";
export type ActionUtilityTermsV1 = Readonly<{
    urgency: number;
    expectedValue: number;
    socialAffinity: number;
    continuity: number;
    effortPenalty: number;
}>;
export type RankedActionV1 = Readonly<{
    actionId: CapabilityActionId;
    actorId: string;
    targetId?: string;
    source: ActionOpportunityV1['source'];
    eligible: boolean;
    blockedBy: readonly string[];
    reasonCodes: readonly string[];
    utility: number | null;
    terms: ActionUtilityTermsV1 | null;
}>;
export type ActionShadowDecisionV1 = Readonly<{
    contractVersion: 1;
    model: typeof ACAS_SHADOW_MODEL;
    actorId: string;
    at: number;
    inspected: number;
    eligible: number;
    selected: RankedActionV1 | null;
    ranked: readonly RankedActionV1[];
    blocked: readonly RankedActionV1[];
}>;
/** ASCII tie-breaking is independent of source iteration and host locale. */
export declare function compareRankedActionScores(a: RankedActionV1, b: RankedActionV1): number;
/** All snapshots are evaluated with the existing ACAS-1 domain gates.
 *   `topK`: 1..3; the current catalog can produce at most 3 candidates.
 *   Re-querying the same snapshot is bit-for-bit repeatable. No random samples,
 *   language models, writes, scheduler clock overrides or persisted decisions.
 *   Missing/invalid actor/time => null (never an autonomous player choice).
 */
export declare function evaluateActionChoices(s: Readonly<WorldState>, actorId: string, options?: Readonly<{
    at?: number;
    topK?: number;
}>): ActionShadowDecisionV1 | null;
