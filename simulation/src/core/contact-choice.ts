/** P1.6-A2 observational contact-choice model. Pure, developer-local proof only.
 * The production scheduler/communication policy is NOT wired to this module.
 */
import type {AgentRuntime,Relationship,WorldState} from './types.js';
import type {Conversation} from './intelligence-types.js';
import {fadedScore,LEARNING_MIN_OBSERVATIONS,LEARNING_EVIDENCE_LIMIT} from './learning.js';
import {inWindow,isSleepingTime,localTime} from './daily-life.js';
import {retrieveMemories} from './memory.js';
import {contactAllowed} from './social-network.js';

export type ContactReason=Conversation['reason'];
export type ContactEligibilityStatus='NO_INTELLIGENCE'|'PENDING_DUE'|'QUIET_OR_BUSY'|'INITIATIVE_LIMIT'|'NO_ELIGIBLE_CONTACT'|'ELIGIBLE';
export interface EligibleContactCandidate {
  counterpartId:string; reason:ContactReason; memoryIds:string[];
  familiarity:number; trust:number; sympathy:number;
}
export interface ContactChoiceSnapshot {
  status:ContactEligibilityStatus; at:number; senderId:string;
  relationCount:number; availableRelations:number;
  candidates:EligibleContactCandidate[];
}
export interface ExperienceSignal {
  status:'ESTABLISHED'|'UNAVAILABLE'; source:'FIRST_HAND_APPRAISAL_LEDGER'|'NONE';
  effectiveScore:number|null; observations:number; evidenceIds:string[]; lastEventId:string|null;
}
export interface ContactChoiceScore {
  counterpartId:string; reason:ContactReason; memoryIds:string[];
  terms:{baseRelation:number; experience:number; reason:number};
  total:number; signal:ExperienceSignal;
}

const compareId=(a:string,b:string)=>a.localeCompare(b,'en');
/** Mirrors communication.ts eligibility before its legacy trust/sympathy ordering.
 * Intended for a read-only audit; parity is checked against committed MessageScheduled.
 */
