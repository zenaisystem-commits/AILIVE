import {careClosedFor} from './care-view.mjs';
import {previewRoute} from './route-preview.mjs';

const categories = {
 ROAM:'MOVEMENT', STUDY:'LEARNING', REST:'SUPPLY', PANTRY:'SUPPLY', EAT:'SUPPLY',
 SOCIAL:'CONVERSATION', GARDEN:'WORK', WORK:'WORK', COOK:'COOK', MAINTAIN:'MAINTAIN',
 FURNISH_PROPOSE:'SPECIALIST', CONSTRUCTION_PROPOSE:'SPECIALIST'
};
const sameTile=(a,b)=>a?.x===b.x&&a?.y===b.y;
export const ROUTE_RETRIED='MOVE_RETRIED_AFTER_BLOCK';

/** Compose actor-scoped options from the existing feasibility providers. */
export function actionChoices(choices,intent){
 const category=categories[intent.kind];
 if(!category)return [];
 return choices.filter(choice=>choice.personId===intent.personId&&categories[choice.kind]===category);
}

export function routeFailure(world,snapshot,intent,target){
 if(!target)return null;
 return world.localSpaceState()?.navigationFailures?.[intent.personId]?.findLast(entry=>
  entry.at>intent.updatedAt&&entry.expiresAt>snapshot.simMinute&&sameTile(entry.target,target))??null;
}

/** Help for a confirmed movement failure. Only retry the original known
 * target if it is reachable now. The normal movement command still validates it.
 */
export function blockedRouteHelp(world,layout,snapshot,intent,target,care,remainingMinutes){
 if(intent.stage!=='ACTIVE'||intent.reason!=='MOVE_REQUESTED'||!target||
    !['ROAM','REST'].includes(intent.kind))return null;
 const failure=routeFailure(world,snapshot,intent,target);
 if(!failure)return null;
 const route=previewRoute({snapshot,layout,personId:intent.personId,target,
  careClosed:careClosedFor(care,intent.personId)});
 return {category:'HELP',reason:failure.reason,canRetry:route.status==='REACHABLE'&&route.steps<=remainingMinutes,
  worldVersion:snapshot.worldVersion};
}

/**
 * Read-only coordination of optional intentions per resident. A Mind heartbeat
 * is NOT a global pause signal: only residents with an open intention are
 * reserved. This is a scheduling boundary, not an action authority or a
 * second task ledger. Canonical WorldStore checks remain mandatory.
 */
export function residentDecisionSchedule(snapshot,openIntents=[],executableIntents=[]){
 if(!Array.isArray(snapshot?.residents)||!Array.isArray(openIntents)||!Array.isArray(executableIntents))
  throw new TypeError('INVALID_RESIDENT_DECISION_INPUT');
 const residents=new Set(snapshot.residents.map(actor=>actor.id));
 const reserved=new Set(openIntents.filter(intent=>residents.has(intent.personId)&&
  ['REGISTERED','ACTIVE'].includes(intent.stage)).map(intent=>intent.personId));
 const preferred={WORK:null,GARDEN:null};
 for(const intent of executableIntents){
  if(!residents.has(intent.personId)||!reserved.has(intent.personId))continue;
  if((intent.kind==='WORK'||intent.kind==='GARDEN')&&preferred[intent.kind]===null)
   preferred[intent.kind]=intent;
 }
 return {schemaVersion:1,worldVersion:snapshot.worldVersion,simMinute:snapshot.simMinute,
  reservedActorIds:[...reserved].sort(),
  fallbackActorIds:snapshot.residents.map(a=>a.id).filter(id=>!reserved.has(id)),
  preferred};
}
