export { effectiveDomainProfile } from './domain-effective-profile.js';
import type { Change } from './types.js';
import type { DomainStateV2, DomainEventV2, DomainPerson } from './domain-v2.js';
import type { ClaimProofEvent } from './belief-revision.js';
import type { PortableTrait } from './portable-personality.js';
import type { PortableDevelopment } from './portable-memory.js';
export type KnowledgeType = 'EXPERIENCED' | 'OBSERVED' | 'REPORTED' | 'INFERRED';
export interface DomainMemoryConfig {
    schemaVersion: 1;
    ruleVersion: 1 | 2 | 3 | 4;
    observePublicActions: boolean;
    episodeLimit: number;
    summaryLimit: number;
    beliefLimit: number;
    reportGrants: {
        senderId: string;
        recipientId: string;
    }[];
}
export type DomainMemoryOptions = Partial<DomainMemoryConfig>;
export declare const DEFAULT_DOMAIN_MEMORY: DomainMemoryConfig;
export interface MemoryProposition {
    scope: 'ACTOR' | 'TARGET' | 'NEED';
    subjectId: string;
    attribute: string;
    value: number;
    asOfEventId: string;
}
export interface DomainMemoryRecord {
    id: string;
    ownerId: string;
    sourceEventId: string;
    memoryEventId: string;
    perceptionEventId: string | null;
    at: number;
    contextId: string;
    subjectId: string;
    actionId: string | null;
    outcome: 'RUNNING' | 'COMPLETED' | 'FAILED' | null;
    entities: string[];
    validUntil: number | null;
    kind: 'EPISODE' | 'REPORT' | 'INFERENCE' | 'SUMMARY';
    knowledgeType: KnowledgeType;
    originKnowledgeType: KnowledgeType;
    summary: string;
    topic: string;
    importance: number;
    valence: number;
    confidence: number;
    status: 'CONFIRMED' | 'UNCONFIRMED' | 'DISPUTED';
    sensitivity: 'PRIVATE';
    propositions: MemoryProposition[];
    evidenceIds: string[];
    derivedFrom: string[];
    reportChain: string[];
    contradictionIds: string[];
    appraisalBasis: null | {
        curiosity: number;
        persistence: number;
        stress: number | null;
        energy: number | null;
    };
}
interface BeliefAlternative {
    value: number;
    confidence: number;
    knowledgeType: KnowledgeType;
    memoryIds: string[];
    evidenceIds: string[];
}
export interface DomainBelief {
    key: string;
    scope: MemoryProposition['scope'];
    subjectId: string;
    attribute: string;
    asOfEventId: string;
    status: 'SUPPORTED' | 'UNCONFIRMED' | 'DISPUTED';
    alternatives: BeliefAlternative[];
    lastAt: number;
    lastEventId: string;
}
type Draft = Omit<DomainMemoryRecord, 'memoryEventId' | 'perceptionEventId'>;
interface PendingMemory {
    draft: Draft;
    needsPerception: boolean;
    perceptionEventId: string | null;
}
export interface DomainMemoryState {
    schemaVersion: 1;
    config: DomainMemoryConfig;
    byNpc: Record<string, {
        records: DomainMemoryRecord[];
        beliefs: Record<string, DomainBelief>;
    }>;
    pending: PendingMemory[];
    /** V2 only: private, bounded and event-derived personality adaptation. */
    development?: Record<string, PortableDevelopment>;
}
export type MemoryAction = {
    type: 'SHARE_MEMORY';
    actorId: string;
    memoryId: string;
    recipientId: string;
} | {
    type: 'INTERPRET_MEMORY';
    actorId: string;
    memoryId: string;
    propositionIndex: number;
    value: number;
} | {
    type: 'CONSOLIDATE_MEMORY';
    actorId: string;
};
export interface DomainRecallOptions {
    query?: string;
    subjectId?: string;
    actionId?: string;
    knowledgeType?: KnowledgeType;
    includeUnconfirmed?: boolean;
    limit?: number;
}
/** Return only the bound NPC's own development, never a public profile list. */
export interface DomainDevelopmentView {
    schemaVersion: 1;
    ruleVersion: 2 | 3 | 4;
    personId: string;
    at: number;
    baselineTraits: Record<PortableTrait, number>;
    effectiveTraits: Record<PortableTrait, number>;
    traitDeltas: Record<PortableTrait, number>;
    lastDay: number | null;
    pendingDays: {
        day: number;
        sourceEventId: string;
        signals: Record<PortableTrait, number>;
    }[];
    recentChanges: {
        at: number;
        before: Record<PortableTrait, number>;
        after: Record<PortableTrait, number>;
        evidenceIds: string[];
    }[];
}
export declare function ownDomainDevelopment(s: DomainStateV2, ownerId: string): DomainDevelopmentView | null;
export declare function validateDomainMemoryConfig(c: unknown, people: DomainPerson[]): asserts c is DomainMemoryConfig;
export declare function initialDomainMemory(config: DomainMemoryConfig, people: DomainPerson[]): DomainMemoryState;
/** Called after the verified source transition, while the same transaction is open.
 * A public feed alone never grants knowledge to distant/travelling/busy NPCs. */
export declare function queueExperience(s: DomainStateV2, before: DomainStateV2, e: DomainEventV2): void;
export declare function nextMemoryChange(s: DomainStateV2): Change | null;
export declare function applyMemoryDerived(s: DomainStateV2, e: DomainEventV2): void;
export declare function prepareMemoryAction(s: DomainStateV2, a: MemoryAction): Change;
export declare function applyMemoryAction(s: DomainStateV2, before: DomainStateV2, e: DomainEventV2): void;
export declare function recallDomainMemory(s: DomainStateV2, ownerId: string, options?: DomainRecallOptions): {
    memory: DomainMemoryRecord;
    score: number;
}[];
export declare function domainBeliefsFor(s: DomainStateV2, ownerId: string): DomainBelief[];
/** Opt-in read-only A2 view. Legacy version 1-3 beliefs stay untouched.
 * Proofs must come from canonical private WorldStore events, never a model. */
export declare function ownDomainClaimsFor(s: DomainStateV2, ownerId: string, proofs: ReadonlyMap<string, ClaimProofEvent>): import("./belief-revision.js").SubjectiveClaimView;
export declare function validateDomainMemoryState(s: DomainStateV2, configurationAlreadyChecked?: boolean): void;
