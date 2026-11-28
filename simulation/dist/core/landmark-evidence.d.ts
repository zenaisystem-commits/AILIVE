export declare const STRUCTURED_LANDMARK_MARKER = "landmark-evidence:v1";
export declare function landmarkEvidenceEntities(ids: readonly string[]): string[];
/** A structured observation may name several visible landmarks. No text fallback
 * for these records, including an observation that saw no landmark. */
export declare function hasStructuredLandmarkEvidence(memory: {
    entities?: readonly string[];
}, id: string): boolean;
export declare function isStructuredLandmarkExperience(memory: {
    entities?: readonly string[];
}): boolean;
