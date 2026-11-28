/** ACAS-3: strictly opt-in, one action path only (loneliness initiation).
 * Existing scheduling, delivery, claims and experiences stay with COMMUNICATION_V1.
 * Never treat a shadow recommendation as execution authority.
 */
import {canonical} from './canonical.js';
import {evaluateActionChoices} from './acas-choice.js';
import {WorldError} from './types.js';
import type {AgentRuntime,Change,DomainEvent,WorldState} from './types.js';

export const ACAS_SOCIAL_SELECTION_EVENTS=new Set(['AcasSocialSelectionEnabledV1']);
export const ACAS_SOCIAL_MODEL='ACAS_SOCIAL_SELECTION_V1' as const;
export type AcasSocialSelectionProof={contractVersion:1;model:typeof ACAS_SOCIAL_MODEL;
  actorId:string;at:number;decision:NonNullable<ReturnType<typeof evaluateActionChoices>>;
  permitsLonelinessInitiation:boolean;availability:'FREE'|'BUSY'};
export function prepareAcasSocialSelectionEnable(state:WorldState):Change{
  if(!state.scheduler.enabled||!state.intelligence||!state.socialNeedsRouter||state.acasSocialSelection)
    throw new WorldError('INVALID_ACAS_SELECTION','ACAS-3 needs a running social-needs router and explicit first host enable');
  return {type:'AcasSocialSelectionEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,model:ACAS_SOCIAL_MODEL,actionId:'social.seek_company.v1',
      evaluator:'ACAS_UTILITY_SHADOW_V1',scope:'LONELINESS_INITIATION_ONLY'}};
}
/** Compute against the post-scheduler-step actor preview, not a stale pre-step agent.
 * This is never stored as a second authoritative world state.
 */
export function planAcasSocialSelection(state:WorldState,agent:AgentRuntime,at:number):AcasSocialSelectionProof|null{
  if(!state.acasSocialSelection||state.people[agent.personId]?.kind!=='NPC')return null;
  const preview={...state,simMinute:at,scheduler:{...state.scheduler,
    agents:{...state.scheduler.agents,[agent.personId]:agent}}};
  const decision=evaluateActionChoices(preview,agent.personId);
  if(!decision)throw new WorldError('INVALID_ACAS_SELECTION','ACAS evaluator could not evaluate a scheduled NPC');
  // A scheduled self-care or work action owns the current time slot. A contact
  // cannot be initiated simultaneously merely because its utility is high.
  const free=!agent.duty&&!agent.transit&&['WAIT','LEISURE'].includes(agent.activity);
  return {contractVersion:1,model:ACAS_SOCIAL_MODEL,actorId:agent.personId,at,decision,
    availability:free?'FREE':'BUSY',
    permitsLonelinessInitiation:free&&decision.selected?.actionId==='social.seek_company.v1'};
}
/** Only suppress a *new loneliness initiation*. Replies, deliveries, repair and
 * event follow-ups are not ACAS-3 actions and must remain unchanged.
 * Contact authorization still belongs to planCommunication and its validators.
 */
export function applyAcasSocialSelection(changes:readonly Change[],proof:AcasSocialSelectionProof|null,
  policyEnabled:boolean=proof!==null):Change[]{
  if(!policyEnabled)return [...changes];
  return changes.filter(c=>{
    if(c.type!=='MessageScheduled')return true;
    const message=c.payload.message as {reason?:string;recipientId?:string}|undefined;
    return message?.reason!=='LONELINESS'||
      !!proof?.permitsLonelinessInitiation&&proof.decision.selected?.targetId===message.recipientId;
  });
}
export function validateAcasSocialSelectionEvent(state:WorldState,event:DomainEvent):void{
  const expected=prepareAcasSocialSelectionEnable(state);
  if(event.actorId!==null||event.authorizationRef!==null||event.visibility!=='INTERNAL'||
     event.causationId!=='acas-social-selection-enable-v1'||
     canonical(event.affectedIds)!==canonical(expected.affectedIds)||
     canonical(event.payload)!==canonical(expected.payload))
    throw new WorldError('INVALID_ACAS_SELECTION','Only the explicit trusted host can enable ACAS-3');
}
export function validateAcasSocialSelectionState(state:WorldState):void{
  const feature=state.acasSocialSelection;if(!feature)return;
  if(feature.contractVersion!==1||feature.model!==ACAS_SOCIAL_MODEL||
     !/^.+:\d+$/.test(feature.enabledByEventId)||!state.socialNeedsRouter||!state.intelligence)
    throw new WorldError('INVALID_ACAS_SELECTION','Invalid ACAS-3 policy state');
}
