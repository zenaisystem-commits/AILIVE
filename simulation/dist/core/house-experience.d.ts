/** Verified household outcomes that deserve an owned episodic memory.
 * This is a pure projection of already-authorized journal events, not a new
 * action or a source of world facts. No memories for attempted work or moves.
 */
import type { DomainEventV2, DomainStateV2 } from './domain-v2.js';
export interface HouseholdExperience {
    ownerId: string;
    topic: string;
    summary: string;
    importance: number;
    valence: number;
    outcome?: 'COMPLETED' | 'FAILED';
    /** Structured references derived from the same verified observation as the summary. */
    landmarkIds?: string[];
}
export { STRUCTURED_LANDMARK_MARKER, landmarkEvidenceEntities, hasStructuredLandmarkEvidence, isStructuredLandmarkExperience } from './landmark-evidence.js';
export declare const INCIDENTAL_DISCOVERY_MARKER = "discovery:incidental:v1";
/** Autonomy V3: a real local step can yield a private discovery, without a ROAM
 * intent. The existing context-entry memory takes precedence at zone boundaries.
 * No new movement, interaction permission, or knowledge of invisible objects. */
export declare function incidentalLandmarkExperience(e: DomainEventV2, s: DomainStateV2, before: DomainStateV2): HouseholdExperience | null;
export declare function householdExperience(e: DomainEventV2, s?: DomainStateV2): HouseholdExperience | null;
