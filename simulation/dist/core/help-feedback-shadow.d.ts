/** A2-02f: read-only, provenance-aware *hypothesis*, never a production decision or learning event.
 * Host-attested help and autonomous help share the same evidence schema, not the same agency claim.
 */
import type { DomainEvent, WorldState } from './types.js';
export declare const HELP_FEEDBACK_SHADOW_VERSION: 1;
export type HelpEvidenceMode = 'DIRECT_RECEIVED' | 'DIRECT_PERFORMED' | 'HEARD';
export interface HelpShadowEvidence {
    ownerId: string;
    counterpartId: string;
    rootEventId: string;
    memoryId: string;
    at: number;
    mode: HelpEvidenceMode;
    confidence: number;
    chain: string[];
    /** Hypothetical before time fading. Performing a favor is NOT evidence that the beneficiary helped. */
    proposedPoints: number;
    attribution: 'VERIFIED_HELP_PERFORMER' | 'SELF_PERFORMED' | 'SOURCED_SECONDHAND';
}
export interface HelpShadowScore {
    counterpartId: string;
    baseRelation: number;
    existingLearning: number;
    direct: number;
    hearsay: number;
    directAndBase: number;
    fullHypothesis: number;
    evidenceIds: string[];
    overlapSuppressed: string[];
}
/** Requires the complete, ordered trusted archive plus an already-validated state.
 * The archive is not silently repaired or inferred from memory text. */
export declare function extractHelpFeedbackEvidence(s: WorldState, events: readonly DomainEvent[], at?: number): HelpShadowEvidence[];
/** Positive evidence from one root is never added twice for the same owner/counterpart.
 * The source can be analyzed as rumor, but the default decision hypothesis excludes hearsay. */
export declare function rankHelpFeedbackShadow(s: WorldState, events: readonly DomainEvent[], ownerId: string, counterpartIds: readonly string[], at?: number, includeHearsay?: boolean): HelpShadowScore[];
