import {clone} from '../core/canonical.js';
import type {LocalSpaceConfigV1} from '../core/domain-local-space.js';
import {generateDomainPersonalities} from '../core/portable-personality.js';
import type {PortableTraitOverrides} from '../core/portable-personality.js';
import {validateDomainSeed} from '../core/domain-v2.js';
import type {DomainSeedV3,WorldContext} from '../core/domain-v2.js';
import type {ActionPackV1} from '../core/capabilities.js';
import {DEFAULT_DOMAIN_MEMORY} from '../core/domain-memory.js';
import type {DomainMemoryOptions} from '../core/domain-memory.js';
import {DEFAULT_DOMAIN_DECISION} from '../core/domain-decision.js';
import type {DomainDecisionOptions} from '../core/domain-decision.js';
import {DEFAULT_DOMAIN_PLANNING,DEFAULT_DOMAIN_PLANNING_V2,DEFAULT_DOMAIN_PLANNING_V3,DEFAULT_DOMAIN_PLANNING_V5} from '../core/domain-planning.js';
import type {DomainPlanningOptions} from '../core/domain-planning.js';
import {DEFAULT_SOCIAL_COMMITMENTS,DEFAULT_SOCIAL_RESPONSE} from '../core/domain-commitments.js';
import type {SocialCommitmentConfig} from '../core/domain-commitments.js';
import type {DomainContactConfig} from '../core/domain-contacts.js';
import type {SocialVisitConfig} from '../core/domain-visits.js';
import type {HomeRecoveryConfigV1} from '../core/domain-home-recovery.js';
import type {WorldInteractionConfig} from '../core/domain-world-interactions.js';
export interface DomainWorldInput {
  worldId:string;simMinute?:number;personalitySeed?:number;contexts?:WorldContext[];
  founderAuthorityVersion?:1|2;
  actionPack?:ActionPackV1;
  memory?:boolean|DomainMemoryOptions;
  decision?:boolean|DomainDecisionOptions;
  planning?:DomainPlanningOptions;
  socialCommitments?:boolean|Partial<SocialCommitmentConfig>;
  socialContacts?:DomainContactConfig;
  socialVisits?:SocialVisitConfig;
  homeRecovery?:HomeRecoveryConfigV1;
  worldInteractions?:WorldInteractionConfig;
  localSpace?:LocalSpaceConfigV1;
  npcs:{id:string;name:string;contextId?:string;traits?:PortableTraitOverrides;interests?:string[]}[];
}
/** Explicit domain opt-in. No PLAYER, home/work placeholders or physical map. */
export function createDomainSeedV3(input:DomainWorldInput):DomainSeedV3 {
  if(!input||!Array.isArray(input.npcs)||input.contexts!==undefined&&!Array.isArray(input.contexts))throw new TypeError('Invalid domain input');
  if(input.memory!==undefined&&typeof input.memory!=='boolean'&&(!input.memory||typeof input.memory!=='object'||Array.isArray(input.memory)))throw new TypeError('Invalid memory option');
  if(input.decision!==undefined&&typeof input.decision!=='boolean'&&(!input.decision||typeof input.decision!=='object'||Array.isArray(input.decision)))throw new TypeError('Invalid decision option');
  if(input.planning!==undefined&&(!input.planning||typeof input.planning!=='object'||Array.isArray(input.planning)))throw new TypeError('Invalid planning option');
  if(input.socialCommitments!==undefined&&typeof input.socialCommitments!=='boolean'&&(!input.socialCommitments||typeof input.socialCommitments!=='object'||Array.isArray(input.socialCommitments)))throw new TypeError('Invalid social option');
  if(input.socialContacts!==undefined&&(!input.socialContacts||typeof input.socialContacts!=='object'||Array.isArray(input.socialContacts)))throw new TypeError('Invalid contact option');
  if(input.socialVisits!==undefined&&(!input.socialVisits||typeof input.socialVisits!=='object'||Array.isArray(input.socialVisits)))throw new TypeError('Invalid visit option');
  if(input.localSpace!==undefined&&(!input.localSpace||typeof input.localSpace!=='object'||Array.isArray(input.localSpace)))throw new TypeError('Invalid local space');
  if(input.worldInteractions!==undefined&&(!input.worldInteractions||typeof input.worldInteractions!=='object'||Array.isArray(input.worldInteractions)))throw new TypeError('Invalid object interactions');
  const contexts:WorldContext[]=clone(input.contexts?.length?input.contexts:[{id:'context',kind:'LOGICAL'}]);
  const seed:DomainSeedV3={schemaVersion:3,domainContractVersion:2,rulesetVersion:2,confirmedByUser:true,
    worldId:input.worldId,simMinute:input.simMinute??0,contexts,
    people:input.npcs.map(p=>({id:p.id,name:p.name,kind:'NPC',contextId:p.contextId??contexts[0].id})),
    authority:{mode:'HOST_BOUND_PRINCIPALS'},personalities:generateDomainPersonalities(input.npcs,input.personalitySeed??509),
    ...(input.founderAuthorityVersion!==undefined?{founderAuthorityVersion:input.founderAuthorityVersion}:{}),
    ...(input.actionPack!==undefined?{actionPack:clone(input.actionPack)}:{}),
    ...(input.memory?{memory:{...clone(DEFAULT_DOMAIN_MEMORY),...(input.memory===true?{}:clone(input.memory))}}:{}),
    ...(input.decision?{decision:{...clone(DEFAULT_DOMAIN_DECISION),...(input.decision===true?{}:clone(input.decision))}}:{}),
    ...(input.socialContacts?{socialContacts:clone(input.socialContacts)}:{}),
    ...(input.socialVisits?{socialVisits:clone(input.socialVisits)}:{}),
    ...(input.homeRecovery?{homeRecovery:clone(input.homeRecovery)}:{}),
    ...(input.worldInteractions?{worldInteractions:clone(input.worldInteractions)}:{}),
    ...(input.localSpace?{localSpace:clone(input.localSpace)}:{}),
    ...(input.socialCommitments?{socialCommitments:{...clone(DEFAULT_SOCIAL_COMMITMENTS),...(input.socialCommitments!==true&&[2,3,4].includes(input.socialCommitments.ruleVersion??0)?{autoRespond:false,responsePolicy:clone(DEFAULT_SOCIAL_RESPONSE)}:{}),...(input.socialCommitments===true?{}:clone(input.socialCommitments))} as SocialCommitmentConfig}:{}),
    ...(input.planning?{planning:({...clone(DEFAULT_DOMAIN_PLANNING),...(input.planning.ruleVersion===2?clone(DEFAULT_DOMAIN_PLANNING_V2):{}),...([3,4].includes(input.planning.ruleVersion??0)?clone(DEFAULT_DOMAIN_PLANNING_V3):{}),...(input.planning.ruleVersion===5?clone(DEFAULT_DOMAIN_PLANNING_V5):{}),...clone(input.planning)} as DomainSeedV3['planning'])}:{})};
  validateDomainSeed(seed);return seed;
}
export type {WorldInteractionConfigV1,WorldInteractionConfigV2,WorldInteractionConfigV3,WorldInteractionConfig,WorldObjectV1,WorldInteractionTraceV1,WorldInteractionOptionV1} from '../core/domain-world-interactions.js';
export type {DomainSeedV3,WorldContext} from '../core/domain-v2.js';
export type {HomeRecoveryConfigV1,HomeRecoveryRoutine} from '../core/domain-home-recovery.js';
export type {SocialCommitmentAction,SocialCommitmentV1,SocialCommitmentConfigV1,SocialCommitmentConfigV2,SocialCommitmentConfigV3,SocialCommitmentConfigV4,SocialCommitmentConfig,SocialResponseTraceV1,SocialCommitmentStatus,PartnerExperienceV1} from '../core/domain-commitments.js';
export type {DomainActorPortV2,DomainWorldPortV2,CreateDomainWorldOptionsV2} from './domain-contracts.js';
export type {ActionPackV1,ActionDefinitionV1,ExecuteActionV1,NumericConditionV1,NumericEffectV1,ActionExecutionV1} from '../core/capabilities.js';
export type {DomainMemoryConfig,DomainDevelopmentView,DomainMemoryOptions,DomainMemoryRecord,DomainRecallOptions,DomainBelief,MemoryAction,KnowledgeType} from '../core/domain-memory.js';

