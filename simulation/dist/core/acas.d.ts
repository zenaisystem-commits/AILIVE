import type { WorldState } from './types.js';
export type CapabilityActionId = 'work.solo.v1' | 'social.request_support.v1' | 'social.seek_company.v1';
export type CapabilityExecutorKey = 'GOALS_JOBS_V1' | 'AUTONOMOUS_HELP_V1' | 'COMMUNICATION_V1';
export type CapabilityCategory = 'WORK' | 'SOCIAL';
export type OpportunitySource = {
    kind: 'GOAL_V1' | 'MODELED_NEED_V1';
    id: string;
};
export type CapabilityDefinitionV1 = Readonly<{
    contractVersion: 1;
    id: CapabilityActionId;
    category: CapabilityCategory;
    executorKey: CapabilityExecutorKey;
}>;
export type OpportunityEvaluationV1 = Readonly<{
    eligible: boolean;
    blockedBy: readonly string[];
}>;
export type ActionOpportunityV1 = Readonly<{
    contractVersion: 1;
    actionId: CapabilityActionId;
    actorId: string;
    targetId?: string;
    source: OpportunitySource;
    earliestAt: number;
    expiresAt: number;
    evaluation: OpportunityEvaluationV1;
}>;
export declare function capabilityDefinitions(): readonly CapabilityDefinitionV1[];
/** One actor, one authoritative snapshot, bounded to three read-only candidates.
 * Results are strictly internal diagnostics, never Public Presentation v1.
 * `at` must equal the authoritative snapshot minute; future intents are not
 * inferred from potentially stale positions, obligations or memory.
 */
export declare function inspectActionOpportunities(world: Readonly<WorldState>, actorId: string, at?: number): readonly ActionOpportunityV1[];
