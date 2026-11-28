import {prepareVenueCapabilitiesEnable} from '../dist/core/venue-capabilities.js';
import {preparePracticalHelpEnable,resolvePracticalHelpChange} from '../dist/core/practical-job-help.js';
import {prepareSupportImpactsEnable,prepareSupportOutcomesEnable,prepareHelpCaseOpen,prepareSupportStart,prepareHelpImpact,prepareSupportOutcome} from '../dist/core/help-impacts.js';
import {prepareAutonomousHelpRequestsEnable} from '../dist/core/autonomous-help-requests.js';
import {prepareSocialNeedsRouterEnable} from '../dist/core/social-needs.js';
import {prepareAcasSocialSelectionEnable} from '../dist/core/acas-social-selection.js';
import {prepareFollowUpsEnable} from '../dist/core/help-follow-ups.js';
import {prepareNegotiationsEnable} from '../dist/core/help-negotiations.js';
import {prepareHelpConsequencesEnable} from '../dist/core/social-help-consequences.js';
import {prepareContactHelpPolicyEnable} from '../dist/core/contact-help-policy.js';
import {prepareHelpExperienceEnable} from '../dist/core/social-help-fulfillment.js';
import {prepareSocialActionEnable,prepareSocialExperienceEnable,prepareSocialAct} from '../dist/core/social-action-evidence.js';
import {prepareSocialReportingEnable,prepareSocialReport,prepareSocialRelayEnable,prepareSocialRelay} from '../dist/core/social-action-report.js';
import {GRAPH_EVENTS,prepareGraphEvent} from '../dist/core/social-graph.js';
import {prepareLifecycleEnable,prepareTierChange} from '../dist/core/contact-lifecycle.js';
import {prepareLightPresenceEnable,prepareLightPresenceTick} from '../dist/core/light-presence.js';
import {prepareGuestWitness} from '../dist/core/observed-presence.js';
import {createHash} from 'node:crypto';
import {canonical} from '../dist/core/canonical.js';
import {applyEvent,prepare,authorize,prepareScheduler,nextSchedulerChanges,validateSeed,validateScheduler,isDomainState} from '../dist/core/runtime.js';
import {validateDomainBundle,applyDomainEvent,validateDomainState,TRUSTED_REPLAY_VALIDATION} from '../dist/core/domain-v2.js';
import {nextMemoryChange} from '../dist/core/domain-memory.js';
import {nextSocialConsequence} from '../dist/core/domain-commitments.js';
import {prepareSocial} from '../dist/core/social.js';
import {prepareVenueScenario} from '../dist/core/scheduler.js';
import {WorldError} from '../dist/core/types.js';
import {prepareCharacterInitialization} from '../dist/core/personality.js';
import {prepareAppraisalEnable} from '../dist/core/appraisal.js';
import {prepareLearningEnable} from '../dist/core/learning.js';
import {prepareIntelligenceEnable,prepareInteraction} from '../dist/core/intelligence.js';
import {prepareSocialNetwork,prepareCharacterSketch,prepareContactDeparture} from '../dist/core/social-network.js';
import {prepareGuestIntroduction,prepareGuestMeeting,prepareGuestRelocation} from '../dist/core/population.js';
import {prepareOriginsEnable,prepareOpportunity,prepareContactRecognition} from '../dist/core/social-opportunity.js';
import {prepareGoalsEnable,GOAL_EVENT_TYPES} from '../dist/core/goals.js';
import {prepareWorkOrdersV2Enable,WORK_V2_EVENTS} from '../dist/core/work-orders-v2.js';
import {prepareWorkProfilesV3Enable,WORK_V3_EVENTS} from '../dist/core/work-orders-v3.js';
import {prepareWorkHelpRequestsEnable,WORK_HELP_EVENTS} from '../dist/core/work-help-requests.js';

export const MAX_OFFLINE_MINUTES=4320;
const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
const must=(ok,code,message)=>{if(!ok)throw new WorldError(code,message);};
const int=v=>Number.isSafeInteger(v)&&v>=0;
const hash64=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const key=v=>typeof v==='string'&&v.length>0&&v.length<=120;

