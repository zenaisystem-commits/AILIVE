/** AP06.5: advisory host policy. Never changes canonical evidence, authority,
 * needs thresholds or replay rules. A fresh short observation can defer only
 * optional errands; emergency and committed supply policies are untouched. */
const STUDY_STEPS=new Set(['STUDY_AT_OBJECT_V1','STUDY_MINUTE_1_V1','STUDY_MINUTE_2_V1']);
export function shortStudyReserved(intent,actor,minute){
 return !!intent&&intent.kind==='STUDY'&&intent.stage==='ACTIVE'&&STUDY_STEPS.has(intent.reason)&&
  Number.isSafeInteger(minute)&&Number.isSafeInteger(intent.updatedAt)&&minute>=intent.updatedAt&&minute-intent.updatedAt<=1&&
  !!actor?.localTile&&actor.id===intent.personId&&!actor.localGoal&&!actor.transit&&!!intent.target&&
  actor.localTile.x===intent.target.x&&actor.localTile.y===intent.target.y;
}
export function reservedStudyActors(world){
 const frame=world.frame(),pending=world.cognitionState()?.intentLedger?.pending??{};
 return frame.residents.filter(a=>shortStudyReserved(pending[a.id],a,frame.simMinute)).map(a=>a.id);
}
// Consult existing canonical gate rather than replicating need/rest thresholds.
// This is a conservative preflight, not permission to execute or a guarantee
// that a long approach will remain feasible at arrival.
export function studyStartAllowed(world,personId){
 return world.constructionWorkerBlock(personId)===null;
}

/** A freshly observed V2 rest is an actor's own commitment, not idle time.
 * Only unsolicited peer approaches use this gate; care and necessities remain
 * free to interrupt. The canonical recovery evidence is still required. */
export function restObservationReserved(intent,actor,minute){
 return !!intent&&intent.kind==='REST'&&intent.stage==='ACTIVE'&&
  intent.traceId?.startsWith('goalpilot_leisure_rest_')&&/^LEISURE_REST_V2_\d+_\d+$/.test(intent.reason??'')&&
  actor?.id===intent.personId&&!!actor.localTile&&!actor.localGoal&&!actor.transit&&
  Number.isSafeInteger(minute)&&Number.isSafeInteger(intent.updatedAt)&&minute>=intent.updatedAt&&minute-intent.updatedAt<=1;
}

/** A just-arrived REST route is a commitment too. A fresh protected recovery
 * sample is required, not merely an intention or an occupied bed. This is a
 * read-only host scheduling hint; no rights or completion are granted. */
export function restCommitmentReserved(intent,actor,minute,audit){
 if(!intent||intent.kind!=='REST'||intent.stage!=='ACTIVE'||intent.personId!==actor?.id||
    !intent.traceId?.startsWith('goalpilot_leisure_rest_')||!actor.localTile||actor.localGoal||actor.transit||
    !Number.isSafeInteger(minute)||!Number.isSafeInteger(intent.simMinute)||minute<intent.simMinute||minute-intent.simMinute>90||
    !Number.isSafeInteger(intent.updatedAt)||intent.updatedAt>minute||
    audit?.rest!=='DAY_RECOVERY'||audit.task||audit.care||audit.action||audit.contact||audit.energy>67)return false;
 return intent.reason==='MOVE_REQUESTED'||restObservationReserved(intent,actor,minute);
}
/** Research-only arrival bridge: protect the first observation boundary, never
 * the approach itself. The same canonical 30-minute intent deadline applies;
 * urgent and preventive care gates must still pass. */
export function studyArrivalReserved(intent,actor,minute){
 return !!intent&&intent.kind==='STUDY'&&intent.stage==='ACTIVE'&&intent.reason==='MOVE_REQUESTED'&&
  typeof intent.traceId==='string'&&intent.traceId.startsWith('goalpilot_')&&
  Number.isSafeInteger(minute)&&Number.isSafeInteger(intent.simMinute)&&Number.isSafeInteger(intent.updatedAt)&&
  intent.simMinute<=intent.updatedAt&&intent.updatedAt<=minute&&minute-intent.simMinute<=30&&
  actor?.id===intent.personId&&!!actor.localTile&&!actor.localGoal&&!actor.transit&&!!intent.target&&
  actor.localTile.x===intent.target.x&&actor.localTile.y===intent.target.y;
}
export function reservedPersonalActors(world,{includeRest=false,includeStudyArrival=false,eligible=()=>true}={}){
 const frame=world.frame(),pending=world.cognitionState()?.intentLedger?.pending??{};
 const audit=includeRest&&Object.values(pending).some(i=>i.kind==='REST'&&i.stage==='ACTIVE')?world.activityAuditState().actors:{};
 return frame.residents.filter(a=>shortStudyReserved(pending[a.id],a,frame.simMinute)||
  (includeStudyArrival&&studyArrivalReserved(pending[a.id],a,frame.simMinute)&&eligible(a)&&studyStartAllowed(world,a.id))||
  (includeRest&&restCommitmentReserved(pending[a.id],a,frame.simMinute,audit[a.id])&&eligible(a))).map(a=>a.id);
}