export function collectEligibleContactCandidates(state:WorldState,agent:AgentRuntime,at:number):ContactChoiceSnapshot {
  const result:ContactChoiceSnapshot={status:'NO_INTELLIGENCE',at,senderId:agent.personId,relationCount:0,availableRelations:0,candidates:[]};
  const s=state.intelligence;
  if(!s||!s.mood[agent.personId]||state.people[agent.personId]?.kind!=='NPC')return result;
  const view={...state,simMinute:at,scheduler:{...state.scheduler,agents:{...state.scheduler.agents,[agent.personId]:agent}}};
  const quiet=isSleepingTime(view,agent.personId,at)||inWindow(localTime(view,agent.personId,at).minute,s.config.quietStart,s.config.quietEnd);
  // Deliberately matches existing priority: a due outgoing delivery blocks new initiations.
  if(s.pending.some(p=>p.senderId===agent.personId&&p.dueAt<=at)){
    result.status='PENDING_DUE';return result;
  }
  if(quiet||agent.transit||agent.duty||agent.activity==='SLEEP'||s.pending.length>=s.config.maxPending){
    result.status='QUIET_OR_BUSY';return result;
  }
  const tracker=s.initiative[agent.personId];
  if(!tracker){result.status='NO_INTELLIGENCE';return result;}
  const day=localTime(view,agent.personId,at).day;
  if((tracker.day===day&&tracker.count>=s.config.initiativeLimit)||at-tracker.lastAt<s.config.initiativeGap||
    s.conversations.some(c=>c.status!=='CLOSED'&&c.participants.includes(agent.personId))){
    result.status='INITIATIVE_LIMIT';return result;
  }
  const relations=state.relationships.filter(r=>r.fromId===agent.personId&&r.familiarity>=10&&
    state.people[r.toId]?.kind==='NPC'&&contactAllowed(state,agent.personId,r.toId))
    .sort((a,b)=>(b.trust+b.sympathy)-(a.trust+a.sympathy)||compareId(a.toId,b.toId));
  result.relationCount=relations.length;
  for(const relation of relations){
    if(s.conversations.some(c=>c.status!=='CLOSED'&&c.participants.includes(relation.toId)))continue;
    result.availableRelations++;
    const memories=retrieveMemories(view,agent.personId,'',{subjectId:relation.toId,limit:8,includeSocialAction:false})
      .map(x=>x.memory).filter(m=>m.source==='experienced'&&m.kind==='episodic'&&at-m.timestamp<7*1440&&
        at-m.timestamp>=60&&!tracker.usedMemoryIds.includes(m.id));
    const event=memories.find(m=>m.importance>=60),tension=s.dimensions[`${agent.personId}:${relation.toId}`]?.tension??0;
    const reason:ContactReason|null=event?(tension>=20?'REPAIR':'EVENT_FOLLOWUP'):(agent.needs.social<28?'LONELINESS':null);
    if(!reason)continue;
    if(reason==='LONELINESS'&&s.socialNetwork?.config.contacts.some(c=>c.personId===agent.personId&&c.style==='SELECTIVE'))continue;
    result.candidates.push({counterpartId:relation.toId,reason,memoryIds:event?[event.id]:[],
      familiarity:relation.familiarity,trust:relation.trust,sympathy:relation.sympathy});
  }
  result.status=result.candidates.length?'ELIGIBLE':'NO_ELIGIBLE_CONTACT';
  return result;
}
/** Uses only the reducer's validated private first-hand learning ledger, never claims or hearsay. */
export function experienceSignal(state:WorldState,ownerId:string,counterpartId:string,at:number):ExperienceSignal {
  const absent:ExperienceSignal={status:'UNAVAILABLE',source:'NONE',effectiveScore:null,observations:0,evidenceIds:[],lastEventId:null};
  if(!Number.isSafeInteger(at)||at<0||state.people[ownerId]?.kind!=='NPC'||state.people[counterpartId]?.kind!=='NPC'||ownerId===counterpartId||
      state.learning?.schemaVersion!==1||state.learning.ruleVersion!==1||!state.appraisals)return absent;
  const npc=state.learning.byNpc[ownerId],exp=npc?.expectations[counterpartId];
  const appraisalCount=state.appraisals.byNpc[ownerId]?.count??0;
  const validEvidence=(ids:string[])=>{
    let prior=0;
    for(const id of ids){
      if(typeof id!=='string'||!id.startsWith(`${state.worldId}:`))return false;
      const seq=Number(id.slice(state.worldId.length+1));
      if(!Number.isSafeInteger(seq)||seq<=prior||seq>state.version||id!==`${state.worldId}:${seq}`)return false;
      prior=seq;
    }
    return true;
  };
  if(!exp||exp.counterpartId!==counterpartId||!Number.isSafeInteger(exp.observations)||exp.observations<LEARNING_MIN_OBSERVATIONS||
      !Number.isSafeInteger(exp.score)||Math.abs(exp.score)>100||!Number.isSafeInteger(exp.lastAt)||at<exp.lastAt||exp.lastAt>state.simMinute||
      exp.observations>appraisalCount||
      !Array.isArray(exp.evidenceIds)||!exp.evidenceIds.length||exp.evidenceIds.length>LEARNING_EVIDENCE_LIMIT||
      exp.evidenceIds.length>exp.observations||exp.evidenceIds.at(-1)!==exp.lastEventId||
      !validEvidence(exp.evidenceIds))return absent;
  return {status:'ESTABLISHED',source:'FIRST_HAND_APPRAISAL_LEDGER',effectiveScore:fadedScore(exp.score,exp.lastAt,at),
    observations:exp.observations,evidenceIds:[...exp.evidenceIds],lastEventId:exp.lastEventId};
}
/** Experimental scoring only: zero reason bonus to isolate the experience term's effect. */
export function rankContactCandidates(state:WorldState,ownerId:string,candidates:readonly EligibleContactCandidate[],at:number):ContactChoiceScore[] {
  const seen=new Set<string>();
  return candidates.map(c=>{
    if(seen.has(c.counterpartId)||c.counterpartId===ownerId||!Number.isFinite(c.trust)||!Number.isFinite(c.sympathy)||
        !['REPAIR','EVENT_FOLLOWUP','LONELINESS'].includes(c.reason))throw Error('Invalid or duplicated contact candidate');
    seen.add(c.counterpartId);
    const signal=experienceSignal(state,ownerId,c.counterpartId,at);
    const baseRelation=c.trust+c.sympathy;
    const experience=signal.status==='ESTABLISHED' ? Math.max(-20,Math.min(20,Math.round(signal.effectiveScore!*0.5))) : 0;
    const terms={baseRelation,experience,reason:0};
    return {counterpartId:c.counterpartId,reason:c.reason,memoryIds:[...c.memoryIds],terms,
      total:terms.baseRelation+terms.experience+terms.reason,signal};
  }).sort((a,b)=>b.total-a.total||compareId(a.counterpartId,b.counterpartId));
}
