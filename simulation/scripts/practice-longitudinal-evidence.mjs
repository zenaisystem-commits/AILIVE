/** Research-only read model. Never writes memory, jobs, traits or permissions.
 * A sampled hypothesis is not proof of an actual decision or of causal learning. */
import {practiceProgress, PRACTICE_POLICY_V2} from '../dist/core/workshop-recipes.js';
import {practiceStudyEvidence, studyCapability} from '../dist/core/study-capabilities.js';
import {projectIndividualExperience} from '../sandbox-web/individual-experience-evidence.mjs';
import {reflectPracticeExperience, practiceReflectionAdjustment, interpretPracticeReflection, ownPracticePersonality} from '../sandbox-web/practice-reflection.mjs';
const recipeId='assembly:candle-set',station='house-workbench',contextId='work';
const byId=(a,b)=>a.id.localeCompare(b.id);
export function readPracticeLongitudinalSnapshot(world){
 const f=world.frame(),p=world.propertyState(),receipts=(p.workshop?.receipts??[]).filter(r=>r.purpose==='PRACTICE'&&r.recipeId===recipeId&&r.structureId===station).map(r=>({id:r.id,actorId:r.actorId,minute:r.minute,startedAt:r.startedAt,workedMinutes:r.workedMinutes,studyEventId:r.studyEventId,outputId:r.outputId})).sort(byId);
 const actors=f.residents.slice().sort(byId).map(a=>{
  const npc=world.npc(a.id),context={personId:a.id,recipeId,contextId,simMinute:f.simMinute,worldVersion:f.worldVersion};
  const own=projectIndividualExperience({npc,personId:a.id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion}),reflection=reflectPracticeExperience(own);
  const study=practiceStudyEvidence(npc.recall({query:studyCapability(station).topic,knowledgeType:'EXPERIENCED',includeUnconfirmed:false,limit:32}).map(x=>x.memory),a.id,f.simMinute,station);
  const progress=practiceProgress(receipts.map(r=>({...r,recipeId,purpose:'PRACTICE'})),a.id,recipeId,f.simMinute);
  // practiceProgress counts this station only here; the live cap counts all sites.
  const globalProgress=practiceProgress(p.workshop?.receipts??[],a.id,recipeId,f.simMinute);
  const h=reflection.hypotheses.find(h=>h.recipeId===recipeId&&h.contextId===contextId);
  const base=practiceReflectionAdjustment(reflection,context),interpretation=interpretPracticeReflection(reflection,context,ownPracticePersonality(npc,context));
  const episodes=own.episodes.filter(e=>e.category==='PRACTICE'&&e.topic===`alltag:praxis:${recipeId}`&&e.contextId===contextId).map(e=>({sourceEventId:e.sourceEventId,minute:e.minute,outcome:e.outcome}));
  return {id:a.id,studyEventId:study?.sourceEventId??null,houseCompletions:progress.completed,globalCompletions:globalProgress.completed,capReached:globalProgress.completed>=PRACTICE_POLICY_V2.maxCompleted,capAndCooldownAllow:globalProgress.eligible,requiredMinutes:globalProgress.requiredMinutes,episodes,recallLimited:own.saturatedQueries>0||own.conflictingSources>0,strategy:h?.strategy??null,certainty:h?.certainty??null,base,personalityAdjustment:interpretation.adjustment,response:interpretation.response};
 });
 return {minute:f.simMinute,version:f.worldVersion,receipts,actors};
}
export function summarizePracticeTimeline(samples){
 if(!Array.isArray(samples)||!samples.length)throw Error('PRACTICE_TIMELINE_EMPTY');
 const first=samples[0],last=samples.at(-1),ids=first.actors.map(a=>a.id),known=new Map(),episodes=new Map();
 if(new Set(ids).size!==ids.length)throw Error('PRACTICE_TIMELINE_ACTORS');
 const rows=Object.fromEntries(ids.map(id=>[id,{studyObserved:false,completedReceipts:0,completedEpisodes:0,failedEpisodes:0,provisionalSamples:0,nonzeroPreferenceSamples:0,personalityDifferenceSamples:0,preferenceWithCapAndCooldownSamples:0,transitions:[]} ]));
 let prev=null;
 for(const s of samples){
  if(!Number.isSafeInteger(s.minute)||!Number.isSafeInteger(s.version)||prev&&(s.minute<=prev.minute||s.version<prev.version)||JSON.stringify(s.actors.map(a=>a.id))!==JSON.stringify(ids))throw Error('PRACTICE_TIMELINE_ORDER');
  for(const r of s.receipts){if(!Object.hasOwn(rows,r.actorId)||r.minute>s.minute)throw Error('PRACTICE_TIMELINE_RECEIPT');const old=known.get(r.id);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('PRACTICE_TIMELINE_RECEIPT_CHANGED');if(!old){known.set(r.id,r);rows[r.actorId].completedReceipts++;}}
  for(const a of s.actors){const r=rows[a.id];r.studyObserved||=!!a.studyEventId;
   for(const e of a.episodes){const k=JSON.stringify([a.id,e.sourceEventId]),old=episodes.get(k);if(old&&JSON.stringify(old)!==JSON.stringify(e))throw Error('PRACTICE_TIMELINE_EPISODE_CHANGED');if(!old){episodes.set(k,e);if(e.outcome==='COMPLETED')r.completedEpisodes++;else if(e.outcome==='FAILED')r.failedEpisodes++;else throw Error('PRACTICE_TIMELINE_OUTCOME');}}
   if(a.certainty==='PROVISIONAL')r.provisionalSamples++;if(a.base!==0)r.nonzeroPreferenceSamples++;if(a.base!==a.personalityAdjustment)r.personalityDifferenceSamples++;if(a.base!==0&&a.capAndCooldownAllow)r.preferenceWithCapAndCooldownSamples++;
   const before=prev?.actors.find(x=>x.id===a.id);if(!before||before.strategy!==a.strategy||before.certainty!==a.certainty)r.transitions.push({minute:s.minute,strategy:a.strategy,certainty:a.certainty});
  }
  prev=s;
 }
 return {firstMinute:first.minute,lastMinute:last.minute,samples:samples.length,actors:rows,distinctReceipts:known.size,distinctEpisodes:episodes.size,coverage:'SAMPLED_OWN_RECALL_AND_HOUSE_RECEIPTS_NOT_DECISIONS_OR_COMPLETE_HISTORY'};
}