export type {DomainDecisionPolicyV1,DomainDecisionOptions,DecisionTraceV1,DecisionOptionV1} from '../core/domain-decision.js';
export type {DomainPlanningPolicyV1,DomainPlanningPolicyV2,DomainPlanningPolicyV3,DomainPlanningPolicyV4,DomainPlanningPolicyV5,DomainCommitmentV3,DomainRiskProfileV3,DomainActionRiskV3,DomainGoalPriorityV3,DomainPlanningOptions,DomainGoalV1,PlanTraceV1,PlanTraceV2,PlanTraceV3,PlanTraceV4,PlanTraceV5,PartnerExperienceTraceV1,ConsideredSocialCommitmentV5,PlanOptionV1,PlanStepV2} from '../core/domain-planning.js';

export type {SocialVisitConfigV1,SocialVisitConfigV2,SocialVisitConfigV3,SocialVisitConfigV4,SocialVisitConfigV5,SocialVisitConfigV6,SocialVisitConfigV7,SocialVisitConfigV8,SocialVisitConfigV9,WorkFairnessStateV1,WorkChoiceOptionV4,RestRecoveryPolicyV5,WorkChoicePolicyV4,WorkChoiceTraceV4,WorkAssignmentV3,SocialVisitConfig,SocialVisitTraceV1,SocialVisitOptionV1} from '../core/domain-visits.js';
export type {DomainContactConfigV1,DomainContactConfigV2,DomainContactConfigV3,DomainContactConfigV4,DomainContactConfigV5,DomainContactConfigV6,DomainContactConfigV7,ContactAttentionTraceV1,DirectedReliabilityV1} from '../core/domain-contacts.js';

export type {MeetingPolicyV1,SocialMeetingV1,MeetingAction,MeetingEvaluationV1} from '../core/domain-meetings.js';

export type {SocialClaimAction,ClaimTopic,ClaimAssessment,ReceivedClaim,OwnSocialClaims} from '../core/domain-social-claims.js';