export function validateClock(clock,world){
  if(clock===null)return;
  must(clock&&clock.schema===1&&world.scheduler.enabled&&typeof clock.paused==='boolean'&&int(clock.lastSeenMs)&&
    int(clock.skippedMinutes)&&int(clock.completedCatchups)&&int(clock.remainderMs??0)&&(clock.remainderMs??0)<60000&&int(clock.clockRebases??0),
    'CORRUPT_OFFLINE_CLOCK','Invalid clock fields');
  must((clock.pendingTarget===null)===(clock.pendingAtMs===null),'CORRUPT_OFFLINE_CLOCK','Target/anchor mismatch');
  if(clock.pendingTarget!==null)must(int(clock.pendingTarget)&&clock.pendingTarget>=world.simMinute&&clock.pendingTarget-world.simMinute<=MAX_OFFLINE_MINUTES&&
    int(clock.pendingAtMs)&&clock.pendingAtMs<=clock.lastSeenMs,'CORRUPT_OFFLINE_CLOCK','Invalid bounded clock target');
}

// Compare against prepared changes without executing commands or any external effects.
function matches(changes,events){
  if(changes.length!==events.length)return false;
  const helpIds=new Map();
  return changes.every((c,i)=>{
    const e=events[i];let payload=c.payload;
    if(c.type==='HelpResponded')helpIds.set(`help:${payload.requestId}:${payload.response}`,e.eventId);
    if(c.type==='RelationshipAdjusted'&&payload.evidenceId?.startsWith('help:')){
      const actual=helpIds.get(payload.evidenceId);
      // Historical P0.4 used a synthetic evidence key; it must still resolve in this same bundle.
      if(e.payload.evidenceId!==payload.evidenceId)payload={...payload,evidenceId:actual};
    }
    return e.type===c.type&&e.actorId===c.actorId&&e.visibility===c.visibility&&canonical(e.affectedIds)===canonical(c.affectedIds)&&canonical(e.payload)===canonical(payload);
  });
}

