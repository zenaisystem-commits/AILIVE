/** A2-02g: developer-local replay audit of *real* scheduler contact choice points.
 * Never changes the production policy, persisted state, memory, or public API.
 * Every candidate set is collected from the exact pre-step state and the step's
 * post-decision agent, just as communication.ts plans the committed action.
 */
import type {AgentRuntime,DomainEvent,WorldState} from './types.js';
import {applyEvent} from './reducer.js';
import {canonical} from './canonical.js';
import {collectEligibleContactCandidates} from './contact-choice.js';
import {chooseDirectHelpContact} from './contact-help-policy.js';
import {planCommunication} from './communication.js';
import {rankHelpFeedbackShadow} from './help-feedback-shadow.js';

export const CONTACT_OPPORTUNITY_AUDIT_VERSION=1 as const;
const fail=(code:string):never=>{throw Error(`CONTACT_OPPORTUNITY_AUDIT_${code}`);};
const compareId=(a:string,b:string)=>a.localeCompare(b,'en');
const incr=(record:Record<string,number>,key:string)=>{record[key]=(record[key]??0)+1;};
const winner=(scores:readonly {counterpartId:string;score:number}[])=>[...scores].sort((a,b)=>b.score-a.score||compareId(a.counterpartId,b.counterpartId))[0]?.counterpartId??null;
export interface ContactOpportunityChoice {
  stepEventId:string;at:number;senderId:string;reason:string;candidateCount:number;
  committedRecipientId:string|null;baselineId:string|null;existingLearningId:string|null;directHelpId:string|null;
  counterfactualLearningChanges:boolean;counterfactualHelpChanges:boolean;
  candidateScores:{counterpartId:string;reason:string;base:number;existingLearning:number;verifiedHelp:number;total:number;rootIds:string[]}[];
}
export interface ContactOpportunityAudit {
  model:'ContactOpportunityAuditV1';schemaVersion:1;scope:'TRUSTED_DEVELOPER_LOCAL';readOnly:true;policyActivated:boolean;
  worldId:string;version:number;simMinute:number;steps:number;npcSteps:number;scheduledInitials:number;
  eligibleCounts:Record<string,number>;eligibilityStatus:Record<string,number>;realChoices:number;
  competingDecisions:number;learningWouldChange:number;helpWouldChange:number;
  evidenceBackedCompetingDecisions:number;examples:ContactOpportunityChoice[];totalExamples:number;
  parityVerified:true;notes:string[];
}
/** Run on a *complete, trusted* archive. The caller should also validate store integrity.
 * Fail closed on an event / pre-state mismatch, or divergence from committed MessageScheduled.
 */
