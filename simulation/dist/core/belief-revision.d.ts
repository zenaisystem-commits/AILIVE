/** ALW-LEARNING-001 / A2. Opt-in, read-only belief revision.
 * A proposition is a subjective interpretation of ONE dated world fact.
 * Different observations of a mutable resource must never be treated as
 * contradictory just because their values changed over time.
 *
 * The caller MUST supply proofs read from the canonical WorldStore, not from
 * an LLM, a public event feed, or another NPC's unverified text.
 * This module performs no writes, grants no actions and is not an event reducer.
 */
import type { DomainMemoryRecord, MemoryProposition, KnowledgeType } from './domain-memory.js';
export type ClaimStatus = 'HYPOTHESIS' | 'SUPPORTED' | 'DISPUTED' | 'STALE';
export type ClaimAlternativeStatus = 'HYPOTHESIS' | 'SUPPORTED' | 'DISPUTED' | 'REFUTED';
export interface ClaimProofEvent {
    worldId: string;
    seq: number;
    eventId: string;
    type: string;
    actorId: string | null;
    payload: Record<string, unknown>;
}
export interface ClaimAlternative {
    value: number;
    status: ClaimAlternativeStatus;
    knowledgeTypes: KnowledgeType[];
    sourceEventIds: string[];
    memoryEventIds: string[];
}
export interface ClaimAnchor {
    asOfEventId: string;
    status: ClaimStatus;
    alternatives: ClaimAlternative[];
}
export interface SubjectiveClaim {
    claimKey: string;
    scope: MemoryProposition['scope'];
    subjectId: string;
    attribute: string;
    contextId: string;
    /** Only the newest observed moment is current; older snapshots are not contradictions. */
    asOfEventId: string;
    status: ClaimStatus;
    alternatives: ClaimAlternative[];
    previousAnchors: {
        asOfEventId: string;
        status: 'STALE';
    }[];
}
export interface SubjectiveClaimView {
    schemaVersion: 1;
    policyVersion: 1;
    ownerId: string;
    worldId: string;
    at: number;
    authority: 'READ_ONLY_SUBJECTIVE';
    claims: SubjectiveClaim[];
}
/** Pure, bounded projection from already journaled private memory records.
 * This is NOT the legacy DomainBelief state and cannot rewrite it.
 * A new claim with the same (scope,subject,attribute,context) has a stable
 * identity independent of its time anchor. Time anchors remain distinct.
 */
export declare function projectSubjectiveClaims({ ownerId, worldId, simMinute, records, proofs, policyVersion, limit }: {
    ownerId: string;
    worldId: string;
    simMinute: number;
    records: readonly DomainMemoryRecord[];
    proofs: ReadonlyMap<string, ClaimProofEvent>;
    policyVersion?: number;
    limit?: number;
}): SubjectiveClaimView;
