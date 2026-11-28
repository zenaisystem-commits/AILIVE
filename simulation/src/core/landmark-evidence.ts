export const STRUCTURED_LANDMARK_MARKER='landmark-evidence:v1';
const landmarkRef=(id:string)=>`landmark:${id}`;
export function landmarkEvidenceEntities(ids:readonly string[]):string[]{
  return [STRUCTURED_LANDMARK_MARKER,...ids.map(landmarkRef)];
}
/** A structured observation may name several visible landmarks. No text fallback
 * for these records, including an observation that saw no landmark. */
export function hasStructuredLandmarkEvidence(memory:{entities?:readonly string[]},id:string):boolean{
  return memory.entities?.includes(STRUCTURED_LANDMARK_MARKER)===true&&memory.entities.includes(landmarkRef(id));
}
export function isStructuredLandmarkExperience(memory:{entities?:readonly string[]}):boolean{
  return memory.entities?.includes(STRUCTURED_LANDMARK_MARKER)===true;
}

