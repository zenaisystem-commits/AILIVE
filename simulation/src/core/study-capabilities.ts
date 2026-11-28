/** Shared, read-only catalogue of seed-defined landmarks eligible for study.
 * Observation is not a work permission, production site or skill certificate.
 * Existing journal entries without studyObjectId keep their historical meaning.
 */
import {hasStructuredLandmarkEvidence} from './landmark-evidence.js';
export const STUDY_CAPABILITIES_V1=Object.freeze([
  Object.freeze({id:'house-workbench',contextId:'work',label:'Werkbank',capability:'CRAFTING',topic:'alltag:interesse:werkbank'}),
  Object.freeze({id:'house-pantry',contextId:'cafe',label:'Kühlschrank',capability:'FOOD_STORAGE',topic:'alltag:interesse:house-pantry'}),
  Object.freeze({id:'house-reading',contextId:'work',label:'Leseplatz',capability:'READING_SPACE',topic:'alltag:interesse:house-reading'}),
  Object.freeze({id:'yard-walk',contextId:'park',label:'Hof',capability:'OUTDOOR_EXPLORATION',topic:'alltag:interesse:yard-walk'})
]);
export const studyCapability=(id:string)=>STUDY_CAPABILITIES_V1.find(c=>c.id===id);
interface StudyMemory {ownerId:string;kind:string;status:string;knowledgeType:string;outcome:string|null;sourceEventId:string;perceptionEventId:string|null;contextId:string;at:number;topic:string;entities?:readonly string[];}
export function ownStudyEpisode(m:StudyMemory,personId:string,now:number):boolean{
 return m.ownerId===personId&&m.kind==='EPISODE'&&m.status==='CONFIRMED'&&m.knowledgeType==='EXPERIENCED'&&m.outcome==='COMPLETED'&&
  typeof m.sourceEventId==='string'&&!!m.sourceEventId&&typeof m.perceptionEventId==='string'&&!!m.perceptionEventId&&Number.isSafeInteger(m.at)&&m.at<=now;
}
export function structuredStudyDiscovery(m:StudyMemory,personId:string,now:number,objectId:string):{x:number;y:number}|null{
 const c=studyCapability(objectId),match=/^alltag:erkundung:(\d+):(\d+)$/.exec(m.topic);
 if(!c||!match||!ownStudyEpisode(m,personId,now)||now-m.at>2880||m.contextId!==c.contextId||!hasStructuredLandmarkEvidence(m,objectId))return null;
 const x=Number(match[1]),y=Number(match[2]);
 return Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&x<=127&&y<=127?{x,y}:null;
}
export function alreadyStudied(records:readonly StudyMemory[],personId:string,now:number,objectId:string,since:number):boolean{
 const c=studyCapability(objectId);
 return !!c&&records.some(m=>ownStudyEpisode(m,personId,now)&&m.topic===c.topic&&m.at>=since&&hasStructuredLandmarkEvidence(m,objectId));
}

/** A completed personal observation is a motive, not production permission. */
export function practiceStudyEvidence(records:readonly StudyMemory[],personId:string,now:number,objectId:string):StudyMemory|undefined{
 const c=studyCapability(objectId);
 return c&&records.filter(m=>ownStudyEpisode(m,personId,now)&&m.contextId===c.contextId&&m.topic===c.topic&&now-m.at<=2880&&hasStructuredLandmarkEvidence(m,objectId))
  .sort((a,b)=>b.at-a.at||(a.sourceEventId<b.sourceEventId?-1:a.sourceEventId>b.sourceEventId?1:0))[0];
}
