/** Public SDK contract for host applications (v1). Never hand out a WorldStore. */
import type { Action, Seed } from '../core/types.js';
import type { WorldSnapshotV1, EventFeedV1, CharacterPublicStatusV1 } from '../read-models/public.js';
export type WorldId = string;
export type NpcId = string;
export interface SimulationCommandV1 {
    idempotencyKey: string;
    action: Action;
    expectedVersion?: number;
    mandateId?: string;
}
export interface AdvanceRequestV1 {
    idempotencyKey: string;
    minutes: number;
    expectedVersion: number;
}
export interface PublicReadOptionsV1 {
    after?: number;
    limit?: number;
}
export interface WorldReadPortV1 {
    snapshot(options?: PublicReadOptionsV1): WorldSnapshotV1;
    events(options?: PublicReadOptionsV1): EventFeedV1;
    character(id: string): CharacterPublicStatusV1;
}
export interface ActorCommandPortV1 {
    submit(command: SimulationCommandV1): unknown;
    recall(filter?: {
        subjectId?: string;
        limit?: number;
    }): unknown;
    /** Own profile only (host controller, never a public read). */
    personality(): import('../core/portable-personality.js').PortablePersonalityProfile | null;
    /** Own learned overlay/expectations, never a public character projection. */
    development(): ReturnType<typeof import('../core/portable-memory.js').portableDevelopmentFor>;
    explainHelpResponse(requestId: string): ReturnType<typeof import('../core/social.js').explainHelpResponse>;
    suggestHelpResponse(requestId: string): 'ACCEPTED' | 'DECLINED' | 'COUNTER';
}
export interface HostWorldPortV1 extends WorldReadPortV1 {
    advance(request: AdvanceRequestV1): {
        receipt: unknown;
        snapshot: WorldSnapshotV1;
    };
    npc(personId: NpcId): ActorCommandPortV1;
    player(credential: unknown): ActorCommandPortV1;
    verify(): unknown;
    companion(personId: NpcId): unknown;
}
export interface CreateWorldOptionsV1 {
    schedulerSeed?: number;
    enableScheduler?: boolean;
    venueDefinitions?: {
        locationId: string;
        capabilities: Array<'CONVERSATION' | 'SOCIAL' | 'MUSIC' | 'DANCE' | 'QUIET' | 'ERRANDS'>;
        opensAt: number;
        closesAt: number;
    }[];
}
export interface LivingCoreV1 {
    readonly apiVersion: '1.0.0';
    createWorld(seed: import('../core/domain-v2.js').DomainSeedV3, options?: import('./domain-contracts.js').CreateDomainWorldOptionsV2): import('./domain-contracts.js').DomainWorldPortV2;
    /** Atomic bootstrap. Matching 0.4.1 creation retries return the current world;
     * conflicting inputs fail. Older/imported worlds must be opened via world(). */
    createWorld(seed: Seed, options?: CreateWorldOptionsV1): HostWorldPortV1;
    world(worldId: WorldId): HostWorldPortV1;
    world(worldId: WorldId, options: {
        domainContractVersion: 2;
    }): import('./domain-contracts.js').DomainWorldPortV2;
    /** Trusted-host only; never expose these methods to an actor or LLM. */
    enableFounderAuthority(worldId: WorldId): unknown;
    upgradeFounderApprovalPolicy(worldId: WorldId): unknown;
    upgradeActionLedger(worldId: WorldId): unknown;
    upgradeActionLedgerV3(worldId: WorldId): unknown;
    actionReceipt(worldId: WorldId, executionId: string): unknown;
    /** Trusted root only. Never return the private reconstructed state to an actor port. */
    createVerifiedCheckpoint(worldId: WorldId): {
        seq: number;
        hash: string;
        attestation: 'HMAC-SHA256';
        prefixHash: string;
    };
    restoreVerifiedCheckpoint(worldId: WorldId, options?: {
        allowStrictFallback?: boolean;
    }): {
        state: unknown;
        mode: 'VERIFIED_CHECKPOINT' | 'STRICT_FALLBACK';
        eventsReplayed: number;
        checkpointVersion?: number;
    };
    /** Trusted host only. Run synchronous world commands in one transaction. */
    runHostTransaction<T>(step: () => T): T;
    close(): void;
}
/**
 * Trusted host: authenticates credential and resolves actual player personId.
 * It must never trust roles, viewerId or personId supplied inside client actions.
 */
