/** Public plant care is an ordinary elective resident task: real seeds,
 * walking, observed labour, single canonical event journal. */
import {civicGreenCandidates,civicGreenSite,civicGreenStage} from '../dist/core/domain-civic-green.js';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {careClosedFor,careBusy} from './care-view.mjs';
import {taskInterruption} from './task-interruption.mjs';

const SOFT=new Set(['CIVIC_GREEN_ASSIGN_UNAVAILABLE','CIVIC_GREEN_SITE_NOT_ELIGIBLE','CIVIC_GREEN_JOB_NOT_OWNED',
 'CIVIC_GREEN_WORK_NOT_AT_SITE','CIVIC_GREEN_JOB_STALE','CIVIC_GREEN_RELEASE_TOO_EARLY',
 'ACTION_BUSY','LOCAL_BUSY','LOCAL_SPACE_INVALID','CONTEXT_BUSY','CONTACT_BUSY','DOMAIN_ACTION_REJECTED']);
function submit(world,id,action,key){
 try{world.npc(id).submit({idempotencyKey:`civic-green-${key}-${id}-${world.frame().worldVersion}`,
  expectedVersion:world.frame().worldVersion,action:{actorId:id,...action}});return true;}
 catch(error){if(SOFT.has(error.code))return false;throw error;}
}
export function civicGreenOpportunity(world,layout,actor,{snapshot=world.frame(),care=world.careState(),candidates=null}={}){
 const available=candidates??civicGreenCandidates({construction:world.constructionState(),
  civicGreen:world.civicGreenState(),simMinute:snapshot.simMinute,garden:world.gardenState()});
 for(const candidate of available){
  const approach=findWaterStationApproach({snapshot,layout,personId:actor.id,
   station:{x:candidate.x,y:candidate.y},careClosed:careClosedFor(care,actor.id)});
  if(approach)return {...candidate,steps:approach.steps,target:approach.tile};
 }
 return null;
}
export function projectCivicGreen(world){
 const state=world.civicGreenState(),minute=world.frame().simMinute;
 const structures=world.constructionState()?.structures??{};
 return {schemaVersion:1,simMinute:minute,availableGardenSeeds:world.gardenState()?.seeds??0,
  reservesRequired:2,job:state?.job??null,
  beds:Object.values(state?.beds??{}).flatMap(b=>structures[b.structureId]?[{
   ...b,stage:civicGreenStage(b,minute),name:'Öffentliches Gemüse- und Kräuterbeet',
   meaning:'VERIFIED_PLANTING_NO_AUTOMATIC_YIELD'}]:[]),
  opportunities:civicGreenCandidates({construction:world.constructionState(),civicGreen:state,
   simMinute:minute,garden:world.gardenState()}).map(c=>({...c,reason:c.phase==='TEND'?'PFLEGEBEDARF':'BEWOHNER_GESTALTEN_GRUENFLAECHE'}))};
}
export function dispatchCivicGreen(world,layout,{allowNewAssignments=false,preferredActorId=null}={}){
 const green=world.civicGreenState(),job=green?.job,frame=world.frame();
 const care=world.careState(),water=world.waterState();
 if(job){
  const actor=frame.residents.find(a=>a.id===job.actorId);
  const interruption=taskInterruption(world,job.actorId);
  if(interruption)return;
  const elapsed=frame.simMinute-(job.observedAt??job.assignedAt);
  if(elapsed>=180){submit(world,job.actorId,{type:'CIVIC_GREEN_RELEASE'},'release');return;}
  if(!actor?.localTile||actor.localGoal||actor.transit||careBusy(care,actor.id)||
   water?.task?.actorId===actor.id||world.livelihoodState()?.active?.actorId===actor.id)return;
  const structure=world.constructionState()?.structures[job.structureId],site=structure&&civicGreenSite(structure);
  if(!site)return;
  if(actor.contextId==='park'&&Math.max(Math.abs(actor.localTile.x-site.x),Math.abs(actor.localTile.y-site.y))<=1){
   submit(world,actor.id,{type:'CIVIC_GREEN_STEP'},'step');return;
  }
  const approach=findWaterStationApproach({snapshot:frame,layout,personId:actor.id,station:site,
   careClosed:careClosedFor(care,actor.id)});
  if(approach)submit(world,actor.id,{type:'MOVE_LOCAL',x:approach.tile.x,y:approach.tile.y},'walk');
  return;
 }
 if(!allowNewAssignments||!preferredActorId)return;
 const actor=frame.residents.find(a=>a.id===preferredActorId);
 if(!actor)return;
 const choice=civicGreenOpportunity(world,layout,actor);
 if(choice)submit(world,actor.id,{type:'CIVIC_GREEN_ASSIGN',structureId:choice.structureId},'assign');
}