export function auditContactOpportunities(events:readonly DomainEvent[],expected:WorldState,{maxExamples=24}={}):ContactOpportunityAudit {
  if(!Number.isSafeInteger(maxExamples)||maxExamples<0||maxExamples>200||
    !events.length||events.length!==expected.version||expected.worldId!==events[0].worldId)
    fail('INVALID_INPUT');
  const byCause=new Map<string,DomainEvent[]>();
  const consumedScheduled=new Set<string>();
  for(const event of events)if(event.type==='MessageScheduled'){
    const a=byCause.get(event.causationId)??[];a.push(event);byCause.set(event.causationId,a);
  }
  let state:WorldState|null=null,steps=0,npcSteps=0,scheduledInitials=0,realChoices=0;
  let competingDecisions=0,learningWouldChange=0,helpWouldChange=0,evidenceBackedCompetingDecisions=0,totalExamples=0;
  const eligibleCounts:Record<string,number>={},eligibilityStatus:Record<string,number>={},examples:ContactOpportunityChoice[]=[];
  for(let i=0;i<events.length;i++){
    const event=events[i];
    if(event.worldId!==expected.worldId||event.seq!==i+1||event.eventId!==`${expected.worldId}:${i+1}`)fail('ARCHIVE_ORDER');
    if(event.type==='SchedulerStep'){
      steps++;
      if(!state||state.version!==event.seq-1)fail('PRE_STEP_STATE');
      const pre=state as WorldState;
      const p=event.payload,personId=p.personId as string,agent=p.agent as AgentRuntime,at=p.at as number;
      if(!agent||agent.personId!==personId||!Number.isSafeInteger(at)||at<pre.simMinute||
         event.simMinute!==pre.simMinute)fail('STEP_CONTRACT');
      const actual=byCause.get(event.causationId)?.filter(e=>e.seq>event.seq)??[];
      const planned=pre.people[personId]?.kind==='NPC'?planCommunication(pre,agent,at).filter(c=>c.type==='MessageScheduled'):[];
      if(actual.length!==planned.length||actual.some((a,j)=>canonical({type:a.type,actorId:a.actorId,affectedIds:a.affectedIds,visibility:a.visibility,payload:a.payload})!==canonical(planned[j])))fail('COMMIT_PARITY');
      actual.forEach(x=>consumedScheduled.add(x.eventId));
      if(pre.people[personId]?.kind==='NPC'){
        npcSteps++;
        const view={...pre,simMinute:at,scheduler:{...pre.scheduler,agents:{...pre.scheduler.agents,[personId]:agent}}};
        const eligible=collectEligibleContactCandidates(pre,agent,at);
        const policy=pre.contactHelpPolicy?chooseDirectHelpContact(pre,agent,at):null;
        const expectedRecipient=policy?.recipientId??eligible.candidates[0]?.counterpartId;
        incr(eligibilityStatus,eligible.status);incr(eligibleCounts,String(eligible.candidates.length));
        const committed=actual.find(x=>(x.payload.message as Record<string,unknown>|undefined)?.reply===false);
        if(committed)scheduledInitials++;
        if(eligible.candidates.length>0){
          realChoices++;
          // Contact-choice projection must agree with the actual production rule.
          if((committed?.payload.message as Record<string,unknown>|undefined)?.recipientId!==expectedRecipient||
             !planned.length)fail('ELIGIBILITY_PARITY');
        }else if(committed)fail('GHOST_INITIATION');
        if(eligible.candidates.length>=2){
          competingDecisions++;
          // Score only actual candidate sets, never the full social graph. Before this
          // moment the trusted prefix is exactly state.version events long.
          const scores=rankHelpFeedbackShadow(view,events.slice(0,pre.version),personId,
            eligible.candidates.map(c=>c.counterpartId),at);
          const baseId=winner(scores.map(x=>({counterpartId:x.counterpartId,score:x.baseRelation})));
          const learnedId=winner(scores.map(x=>({counterpartId:x.counterpartId,score:x.baseRelation+x.existingLearning})));
          const directId=winner(scores.map(x=>({counterpartId:x.counterpartId,score:x.fullHypothesis})));
          const committedId=((committed?.payload.message as Record<string,unknown>|undefined)?.recipientId??null) as string|null;
          if((policy?.recipientId??baseId)!==committedId)fail('BASELINE_PARITY');
          if(learnedId!==baseId)learningWouldChange++;
          if(directId!==learnedId)helpWouldChange++;
          if(scores.some(x=>x.direct>0))evidenceBackedCompetingDecisions++;
          totalExamples++;
          if(examples.length<maxExamples)examples.push({stepEventId:event.eventId,at,senderId:personId,
            reason:eligible.candidates[0].reason,candidateCount:eligible.candidates.length,
            committedRecipientId:committedId,baselineId:baseId,existingLearningId:learnedId,directHelpId:directId,
            counterfactualLearningChanges:learnedId!==baseId,counterfactualHelpChanges:directId!==learnedId,
            candidateScores:eligible.candidates.map(c=>{
              const s=scores.find(x=>x.counterpartId===c.counterpartId)!;
              return {counterpartId:c.counterpartId,reason:c.reason,base:s.baseRelation,existingLearning:s.existingLearning,
                verifiedHelp:s.direct,total:s.fullHypothesis,rootIds:s.evidenceIds};
            })});
        }
      }else if(actual.length)fail('NON_NPC_INITIATION');
    }
    state=applyEvent(state,event);
  }
  if(events.some(x=>x.type==='MessageScheduled'&&!consumedScheduled.has(x.eventId)))fail('UNMATCHED_SCHEDULE');
  if(!state||canonical(state)!==canonical(expected))fail('FINAL_STATE_MISMATCH');
  const final=state as WorldState;
  return {model:'ContactOpportunityAuditV1',schemaVersion:1,scope:'TRUSTED_DEVELOPER_LOCAL',readOnly:true,
    policyActivated:!!final.contactHelpPolicy,worldId:final.worldId,version:final.version,simMinute:final.simMinute,
    steps,npcSteps,scheduledInitials,realChoices,eligibleCounts,eligibilityStatus,
    competingDecisions,learningWouldChange,helpWouldChange,evidenceBackedCompetingDecisions,
    totalExamples,examples,parityVerified:true,
    notes:['Each pre-step candidate list is reconstructed from committed history, not from an end-of-day checkpoint.',
      final.contactHelpPolicy?'Shadow score remains counterfactual; direct help may separately affect committed contact choice via opt-in proof.':'Learning and direct-help rankings are counterfactual scores, not events or activated behavior.',
      'Controlled help requests are not evidence of spontaneous NPC request generation.',
      'No public presentation, memory, trust, or scheduler state is modified.']};
}