export function validateEventBundle(before,events,afterAlreadyReplayed){
  const first=events[0];
  if(first.type==='WorldInitialized')return;
  if(isDomainState(before)){validateDomainBundle(before,events,afterAlreadyReplayed);return;}
  if(first.type==='GuestPresenceWitnessed')must(events.length===1&&
    matches([prepareGuestWitness(before,first.payload.request)],events),
    'CORRUPT_COMMANDS','Witnessed attendance must match trusted host evidence');
  if(first.type==='LightPresenceEnabled')must(events.length===1&&
    first.causationId==='light-presence-enable-v1'&&matches([prepareLightPresenceEnable(before)],events),
    'CORRUPT_COMMANDS','Light presence requires explicit host opt-in');
  if(first.type==='LightPresenceTicked')must(events.length===1&&
    first.causationId===`light-presence-tick-${before.simMinute}`&&matches([prepareLightPresenceTick(before)],events),
    'CORRUPT_COMMANDS','Light presence must tick at exact simulated time');
  if(first.type==='ContactLifecycleEnabled')must(events.length===1&&
    first.causationId==='contact-lifecycle-enable-v1'&&matches([prepareLifecycleEnable(before)],events),
    'CORRUPT_COMMANDS','Focus roster requires explicit trusted-host opt-in');
  if(first.type==='ContactTierChanged')must(events.length===1&&
    matches([prepareTierChange(before,first.payload.request)],events),
    'CORRUPT_COMMANDS','Focus roster transitions must match an authorized host decision');
  if(GRAPH_EVENTS.has(first.type))must(events.length===1&&
    (first.type!=='SocialGraphEnabled'||first.causationId==='social-graph-enable-v1')&&
    (first.type!=='SocialExperienceBridgeEnabled'||first.causationId==='social-experience-bridge-enable-v1')&&
    matches([prepareGraphEvent(before,first.type,first.payload)],events),'CORRUPT_COMMANDS','Invalid P1.2 command bundle');
  if(first.type==='SocialOriginsEnabled')must(events.length===1&&first.causationId==='social-origins-enable-v1'&&
    matches([prepareOriginsEnable(before)],events),'CORRUPT_COMMANDS','Invalid social origins opt-in');
  if(first.type==='SocialOpportunityOpened')must(events.length===1&&
    matches([prepareOpportunity(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid origin opportunity');
  if(first.type==='SocialContactRecognized')must(events.length===1&&
    matches([prepareContactRecognition(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid origin contact');
  if(first.type==='CharacterSketchRegistered')must(events.length===1&&
    matches([prepareCharacterSketch(before,first.payload.profile)],events),'CORRUPT_COMMANDS','Invalid author sketch');
  if(first.type==='GuestIntroduced')must(events.length===1&&
    matches([prepareGuestIntroduction(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid guest introduction');
  if(first.type==='GuestMetAgain')must(events.length===1&&
    matches([prepareGuestMeeting(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid guest reunion');
  if(first.type==='GuestRelocated')must(events.length===1&&
    matches([prepareGuestRelocation(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid guest relocation');
  if(first.type==='ContactDeparted')must(events.length===1&&
    matches([prepareContactDeparture(before,first.payload.request)],events),'CORRUPT_COMMANDS','Invalid contact departure');
  if(events.some(e=>e.type==='SocialNetworkConfigured'))must(first.type==='SocialNetworkConfigured'&&events.length===1&&
    first.causationId==='social-network-configure-v1'&&matches([prepareSocialNetwork(before,first.payload.config)],events),
    'CORRUPT_COMMANDS','Network must be initialized by explicit host action');
  if(events.some(e=>e.type==='SocialIntelligenceEnabled'))must(first.type==='SocialIntelligenceEnabled'&&events.length===1&&
    first.causationId==='social-intelligence-enable-v1'&&matches([prepareIntelligenceEnable(before,first.payload.config)],events),
    'CORRUPT_COMMANDS','Social intelligence requires explicit host migration');
  if(events.some(e=>['VenueActionStartedV1','VenueActionResolvedV1'].includes(e.type)))must(first.type==='SchedulerStep'&&
    events.filter(e=>['VenueActionStartedV1','VenueActionResolvedV1'].includes(e.type)).every(e=>e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Venue actions require their exact scheduler step');
  if(events.some(e=>['MessageScheduled','MessageDelivered','MessageExpired'].includes(e.type)))must(first.type==='SchedulerStep',
    'CORRUPT_SCHEDULER','Communication requires its exact scheduler cause');
  if(first.type==='VenueCapabilitiesEnabledV1')must(events.length===1&&
    first.causationId==='venue-capabilities-enable-v1'&&
    matches([prepareVenueCapabilitiesEnable(before,first.payload.definitions)],events),
    'CORRUPT_COMMANDS','Venue enablement requires an exact host-origin event');
  if(first.type==='SocialNeedsRouterEnabledV1')must(events.length===1&&
    first.causationId==='social-needs-router-enable-v1'&&matches([prepareSocialNeedsRouterEnable(before)],events),
    'CORRUPT_COMMANDS','Need router must be enabled by the trusted host');
  if(first.type==='AcasSocialSelectionEnabledV1')must(events.length===1&&
    first.causationId==='acas-social-selection-enable-v1'&&matches([prepareAcasSocialSelectionEnable(before)],events),
    'CORRUPT_COMMANDS','ACAS-3 selection requires trusted host opt-in');
  if(first.type==='AutonomousHelpRequestsEnabledV1')must(events.length===1&&
    first.causationId==='autonomous-help-requests-enable-v1'&&matches([prepareAutonomousHelpRequestsEnable(before)],events),
    'CORRUPT_COMMANDS','NPC request initiative requires trusted host opt-in');
  if(events.some(e=>e.type==='AutonomousHelpRequestedV1'))must(first.type==='SchedulerStep'&&
    events.filter(e=>e.type==='AutonomousHelpRequestedV1').every(e=>
      e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','NPC help request must originate in the same scheduler bundle');
  if(first.type==='HelpFollowUpsEnabledV1')must(events.length===1&&
    first.causationId==='help-follow-ups-enable-v1'&&matches([prepareFollowUpsEnable(before)],events),
    'CORRUPT_COMMANDS','Follow-ups require explicit host-only enable');
  if(events.some(e=>e.type==='HelpFollowUpRequestedV1'))must(first.type==='SchedulerStep'&&
    events.filter(e=>e.type==='HelpFollowUpRequestedV1').every(e=>e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Follow-up must be part of the initiating NPC scheduler bundle');
  if(first.type==='HelpNegotiationsEnabledV1')must(events.length===1&&
    first.causationId==='help-negotiations-enable-v1'&&matches([prepareNegotiationsEnable(before)],events),
    'CORRUPT_COMMANDS','Negotiation requires explicit host-only enable');
  if(first.type==='SocialHelpConsequencesEnabledV1')must(events.length===1&&
    first.causationId==='social-help-consequences-enable-v1'&&matches([prepareHelpConsequencesEnable(before)],events),
    'CORRUPT_COMMANDS','Consequence policy requires explicit host-only opt-in');
  if(events.some(e=>e.type==='SocialHelpMissedV1'))must(first.type==='SchedulerStep'&&
    events.filter(e=>e.type==='SocialHelpMissedV1').every(e=>e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Terminal help outcome must share scheduler bundle');
  if(first.type==='ContactHelpPolicyEnabledV1')must(events.length===1&&
    first.causationId==='contact-help-policy-enable-v1'&&matches([prepareContactHelpPolicyEnable(before)],events),
    'CORRUPT_COMMANDS','Contact policy requires explicit host-only opt-in');
  if(first.type==='SocialHelpAutonomyEnabledV1')must(events.length===1&&
    first.causationId==='social-help-autonomy-enable-v1',
    'CORRUPT_COMMANDS','Autonomous help requires independent host opt-in');
  if(first.type==='SocialHelpExperienceEnabledV1')must(events.length===1&&
    first.causationId==='social-help-experience-enable-v1'&&matches([prepareHelpExperienceEnable(before)],events),
    'CORRUPT_COMMANDS','Autonomous help memory requires separate host opt-in');
  // The original response consequences stay contiguous, then E1 scheduler reservations follow.
  // The bundle cannot omit, duplicate or inject a schedule for an unrelated request.
  const committedHelp=events.filter(e=>before.socialHelpFulfillment&&(
    e.type==='CommitmentMade'&&typeof e.payload.id==='string'&&e.payload.id.startsWith('help:')&&
      before.people[e.payload.ownerId]?.kind==='NPC' || e.type==='HelpCounterAcceptedV1'))
    .map(e=>e.type==='HelpCounterAcceptedV1'?e.payload.newRequestId:e.payload.id.slice(5));
  const addedHelp=events.filter(e=>e.type==='SocialHelpScheduledV1');
  must(canonical(committedHelp)===canonical(addedHelp.map(e=>e.payload.requestId))&&
    (addedHelp.length===0||events.slice(-addedHelp.length).every(e=>e.type==='SocialHelpScheduledV1')),
    'CORRUPT_COMMANDS','Autonomous help plans must follow accepted commitments in the same atomic bundle');
  if(events.some(e=>e.type==='SocialHelpFulfilledV1'))must(first.type==='SchedulerStep'&&
    events.filter(e=>e.type==='SocialHelpFulfilledV1').every(e=>e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','A help outcome requires its own scheduler step in one bundle');
  if(first.type==='SocialActionEvidenceEnabledV1')must(events.length===1&&
    first.causationId==='social-action-evidence-enable-v1'&&matches([prepareSocialActionEnable(before)],events),
    'CORRUPT_COMMANDS','Social action evidence requires explicit host opt-in');
  if(first.type==='SocialActionExperienceEnabledV1')must(events.length===1&&
    first.causationId==='social-action-experience-enable-v1'&&matches([prepareSocialExperienceEnable(before)],events),
    'CORRUPT_COMMANDS','Participant memories require explicit host opt-in');
  if(first.type==='SocialActionReportingEnabledV1')must(events.length===1&&
    first.causationId==='social-action-reporting-enable-v1'&&matches([prepareSocialReportingEnable(before)],events),
    'CORRUPT_COMMANDS','Reporting requires explicit host opt-in');
  if(first.type==='SocialReportRelayEnabledV1')must(events.length===1&&
    first.causationId==='social-report-relay-enable-v1'&&matches([prepareSocialRelayEnable(before)],events),
    'CORRUPT_COMMANDS','Relay requires a separate verified host opt-in');
  if(first.type==='SocialReportRelayedV1')must(events.length===1&&
    matches([prepareSocialRelay(before,first.payload)],events),
    'CORRUPT_COMMANDS','Relay requires an attested owner-scoped source');
  if(first.type==='SocialReportDeliveredV1')must(events.length===1&&
    matches([prepareSocialReport(before,first.payload)],events),
    'CORRUPT_COMMANDS','Social report must match a verified host transfer');
  if(first.type==='SocialActConfirmedV1')must(events.length===1&&
    matches([prepareSocialAct(before,first.payload)],events),
    'CORRUPT_COMMANDS','Social act must match an authenticated host attestation');
  if(first.type==='SocialInteractionRecorded')must(events.length===1&&matches([prepareInteraction(before,first.payload.actorId,first.payload.partnerId,first.payload.kind)],events),
    'CORRUPT_COMMANDS','External interaction requires one validated host event');
  if(first.type==='AICallReserved')must(events.length===1&&first.causationId===`ai-reserve:${first.payload.messageId}`,
    'CORRUPT_COMMANDS','AI reservation requires stable message key');
  if(first.type==='AIGenerationRecorded')must(events.length===1&&first.causationId===`ai-result:${first.payload.messageId}`&&
    before.intelligence.ai.reservations[first.payload.messageId]==='OPEN',
    'CORRUPT_COMMANDS','AI result requires a prior reservation');

  if(events.some(e=>e.type==='GoalsJobsEnabled'))must(first.type==='GoalsJobsEnabled'&&events.length===1&&
    first.causationId==='goals-jobs-enable-v1'&&matches([prepareGoalsEnable(before)],events),
    'CORRUPT_COMMANDS','Goals require explicit trusted host opt-in');
  if(first.type==='WorkOrdersEnabledV2')must(events.length===1&&first.causationId==='work-orders-enable-v2'&&
    matches([prepareWorkOrdersV2Enable(before)],events),
    'CORRUPT_COMMANDS','V2 work ledger requires a trusted host opt-in');
  if(first.type==='WorkProfilesEnabledV3')must(events.length===1&&first.causationId==='work-profiles-enable-v3'&&
    matches([prepareWorkProfilesV3Enable(before)],events),
    'CORRUPT_COMMANDS','V3 work profile system requires explicit host opt-in');
  if(first.type==='WorkHelpRequestsEnabledV1')must(events.length===1&&
    first.causationId==='work-help-requests-enable-v1'&&matches([prepareWorkHelpRequestsEnable(before)],events),
    'CORRUPT_COMMANDS','Work-help protocol requires explicit host opt-in');
  const helpEvents=events.filter(e=>WORK_HELP_EVENTS.has(e.type)&&e.type!=='WorkHelpRequestsEnabledV1');
  if(helpEvents.length)must(first.type==='SchedulerStep'&&helpEvents.every(e=>
    e.payload.sourceSchedulerStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Work-help request and consent must follow their own scheduler step');
  const v3JobEvents=events.filter(e=>WORK_V3_EVENTS.has(e.type)&&e.type!=='WorkProfilesEnabledV3');
  if(v3JobEvents.length)must(first.type==='SchedulerStep'&&v3JobEvents.every(e=>e.payload.sourceStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Work V3 events require their exact scheduler step');
  const v2JobEvents=events.filter(e=>WORK_V2_EVENTS.has(e.type)&&e.type!=='WorkOrdersEnabledV2');
  if(v2JobEvents.length)must(first.type==='SchedulerStep'&&v2JobEvents.every(e=>e.payload.sourceStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Work V2 facts require their exact scheduler step');
  const jobEvents=events.filter(e=>GOAL_EVENT_TYPES.has(e.type)&&e.type!=='GoalsJobsEnabled');
  if(jobEvents.length)must(first.type==='SchedulerStep'&&jobEvents.every(e=>e.payload.sourceStepEventId===first.eventId),
    'CORRUPT_SCHEDULER','Job facts require their exact scheduler step in the same atomic bundle');
  if(events.some(e=>e.type==='HostTimeAdvanced'))must(first.type==='HostTimeAdvanced'&&events.length===1&&
    first.causationId.startsWith('host-advance:'),'CORRUPT_COMMANDS','Host advance requires its own receipt bundle');
  const characterEvents=events.filter(e=>e.type==='CharacterFoundationInitialized');
  if(characterEvents.length){
    must(first===characterEvents[0]&&events.length===1&&first.causationId==='character-foundation-enable-v1',
      'CORRUPT_COMMANDS','Character upgrade requires its explicit host bundle');
    const f=first.payload.foundation;
    must(matches([prepareCharacterInitialization(before,{generationSeed:f.generationSeed,generatorVersion:f.generatorVersion})],events),
      'CORRUPT_COMMANDS','Character upgrade differs from versioned generator');
  }
  if(events.some(e=>e.type==='ExperienceLearningEnabled')){
    must(first.type==='ExperienceLearningEnabled'&&events.length===1&&
      first.causationId==='learning-enable-v1'&&matches([prepareLearningEnable(before)],events),
      'CORRUPT_COMMANDS','Experience learning requires a trusted host-only opt-in');
  }
  if(events.some(e=>e.type==='AppraisalTrackingEnabled')){
    must(first.type==='AppraisalTrackingEnabled'&&events.length===1&&
      first.causationId==='appraisal-enable-v1'&&
      matches([prepareAppraisalEnable(before)],events),
      'CORRUPT_COMMANDS','Appraisal tracking must be an explicit host opt-in');
  }
  const authorized=events.filter(e=>e.authorizationRef!==null);
  if(authorized.length){
    const ref=authorized[0].authorizationRef,m=before.mandates[ref];
    must(m&&authorized.length===events.length&&events.every(e=>e.authorizationRef===ref),'CORRUPT_COMMANDS','Partial authorization bundle');
    let action;try{action=JSON.parse(m.scopeKey);}catch{throw new WorldError('CORRUPT_COMMANDS','Invalid authorization scope');}
    const planned=prepare(before,action);
    must(authorize(before,action,planned,'delegated',ref),'CORRUPT_COMMANDS','Invalid delegated scope');
    must(matches([...planned.changes,{type:'MandateConsumed',actorId:null,affectedIds:[before.protagonistId],payload:{id:ref},visibility:'INTERNAL'}],events),
      'CORRUPT_COMMANDS','Delegated events do not match their exact scope/consumption');
  }else must(!events.some(e=>e.type==='MandateConsumed'),'CORRUPT_COMMANDS','Unpaired mandate consumption');
  if(first.type==='SocialAutonomyEnabled')must(events.length===1&&first.causationId==='social-encounters-enable-v1',
    'CORRUPT_COMMANDS','Social autonomy may only be enabled by its trusted host action');
  must(!events.some(e=>e.type==='SocialEncountered')||first.type==='SchedulerStep',
    'CORRUPT_SCHEDULER','Encounters must originate in a deterministic scheduler task');
  if(first.type==='SchedulerInitialized')must(matches([prepareScheduler(before,first.payload.rngSocial,first.payload.scheduler?.needsInitializationVersion===undefined?1:2)],events),'CORRUPT_SCHEDULER','Scheduler initialization differs from deterministic rules');
  // Verify not merely validity of emitted effects, but also mandatory presence.
  // Every derived event must be inside the identical atomic scheduler bundle.
  if(first.type==='SchedulerStep'&&before.supportImpacts){
    let intermediate=before;
    for(let i=0;i<events.length;i++){
      const e=events[i];intermediate=applyEvent(intermediate,e);
      const planned=e.type==='AutonomousHelpRequestedV1'?prepareHelpCaseOpen(intermediate,e.payload.request.id):
        e.type==='SocialHelpFulfilledV1'?prepareSupportStart(intermediate,e.payload.requestId):
        e.type==='SupportInteractionCompletedV1'?
          (prepareSupportOutcome(intermediate,e.payload.caseId)??prepareHelpImpact(intermediate,e.payload.caseId)):null;
      if(planned){
        const next=events[i+1];
        must(!!next&&matches([planned],[next])&&next.causationId===e.causationId,
          'CORRUPT_SCHEDULER','Missing or altered mandatory same-bundle support evidence');
      }
    }
  }
  if(first.type==='PracticalJobHelpEnabledV1')must(events.length===1&&first.causationId==='practical-job-help-enable-v1'&&
    matches([preparePracticalHelpEnable(before)],events),
    'CORRUPT_COMMANDS','Practical job opt-in must be explicit and canonical');
  if(first.type==='SocialSupportImpactsEnabledV1')must(events.length===1&&
    matches([prepareSupportImpactsEnable(before)],events),
    'CORRUPT_COMMANDS','Support opt-in must be canonical and host-owned');
  if(first.type==='SocialSupportOutcomesEnabledV1')must(events.length===1&&
    first.causationId==='support-outcomes-enable-v1'&&
    matches([prepareSupportOutcomesEnable(before)],events),
    'CORRUPT_COMMANDS','Support outcomes require canonical trusted-host opt-in');
  if(first.type==='SchedulerStep')must(matches(nextSchedulerChanges(before),events.filter(e=>
    !['SocialHelpScheduledV1','HelpCaseOpenedV1','SupportInteractionStartedV1','HelpImpactAppliedV1','SupportOutcomeAppliedV1','PracticalJobHelpResolvedV1'].includes(e.type))),'CORRUPT_SCHEDULER','Scheduler task bundle differs from deterministic rules');
  if(first.type==='SchedulerStep'&&first.payload.practicalAssistFinishProof){
    const afterStep=applyEvent(before,first);
    const derived=resolvePracticalHelpChange(afterStep,first.payload.practicalAssistFinishProof);
    must(matches([derived],events.filter(e=>e.type==='PracticalJobHelpResolvedV1')),
      'CORRUPT_SCHEDULER','Practical work result must be present in the same scheduler transaction');
  }else must(!events.some(e=>e.type==='PracticalJobHelpResolvedV1'),
    'CORRUPT_SCHEDULER','Unsolicited practical work result');
  if(first.type==='VenueScenarioQueued'){
    const added=first.payload.queue.filter(t=>t.id>=before.scheduler.nextTaskId);
    must(added.length>=2,'CORRUPT_SCHEDULER','Missing venue tasks');
    const t=added[0];
    must(matches([prepareVenueScenario(before,{at:t.at,startsAt:t.startsAt,endsAt:t.endsAt,venueId:t.venueId,npcIds:added.map(t=>t.personId)})],events),'CORRUPT_SCHEDULER','Venue queue differs from requested tasks');
  }
}

/** One incremental replay; prefix hashes are computed only at command/snapshot endpoints. */
export function validateArchive(data,{snapshots=true,clock=true}={}){
  const {events,commands,seed,state}=data;
  must(Array.isArray(events)&&events.length>0&&Array.isArray(commands),'CORRUPT_COMMANDS','Missing history/commands');
  validateSeed(seed);
  must(seed.worldId===data.worldId&&hash(seed)===data.seedHash&&events[0].type==='WorldInitialized'&&hash(events[0].payload.seed)===data.seedHash,
    'CORRUPT_SEED','Seed archive and initial event disagree');
  const commandMap=new Map();
  for(const c of commands){
    must(c&&key(c.key)&&hash64(c.digest)&&!commandMap.has(c.key)&&c.result?.status==='COMMITTED'&&int(c.result.version)&&c.result.version>=2&&hash64(c.result.stateHash)&&Array.isArray(c.result.eventIds)&&c.result.eventIds.length>0,
      'CORRUPT_COMMANDS','Invalid command record');
    commandMap.set(c.key,c);
  }
  const snapMap=new Map();
  if(snapshots){
    must(Array.isArray(data.snapshots),'CORRUPT_SNAPSHOT','Missing snapshot list');
    for(const s of data.snapshots){
      must(s&&int(s.seq)&&s.seq>=1&&s.seq<=events.length&&!snapMap.has(s.seq)&&hash64(s.hash)&&s.state?.version===s.seq&&hash(s.state)===s.hash,
        'CORRUPT_SNAPSHOT','Invalid snapshot record');snapMap.set(s.seq,s);
    }
  }
  let rebuilt=null,bundleStart=null,bundle=[],socialSeen=false;
  const checked=new Set(),allowedRelationshipEvents=new Set(),actionIds=new Set();
  const subtreeCache=new WeakMap();
  const replayHash=root=>{
    if(!isDomainState(root))return hash(root);
    const ks=Object.keys(root).sort(),parts=[];
    for(let i=0;i<ks.length;i++){
      const k=ks[i],v=root[k];
      if(v!==null&&typeof v==='object'){
        let sub=subtreeCache.get(v);
        if(sub===undefined){
          if(k==='memory'&&v.byNpc&&typeof v.byNpc==='object'){
            const mks=Object.keys(v).sort(),mparts=[];
            for(const mk of mks){
              if(mk==='byNpc'){
                let byNpcStr=subtreeCache.get(v.byNpc);
                if(byNpcStr===undefined){
                  const nks=Object.keys(v.byNpc).sort(),nparts=[];
                  for(const nk of nks){
                    const nv=v.byNpc[nk];
                    let nstr=subtreeCache.get(nv);
                    if(nstr===undefined){nstr=canonical(nv);subtreeCache.set(nv,nstr);}
                    nparts.push(JSON.stringify(nk)+':'+nstr);
                  }
                  byNpcStr='{'+nparts.join(',')+'}';
                  subtreeCache.set(v.byNpc,byNpcStr);
                }
                mparts.push('"byNpc":'+byNpcStr);
              }else mparts.push(JSON.stringify(mk)+':'+canonical(v[mk]));
            }
            sub='{'+mparts.join(',')+'}';
          }else sub=canonical(v);
          subtreeCache.set(v,sub);
        }
        parts.push(JSON.stringify(k)+':'+sub);
      }else parts.push(JSON.stringify(k)+':'+canonical(v));
    }
    return createHash('sha256').update('{'+parts.join(',')+'}').digest('hex');
  };
  function finishBundle(){
    if(!bundle.length)return;
    if(bundle[0].seq===1){must(bundle.length===1,'CORRUPT_COMMANDS','Initialization must be a separate bundle');return;}
    const k=bundle[0].causationId,c=commandMap.get(k);
    must(c&&!checked.has(k),'CORRUPT_COMMANDS',`Missing or reused command record: ${k}`);
    validateEventBundle(bundleStart,bundle,rebuilt);
    must(c.result.version===rebuilt.version&&canonical(c.result.eventIds)===canonical(bundle.map(e=>e.eventId)),
      'CORRUPT_COMMANDS','Command result does not cover its exact contiguous event bundle');
    const currentHash=replayHash(rebuilt);
    // Proven pre-social projection hashes remain retry-compatible while that projection is still empty.
    const {social,...preSocial}=rebuilt;
    const legacyHash=!isDomainState(rebuilt)&&!socialSeen&&Object.values(social).every(x=>Object.keys(x).length===0)?hash(preSocial):null;
    must(c.result.stateHash===currentHash||c.result.stateHash===legacyHash,'CORRUPT_COMMANDS',
      `Command result hash differs from its event prefix at ${rebuilt.version} (${bundle[0].type})`);
    checked.add(k);
  }
  for(let i=0;i<events.length;i++){
    const e=events[i];
    if(bundle.length&&bundle[0].causationId!==e.causationId){finishBundle();bundle=[];}
    if(!bundle.length)bundleStart=rebuilt;
    if(e.type==='HelpResponded'){
      const planned=prepareSocial(rebuilt,{type:'RESPOND_HELP',actorId:e.actorId,requestId:e.payload.requestId,response:e.payload.response});
      const fragment=events.slice(i,i+planned.length);
      must(fragment.every(x=>x.causationId===e.causationId)&&matches(planned,fragment),'CORRUPT_COMMANDS','Help response is missing required atomic consequences');
      for(const ev of fragment)if(ev.type==='RelationshipAdjusted')allowedRelationshipEvents.add(ev.eventId);
    }
    if(e.type==='RelationshipAdjusted')must(allowedRelationshipEvents.has(e.eventId),'INVALID_EVIDENCE','Relationship effect is not backed by its atomic help response');
    if(['ActionStartedV2','ActionCompletedV2'].includes(e.type)&&e.actorId!==null){
      const executionId=e.payload?.execution?.id;
      must(typeof executionId==='string'&&!actionIds.has(executionId),
        'CORRUPT_ACTION_HISTORY','Duplicate action execution ID in immutable journal');
      actionIds.add(executionId);
    }
    if(bundle.length&&isDomainState(rebuilt))must(!!nextMemoryChange(rebuilt)||!!nextSocialConsequence(rebuilt),'CORRUPT_COMMANDS','Unrelated derived event in social/memory bundle');
    if(isDomainState(rebuilt)&&e.schemaVersion===2){
      rebuilt=applyDomainEvent(rebuilt,e,TRUSTED_REPLAY_VALIDATION,seed);
      if(e.seq%256===0)validateDomainState(rebuilt);
    }else rebuilt=applyEvent(rebuilt,e);
    bundle.push(e);
    if(['KnowledgeRecorded','HelpRequested','AutonomousHelpRequestedV1','HelpResponded','RelationshipAdjusted','SocialAutonomyEnabled','SocialEncountered'].includes(e.type))socialSeen=true;
    const snap=snapMap.get(e.seq);
    if(snap)must(hash(rebuilt)===snap.hash,'CORRUPT_SNAPSHOT','Snapshot disagrees with event prefix');
  }
  finishBundle();
  must(checked.size===commandMap.size,'CORRUPT_COMMANDS','Unattributed extra command record');
  must(rebuilt.worldId===data.worldId&&hash(rebuilt)===hash(state),'REPLAY_DIVERGENCE','Projection differs from history');
  validateScheduler(rebuilt);
  if(clock)validateClock(data.offlineClock,rebuilt);
  return rebuilt;
}