export type AuthorizePlayerV1 = (credential: unknown, context: {
    worldId: string;
}) => string | null;
export interface LivingCoreFactoryOptionsV1 {
    databaseFile?: string;
    authorizePlayer?: AuthorizePlayerV1;
    /** 32+ bytes, provided securely by the host; never stored inside SQLite or a save. */
    checkpointKey?: string | Uint8Array;
}
export declare function createLivingCore(options?: LivingCoreFactoryOptionsV1): LivingCoreV1;
export { createPortableSeedV2 } from './portable-seed.js';
export { createDomainSeedV3 } from './domain-seed.js';
export type { DomainSeedV3, WorldContext, DomainWorldInput } from './domain-seed.js';
export type { WorldInteractionConfigV1, WorldInteractionConfigV2, WorldInteractionConfigV3, WorldInteractionConfig, WorldObjectV1, WorldInteractionTraceV1, WorldInteractionOptionV1 } from '../core/domain-world-interactions.js';
export type { DomainContactConfigV1, DomainContactConfigV2, DomainContactConfigV3, DomainContactConfig, DirectedRelationshipV1, DomainContactAction, DomainContactRecordV1, ContactEvaluationV1 } from '../core/domain-contacts.js';
export type { SocialCommitmentAction, SocialCommitmentV1, SocialCommitmentConfigV1, SocialCommitmentConfigV2, SocialCommitmentConfig, SocialResponseTraceV1, SocialCommitmentStatus } from '../core/domain-commitments.js';
export type { DomainActorPortV2, DomainWorldPortV2, CreateDomainWorldOptionsV2 } from './domain-contracts.js';
export type { ActionPackV1, ActionDefinitionV1, ExecuteActionV1, NumericConditionV1, NumericEffectV1, ActionExecutionV1 } from '../core/capabilities.js';
export type { DomainMemoryConfig, DomainDevelopmentView, DomainMemoryOptions, DomainMemoryRecord, DomainRecallOptions, DomainBelief, MemoryAction, KnowledgeType } from '../core/domain-memory.js';
export type { DomainContactConfigV4, DomainContactConfigV5, DomainContactConfigV6, ContactAttentionTraceV1, DirectedReliabilityV1 } from '../core/domain-contacts.js';
export type { SocialVisitConfigV1, SocialVisitConfigV2, SocialVisitConfigV3, SocialVisitConfigV4, SocialVisitConfigV5, SocialVisitConfigV6, SocialVisitConfigV7, SocialVisitConfigV8, SocialVisitConfigV9, SocialVisitConfig, WorkFairnessStateV1, WorkChoiceOptionV4, WorkChoiceTraceV4, WorkChoicePolicyV4, RestRecoveryPolicyV5 } from '../core/domain-visits.js';
export type { SocialCommitmentConfigV3, SocialCommitmentConfigV4 } from '../core/domain-commitments.js';
export type { DomainDecisionPolicyV1, DomainDecisionOptions, DecisionTraceV1, DecisionOptionV1 } from '../core/domain-decision.js';
export type { DomainPlanningPolicyV1, DomainPlanningPolicyV2, DomainPlanningPolicyV3, DomainPlanningPolicyV4, DomainPlanningPolicyV5, DomainPlanningOptions, PlanTraceV1, PlanTraceV2, PlanTraceV3, PlanTraceV4, PlanTraceV5 } from '../core/domain-planning.js';
