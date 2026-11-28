/** A2-02j.1a: Opt-in, replayable social-need router.
 * It classifies modeled needs; it never invents feelings, help results or social facts.
 * Existing help and communication events remain the only action mechanisms.
 */
import {canonical} from './canonical.js';
import {WorldError} from './types.js';
import type {AgentRuntime,Change,DomainEvent,WorldState} from './types.js';

export const SOCIAL_NEED_EVENTS=new Set(['SocialNeedsRouterEnabledV1']);
export type SocialNeedRoute='SELF_CARE_FIRST'|'EMOTIONAL_SUPPORT'|'COMPANIONSHIP'|'NO_SOCIAL_NEED';
export type SocialNeedAssessment={contractVersion:1;model:'SocialNeedRouterV1';route:SocialNeedRoute;
  observed:{energy:number;social:number;stress:number;hunger:number|null;rest:number|null};
  rationale:string};
export function prepareSocialNeedsRouterEnable(s:WorldState):Change {
  if(!s.scheduler.enabled||!s.intelligence||!s.autonomousHelpRequests||!s.socialHelpFulfillment||s.socialNeedsRouter)
    throw new WorldError('INVALID_SOCIAL_NEED_ROUTER','Host opt-in requires existing help initiative, E1 and modeled needs');
  return {type:'SocialNeedsRouterEnabledV1',actorId:null,affectedIds:[],visibility:'INTERNAL',
    payload:{contractVersion:1,model:'SocialNeedRouterV1',channels:['EMOTIONAL_SUPPORT','COMPANIONSHIP'],selfCareFirst:true}};
}
export function assessSocialNeed(s:WorldState,a:AgentRuntime):SocialNeedAssessment|null {
  if(!s.socialNeedsRouter||s.people[a.personId]?.kind!=='NPC')return null;
  const n=a.needs;const observed={energy:n.energy,social:n.social,stress:n.stress,
    hunger:n.hunger??null,rest:n.rest??null};
  const selfCare=n.energy<32||(n.hunger!==undefined&&n.hunger>=85)||(n.rest!==undefined&&n.rest<22);
  const route:SocialNeedRoute=selfCare?'SELF_CARE_FIRST':
    a.decisions>=2&&n.stress>=43?'EMOTIONAL_SUPPORT':
    a.decisions>=2&&n.social<36?'COMPANIONSHIP':'NO_SOCIAL_NEED';
  const rationale=route==='SELF_CARE_FIRST'?'BASIC_NEED_BEFORE_SOCIAL_REQUEST':
    route==='EMOTIONAL_SUPPORT'?'PERSISTENT_STRESS':
    route==='COMPANIONSHIP'?'SOCIAL_DEFICIT':'NO_ELIGIBLE_NEED';
  return {contractVersion:1,model:'SocialNeedRouterV1',route,observed,rationale};
}
export function validateSocialNeedsEvent(s:WorldState,e:DomainEvent):void {
  const planned=prepareSocialNeedsRouterEnable(s);
  if(e.authorizationRef!==null||e.actorId!==null||e.visibility!=='INTERNAL'||e.causationId!=='social-needs-router-enable-v1'||
    canonical(e.affectedIds)!==canonical(planned.affectedIds)||canonical(e.payload)!==canonical(planned.payload))
    throw new WorldError('INVALID_SOCIAL_NEED_ROUTER','Router enable must be a canonical trusted-host event');
}
export function validateSocialNeedsState(s:WorldState):void {
  if(!s.socialNeedsRouter)return;
  const c=s.socialNeedsRouter;
  if(c.contractVersion!==1||c.model!=='SocialNeedRouterV1'||
     !/^.+:\d+$/.test(c.enabledByEventId)||!s.autonomousHelpRequests||!s.socialHelpFulfillment||!s.intelligence)
    throw new WorldError('INVALID_SOCIAL_NEED_ROUTER','Corrupt or orphaned social need router');
}
