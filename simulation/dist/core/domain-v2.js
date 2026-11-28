import { prepareFounderApprovalUpgrade, prepareFounderAuthorityMigration, initialFounderAuthority, assertFounderAction, assertFounderEvent, prepareFounderMandate, applyFounderMandate, validateFounderAuthority, prepareFounderApproval, applyFounderApproval, constructionCommitmentFromEvent, consumeConstructionApproval, consumeMapApproval } from './domain-founder-authority.js';
import { prepareInstitutionAction, applyInstitutionEvent, validateInstitutions } from './domain-institutions.js';
import { prepareEmigrationAction, applyEmigrationEvent, validateEmigration } from './domain-emigration.js';
import { prepareToolAction, applyToolEvent, validateMaintenance } from './domain-maintenance.js';
import { toolBusy } from './domain-tool-state.js';
import { applyMapExpansion, prepareMapExpansion } from './domain-map-expansion.js';
import { prepareCitySurvey, applyCitySurvey, validateCitySurveys } from './domain-city-survey.js';
import { prepareCivicGreenAction, applyCivicGreenEvent, validateCivicGreen } from './domain-civic-green.js';
import { prepareFurnishingAction, applyFurnishingEvent, validateFurnishings } from './domain-furnishings.js';
import { prepareWaterAction, applyWaterEvent, validateWater } from './domain-water.js';
import { prepareLifeAction, applyLifeEvent, validateLife, newLifeResident } from './domain-life.js';
import { preparePropertyAction, applyPropertyEvent, validateProperty, actionFromPropertyRecord } from './domain-property.js';
import { prepareWorkshopAction, applyWorkshopEvent, validateWorkshop } from './domain-workshop.js';
import { workshopOnDuty } from './domain-workshop-state.js';
import { prepareCareAction, applyCareEvent, validateCare } from './domain-house-care.js';
import { prepareCommunityAction, applyCommunityEvent, validateCommunityConsent } from './domain-community-consent.js';
import { prepareEconomyAction, applyEconomyEvent, validateEconomy } from './domain-economy.js';
import { prepareFiscalAction, applyFiscalEvent, validateFiscalLedger } from './domain-fiscal.js';
import { GOVERNANCE_EVENTS, prepareGovernanceAction, applyGovernanceEvent, validateGovernance } from './domain-governance.js';
import { prepareCottageAction, applyCottageAction, validateCottage } from './domain-cottage.js';
import { prepareHouseholdAction, applyHouseholdEvent, validateHousehold } from './domain-household.js';
import { prepareLivelihoodAction, applyLivelihoodEvent, validateLivelihood } from './domain-livelihood.js';
import { prepareCognitionAction, applyCognitionEvent, validateCognition } from './domain-cognition.js';
import { prepareGardenAction, applyGardenEvent, validateGarden } from './domain-garden.js';
import { gardenActorJob } from './domain-garden-state.js';
import { prepareWorldGeometryMove, applyWorldGeometryMove, validateWorldGeometry } from './domain-world-geometry.js';
import { prepareConstructionAction, applyConstructionEvent, validateConstruction } from './domain-construction.js';
import { constructionOnDuty } from './domain-construction-worker-policy.js';
import { prepareMarketAction, applyMarketEvent, validateLocalMarket, accrueRetailPayroll } from './domain-local-market.js';
import { keepContactSeek } from './domain-retention.js';
import { prepareOfficeWorkAction, applyOfficeWorkEvent, validateOfficeWork } from './domain-office-work.js';
import { prepareOfficeRecruit, applyOfficeRecruit } from './domain-recruitment.js';
import { prepareExternalVisit, applyExternalVisit, validateExternalVisits } from './domain-external-visits.js';
import { prepareResidencyProspect, applyResidencyProspect, validateResidencyProspects } from './domain-residency-prospects.js';
import { prepareResidentialHousing, applyResidentialHousing, validateResidentialHousing } from './domain-residential-housing.js';
import { prepareRoomDecision, applyRoomDecision } from './domain-resident-admission.js';
import { nextClaimReview, applyClaimReview } from './domain-claim-reactions.js';
import { prepareSocialClaimAction, applySocialClaimChange } from './domain-social-claims.js';
import { prepareLocationReportAction, applyLocationReportChange } from './domain-location-reports.js';
import { validateLocalSpaceConfig, initialLocalSpace, validateLocalSpace, prepareLocalAction, nextLocalStep, nextLocalPlan, nextLocalSense, applyLocalSenseChange, applyLocalChange, reconcileLocalTravel, prepareLocalExitRequest, nextLocalExit, applyLocalExitChange, prepareSeamlessContextWalk } from './domain-local-space.js';
import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { PORTABLE_TRAITS, validatePortableTags } from './portable-personality.js';
import { initialNeedsV2 } from './initial-needs.js';
import { advanceNeeds } from './activity-policy.js';
import { accrueDomainNeeds } from './domain-recovery.js';
import { validateHomeRecoveryConfig } from './domain-home-recovery.js';
import { availableRegisteredActions, validateActionPack, initialActionRuntime, actionExecutionById, upgradeActionRuntime, applyActionRuntimeUpgrade, upgradeActionRuntimeV3, applyActionRuntimeUpgradeV3, prepareRegisteredAction, prepareRegisteredFinish, applyRegisteredChange, validateActionRuntime } from './capabilities.js';
import { previewRegisteredEffects } from './domain-action-rules.js';
import { runningAction } from './domain-action-state.js';
import { householdExperience } from './house-experience.js';
import { validateDomainMemoryConfig, initialDomainMemory, queueExperience, nextMemoryChange, applyMemoryDerived, prepareMemoryAction, applyMemoryAction, validateDomainMemoryState } from './domain-memory.js';
import { validateDomainDecisionPolicy } from './domain-decision.js';
import { validateDomainPlanningPolicy, planDomainGoals, isMultiStepPlanning, hasReviewHardening } from './domain-planning.js';
import { validateSocialConfig, initialSocialCommitments, prepareSocialAction, applySocialChange, findVerifiedFulfillments, nextSocialConsequence, nextDueChange, validateSocialState, evaluatePartnerExperience } from './domain-commitments.js';
import { prepareMeetingAction, applyMeetingChange, nextMeetingExpiry, nextMeetingCheck, nextScheduledMeetingInvitation, nextAutonomousMeeting } from './domain-meetings.js';
import { validateContactConfig, initialContacts, prepareContactAction, applyContactChange, validateContactState, nextContactInvitation, nextContactClosing, nextContactBoundaryChoice, applyContactCommitmentEvidence } from './domain-contacts.js';
import { contactBusy } from './domain-contact-activity.js';
import { validateSocialVisitConfig, initialSocialVisits, nextSocialVisitChange, applySocialVisitChange, validateSocialVisitState, selectScheduledWork, evaluateWorkChoice } from './domain-visits.js';
import { hasMeasuredRest, hasWorkFairness, hasTemporalConsistencyV8 } from './domain-visit-versions.js';
import { dailyPhase, routineFor } from './domain-daily-routine.js';
import { validateWorldInteractionConfig, initialWorldInteractions, nextWorldInteractionChange, applyWorldInteractionChange, validateWorldInteractionState, objectOffersAction, evaluateWorldInteractions } from './domain-world-interactions.js';
const fail = (code, msg)=>{
    throw new WorldError(code, msg);
};
function valid(ok, msg, code = 'INVALID_SEED') {
    if (!ok) fail(code, msg);
}
const record = (v)=>!!v && typeof v === 'object' && !Array.isArray(v);
const integer = (n, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const safeId = (id)=>typeof id === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(id) && ![
        'constructor',
        'prototype',
        '__proto__',
        'world'
    ].includes(id);
const keys = (v, allowed)=>Object.keys(v).every((k)=>allowed.includes(k));
const map = (items)=>Object.fromEntries(items.map((x)=>[
            x.id,
            clone(x)
        ]));
const taskOrder = (a, b)=>a.at - b.at || a.priority - b.priority || a.id - b.id;
const sorted = (tasks)=>tasks.sort(taskOrder);
const queueOrdered = (tasks)=>tasks.every((task, i)=>i === 0 || taskOrder(tasks[i - 1], task) <= 0);
export function isDomainState(s) {
    return record(s) && s.domainContractVersion === 2;
}
export function validateDomainSeed(input) {
    valid(record(input), 'Expected domain seed');
    const s = input;
    valid(keys(s, [
        'schemaVersion',
        'domainContractVersion',
        'rulesetVersion',
        'confirmedByUser',
        'worldId',
        'simMinute',
        'contexts',
        'people',
        'authority',
        'personalities',
        'actionPack',
        'memory',
        'decision',
        'planning',
        'socialCommitments',
        'socialContacts',
        'socialVisits',
        'homeRecovery',
        'worldInteractions',
        'localSpace',
        'founderAuthorityVersion'
    ]) && s.schemaVersion === 3 && s.domainContractVersion === 2 && s.rulesetVersion === 2 && s.confirmedByUser === true, 'Unsupported domain contract');
    valid(typeof s.worldId === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(s.worldId) && integer(s.simMinute, 0, Number.MAX_SAFE_INTEGER - 1440), 'Invalid domain world/time');
    valid(Array.isArray(s.contexts) && s.contexts.length >= 1 && s.contexts.length <= 128 && s.contexts.every((c)=>record(c) && safeId(c.id) && [
            'LOGICAL',
            'SPATIAL'
        ].includes(c.kind) && keys(c, [
            'id',
            'kind',
            'name',
            'connections'
        ]) && (c.name === undefined || typeof c.name === 'string' && c.name.trim().length > 0 && c.name.length <= 160)) && new Set(s.contexts.map((c)=>c.id)).size === s.contexts.length, 'Invalid contexts');
    for (const c of s.contexts){
        if (c.kind === 'LOGICAL') valid(c.connections === undefined, 'Logical contexts cannot carry physical links');
        else {
            valid(Array.isArray(c.connections) && c.connections.length <= 127, 'Spatial contexts require explicit connections');
            valid(new Set(c.connections.map((e)=>e?.contextId)).size === c.connections.length, 'Duplicate context link');
            for (const e of c.connections){
                const other = s.contexts.find((x)=>x.id === e?.contextId);
                valid(record(e) && keys(e, [
                    'contextId',
                    'minutes'
                ]) && integer(e.minutes, 1, 1440) && other?.kind === 'SPATIAL' && other.id !== c.id && Array.isArray(other.connections) && other.connections.some((back)=>back?.contextId === c.id && back.minutes === e.minutes), 'Invalid/asymmetric spatial link');
            }
        }
    }
    valid(Array.isArray(s.people) && s.people.length >= 1 && s.people.length <= 64 && s.people.every((p)=>record(p) && keys(p, [
            'id',
            'name',
            'kind',
            'contextId'
        ]) && safeId(p.id) && p.kind === 'NPC' && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 160 && s.contexts.some((c)=>c.id === p.contextId)) && new Set(s.people.map((p)=>p.id)).size === s.people.length, 'Invalid domain NPCs');
    valid(s.founderAuthorityVersion === undefined || (s.founderAuthorityVersion === 1 || s.founderAuthorityVersion === 2) && s.people.length === 6, 'Founder authority requires exactly six genesis residents', 'INVALID_FOUNDER_SEED');
    valid(record(s.authority) && keys(s.authority, [
        'mode'
    ]) && s.authority.mode === 'HOST_BOUND_PRINCIPALS', 'Invalid domain authority');
    const f = s.personalities;
    valid(record(f) && keys(f, [
        'schemaVersion',
        'generatorVersion',
        'generationSeed',
        'profiles'
    ]) && f.schemaVersion === 1 && f.generatorVersion === 2 && integer(f.generationSeed, 0, 0xffffffff) && Array.isArray(f.profiles) && canonical(f.profiles.map((p)=>p?.personId).sort()) === canonical(s.people.map((p)=>p.id).sort()), 'Invalid domain personality foundation');
    for (const p of f.profiles)valid(record(p) && keys(p, [
        'personId',
        'traits',
        'interests'
    ]) && record(p.traits) && canonical(Object.keys(p.traits).sort()) === canonical([
        ...PORTABLE_TRAITS
    ].sort()) && PORTABLE_TRAITS.every((t)=>integer(p.traits[t], 0, 10)) && canonical(p.interests) === canonical(validatePortableTags(p.interests, 'domain interests')), 'Invalid domain profile');
    if (s.actionPack !== undefined) validateActionPack(s.actionPack, s.people, s.contexts);
    if (s.memory !== undefined) validateDomainMemoryConfig(s.memory, s.people);
    if (s.decision !== undefined) {
        valid(s.memory !== undefined && s.actionPack !== undefined, 'Decision requires action and private memory modules', 'INVALID_DECISION_POLICY');
        validateDomainDecisionPolicy(s.decision);
    }
    if (s.planning !== undefined) {
        valid(s.decision !== undefined && s.actionPack !== undefined, 'Planning requires decision and action modules', 'INVALID_PLANNING_POLICY');
        if (s.planning.ruleVersion === 5) valid(s.socialCommitments !== undefined, 'Planning V5 requires socialCommitments module', 'INVALID_PLANNING_POLICY');
        validateDomainPlanningPolicy(s.planning, s.people, s.actionPack);
    }
    if (s.socialContacts !== undefined) {
        valid(s.memory !== undefined, 'Contacts require private memory', 'INVALID_CONTACT_CONFIG');
        if (s.socialContacts.ruleVersion === 4 || s.socialContacts.ruleVersion === 5 || s.socialContacts.ruleVersion === 6 || s.socialContacts.ruleVersion === 7) valid(s.socialCommitments !== undefined, 'Contact V4 requires verified commitments', 'INVALID_CONTACT_CONFIG');
        validateContactConfig(s.socialContacts, s.people);
        if (s.socialContacts.ruleVersion === 7) valid(s.socialVisits?.ruleVersion === 10 && (s.memory?.ruleVersion === 2 || s.memory?.ruleVersion === 3 || s.memory?.ruleVersion === 4) && s.socialCommitments !== undefined && s.planning?.autoExecute === false, 'Meeting V7 requires visits V10, memory V2, commitments and one scheduler authority', 'INVALID_CONTACT_CONFIG');
    }
    if (s.socialVisits !== undefined) {
        valid(s.memory !== undefined && s.socialContacts !== undefined && s.socialContacts.ruleVersion >= 3, 'Social visits require contacts V3+ and private memory', 'INVALID_SOCIAL_VISITS');
        if (s.socialVisits.ruleVersion >= 4) valid(!!s.planning && s.planning.autoExecute === false, 'Work V4 requires personal goals and one scheduler authority', 'INVALID_SOCIAL_VISITS');
        validateSocialVisitConfig(s.socialVisits, s.contexts, s.people.map((x)=>x.id), s.actionPack);
    }
    if (s.homeRecovery !== undefined) {
        valid(s.socialVisits === undefined, 'Independent recovery cannot overlap visit-owned recovery', 'INVALID_RECOVERY_CONFIG');
        validateHomeRecoveryConfig(s.homeRecovery, s);
    }
    if (s.worldInteractions !== undefined) {
        valid(s.actionPack !== undefined, 'World interactions require registered action capabilities', 'INVALID_WORLD_INTERACTIONS');
        validateWorldInteractionConfig(s.worldInteractions, s.contexts, s.actionPack);
    }
    if (s.localSpace !== undefined) {
        validateLocalSpaceConfig(s.localSpace, s);
        if (s.localSpace.schemaVersion >= 4) valid(!s.socialVisits?.enabled, 'Seamless V4 requires spatial visit migration; legacy timed trips are disabled', 'INVALID_SOCIAL_VISITS');
    }
    if (s.socialCommitments !== undefined) {
        valid(s.actionPack !== undefined && s.memory !== undefined, 'Social commitments require action and private memory modules', 'INVALID_SOCIAL_CONFIG');
        validateSocialConfig(s.socialCommitments, s.people);
    }
}
export function initialDomainState(seed) {
    validateDomainSeed(seed);
    return {
        schemaVersion: 2,
        domainContractVersion: 2,
        rulesetVersion: 2,
        worldId: seed.worldId,
        version: 0,
        simMinute: seed.simMinute,
        ...seed.founderAuthorityVersion !== undefined ? {
            founderAuthority: initialFounderAuthority(seed.people.map((p)=>p.id), seed.founderAuthorityVersion)
        } : {},
        ...seed.actionPack ? {
            actions: initialActionRuntime(seed.actionPack)
        } : {},
        ...seed.memory ? {
            memory: initialDomainMemory(seed.memory, seed.people)
        } : {},
        ...seed.decision ? {
            decision: clone(seed.decision)
        } : {},
        ...seed.planning ? {
            planning: clone(seed.planning)
        } : {},
        ...seed.socialCommitments ? {
            socialCommitments: initialSocialCommitments(seed.socialCommitments)
        } : {},
        ...seed.socialContacts ? {
            socialContacts: initialContacts(seed.socialContacts)
        } : {},
        ...seed.socialVisits ? {
            socialVisits: initialSocialVisits(seed.socialVisits)
        } : {},
        ...seed.homeRecovery ? {
            homeRecovery: clone(seed.homeRecovery)
        } : {},
        ...seed.worldInteractions ? {
            worldInteractions: initialWorldInteractions(seed.worldInteractions)
        } : {},
        ...seed.localSpace ? {
            localSpace: initialLocalSpace(seed.localSpace)
        } : {},
        people: map(seed.people),
        contexts: map(seed.contexts),
        authority: clone(seed.authority),
        personalities: clone(seed.personalities),
        rng: {
            social: 173,
            generation: seed.personalities.generationSeed
        },
        queue: [],
        scheduler: {
            enabled: false,
            nextTaskId: 1,
            agents: {},
            processedTasks: 0
        }
    };
}
function registerScheduledResident(s, scheduler, queue, id) {
    scheduler.agents[id] = {
        personId: id,
        contextId: s.people[id].contextId,
        activity: 'WAIT',
        transit: null,
        needs: initialNeedsV2(id),
        updatedAt: s.simMinute,
        decisions: 0
    };
    queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute,
        priority: 5,
        personId: id,
        kind: 'DECIDE'
    });
    if ((s.socialCommitments?.config.ruleVersion === 3 || s.socialCommitments?.config.ruleVersion === 4) && s.socialCommitments.config.initiative.enabled) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 1,
        priority: 4,
        personId: id,
        kind: 'SOCIAL_INITIATIVE'
    });
    if (s.socialCommitments?.config.ruleVersion === 4 && s.socialCommitments.config.offer.enabled) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 2,
        priority: 4,
        personId: id,
        kind: 'SOCIAL_OFFER'
    });
    if (s.socialContacts?.config.enabled) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 3,
        priority: 4,
        personId: id,
        kind: 'CONTACT_SEEK'
    });
    if (s.socialVisits?.config.enabled) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 5,
        priority: 4,
        personId: id,
        kind: 'VISIT_PLAN'
    });
    if (s.worldInteractions?.config.enabled) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 7,
        priority: 4,
        personId: id,
        kind: 'OBJECT_PLAN'
    });
    if ((s.localSpace?.config.schemaVersion ?? 0) >= 2) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 11,
        priority: 4,
        personId: id,
        kind: 'LOCAL_PLAN'
    });
    if ((s.localSpace?.config.schemaVersion ?? 0) >= 5) queue.push({
        id: scheduler.nextTaskId++,
        at: s.simMinute + 2,
        priority: 3,
        personId: id,
        kind: 'LOCAL_SENSE'
    });
}
export function prepareDomainScheduler(s, seed = 173) {
    valid(!s.scheduler.enabled, 'Scheduler already enabled', 'SCHEDULER_ACTIVE');
    valid(integer(seed, 1, 0xffffffff), 'Invalid scheduler seed', 'BAD_SEED');
    const scheduler = clone(s.scheduler);
    scheduler.enabled = true;
    const queue = [];
    for (const id of Object.keys(s.people).sort())registerScheduledResident(s, scheduler, queue, id);
    sorted(queue);
    return {
        type: 'SchedulerInitialized',
        actorId: null,
        affectedIds: Object.keys(s.people).sort(),
        visibility: 'INTERNAL',
        payload: {
            scheduler,
            queue,
            rngSocial: seed
        }
    };
}
export function prepareDomainAction(s, a) {
    assertFounderAction(s, a.type, a.actorId, a);
    if (s.founderAuthority && a.type === 'LIVELIHOOD_ACCEPT') throw new WorldError('LIVELIHOOD_AUTH_REQUIRED', 'Separate authorization and claim required');
    if (a.type === 'FOUNDER_CONSTRUCTION_APPROVE' || a.type === 'FOUNDER_CONSTRUCTION_REVOKE' || a.type === 'FOUNDER_MAP_APPROVE') return prepareFounderApproval(s, a);
    if (a.type === 'FOUNDER_MANDATE_SET') return prepareFounderMandate(s, a);
    if (a.type.startsWith('INSTITUTION_')) return prepareInstitutionAction(s, a);
    if (a.type === 'RESIDENT_DEPART') return prepareEmigrationAction(s, a);
    if (toolBusy(s, a.actorId) && [
        'LIVELIHOOD_ACCEPT',
        'LIVELIHOOD_CLAIM',
        'FURNISH_USE_RESERVE',
        'FURNISH_USE_REPAIR',
        'GARDEN_ASSIGN',
        'GARDEN_COOK_START',
        'CIVIC_GREEN_ASSIGN',
        'WORKSHOP_START',
        'WATER_PLAN',
        'MARKET_ACCEPT_EMPLOYMENT',
        'MARKET_START_SHIFT',
        'CONSTRUCTION_VOLUNTEER',
        'LIFE_SUPPLY_ASSIGN'
    ].includes(a.type)) throw new WorldError('ACTION_BUSY', 'Maintenance work is active');
    const officeReserved = (id)=>Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id);
    if ((a.type === 'LIVELIHOOD_ACCEPT' || a.type === 'LIVELIHOOD_CLAIM') && (workshopOnDuty(s, a.actorId) || officeReserved(a.actorId) || gardenActorJob(s.garden, a.actorId)) || a.type === 'WORKSHOP_START' && officeReserved(a.actorId) || a.type === 'OFFICE_WORK_RESERVE' && (s.livelihood?.active?.actorId === a.personId || workshopOnDuty(s, a.personId))) throw new WorldError('ACTION_BUSY', 'Another work commitment is active');
    if (a.type.startsWith('CIVIC_GREEN_')) return prepareCivicGreenAction(s, a);
    if (a.type.startsWith('FURNISH_')) return prepareFurnishingAction(s, a);
    if (a.type.startsWith('CONSTRUCTION_')) return prepareConstructionAction(s, a);
    if (a.type.startsWith('MARKET_')) return prepareMarketAction(s, a);
    if (a.type.startsWith('COMMUNITY_')) return prepareCommunityAction(s, a);
    if (a.type.startsWith('LIFE_')) return prepareLifeAction(s, a);
    if (a.type.startsWith('GOVERNANCE_')) return prepareGovernanceAction(s, a);
    if (a.type.startsWith('COTTAGE_')) return prepareCottageAction(s, a);
    if (a.type.startsWith('HOUSEHOLD_')) return prepareHouseholdAction(s, a);
    if (a.type.startsWith('LIVELIHOOD_')) return prepareLivelihoodAction(s, a);
    if (a.type.startsWith('COGNITION_')) return prepareCognitionAction(s, a);
    if (a.type.startsWith('GARDEN_')) return prepareGardenAction(s, a);
    if (a.type.startsWith('WATER_')) return prepareWaterAction(s, a);
    if (a.type.startsWith('TOOL_')) return prepareToolAction(s, a);
    if (a.type.startsWith('PROPERTY_')) return preparePropertyAction(s, a);
    if (a.type.startsWith('WORKSHOP_')) return prepareWorkshopAction(s, a);
    if (a.type.startsWith('CARE_')) return prepareCareAction(s, a);
    if (a.type === 'ECONOMY_OPEN' || a.type === 'ECONOMY_INVEST_CAPITAL') return prepareEconomyAction(s, a);
    if (a.type.startsWith('FISCAL_')) return prepareFiscalAction(s, a);
    if (a.type === 'MAP_EXPAND') return prepareMapExpansion(s, a);
    if (a.type === 'CITY_SURVEY') return prepareCitySurvey(s, a);
    if (a.type === 'WORLD_GEOMETRY_MOVE') return prepareWorldGeometryMove(s, a);
    if (a.type.startsWith('OFFICE_WORK_') || a.type.startsWith('OFFICE_CASE_')) return prepareOfficeWorkAction(s, a);
    if (a.type === 'HIRE_OFFICE_NPC') return prepareOfficeRecruit(s, a);
    if (a.type === 'EXTERNAL_VISIT_INVITE' || a.type === 'EXTERNAL_VISIT_PROGRESS' || a.type === 'EXTERNAL_VISIT_MEET') return prepareExternalVisit(s, a);
    if (a.type === 'RESIDENCE_EXPLORE' || a.type === 'RESIDENCE_GUEST_CONSIDER' || a.type === 'RESIDENCE_VOTE') return prepareResidencyProspect(s, a);
    if (a.type === 'RESIDENCE_ROOM_OFFER' || a.type === 'RESIDENCE_ROOM_RELEASE') return prepareResidentialHousing(s, a);
    if (a.type === 'RESIDENCE_ROOM_REVIEW') return prepareRoomDecision(s, a);
    if (a.type === 'TELL_LOCATION_REPORT' || a.type === 'RELAY_LOCATION_REPORT' || a.type === 'CHECK_LOCATION_REPORT') return prepareLocationReportAction(s, a);
    if (a.type === 'TELL_CLAIM' || a.type === 'RELAY_CLAIM') return prepareSocialClaimAction(s, a);
    if (a.type === 'MOVE_LOCAL' || a.type === 'INTERRUPT_LOCAL' || a.type === 'USE_LOCAL_DOOR' || a.type === 'SEEK_LAST_SEEN') return prepareLocalAction(s, a);
    if (a.type === 'SHARE_MEMORY' || a.type === 'INTERPRET_MEMORY' || a.type === 'CONSOLIDATE_MEMORY') return prepareMemoryAction(s, a);
    if (a.type === 'PROPOSE_MEETING' || a.type === 'RESPOND_MEETING' || a.type === 'CANCEL_MEETING') return prepareMeetingAction(s, a);
    if (a.type === 'ARCHIVE_CONTACTS' || a.type === 'INVITE_CONTACT' || a.type === 'RESPOND_CONTACT' || a.type === 'DECIDE_CONTACT' || a.type === 'RECONNECT_CONTACT' || a.type === 'ASSESS_CONTACT_BOUNDARY') return prepareContactAction(s, a);
    if (a.type === 'EXECUTE_ACTION') {
        valid(!contactBusy(s, a.actorId), 'NPC is in a contact', 'CONTACT_BUSY');
        valid(typeof a.executionId !== 'string' || ![
            'auto-',
            'work-',
            'obj-'
        ].some((prefix)=>a.executionId.startsWith(prefix)), 'Reserved autonomous execution ID', 'INVALID_ACTION');
        return prepareRegisteredAction(s, a);
    }
    if (a.type === 'PROPOSE_COMMITMENT' || a.type === 'OFFER_COMMITMENT' || a.type === 'RESPOND_COMMITMENT' || a.type === 'CANCEL_COMMITMENT' || a.type === 'DECIDE_COMMITMENT') return prepareSocialAction(s, a);
    if (a.type === 'ADVANCE_TIME') {
        valid(a.actorId === 'world' && !s.scheduler.enabled && integer(a.toMinute) && a.toMinute > s.simMinute, 'Use trusted scheduled time', 'INVALID_TIME');
        return {
            type: 'WorldTimeAdvanced',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                toMinute: a.toMinute
            }
        };
    }
    valid(a.type === 'ENTER_CONTEXT', 'Action is not supported by this domain', 'INVALID_ACTION');
    valid(safeId(a.actorId) && safeId(a.contextId) && Object.hasOwn(s.people, a.actorId) && Object.hasOwn(s.contexts, a.contextId), 'Unknown actor/context', 'UNKNOWN_CONTEXT');
    const p = s.people[a.actorId], target = s.contexts[a.contextId];
    valid(p && target, 'Unknown actor/context', 'UNKNOWN_CONTEXT');
    const agent = s.scheduler.agents[p.id], from = s.contexts[p.contextId];
    valid(!runningAction(s, p.id) && !contactBusy(s, p.id), 'Actor is performing an action or contact', 'ACTION_BUSY');
    valid(!agent?.transit, 'Actor is already travelling', 'CONTEXT_BUSY');
    valid(from.id !== target.id, 'Already in this context', 'INVALID_CONTEXT');
    valid(from.kind === target.kind, 'No implicit logical/spatial bridge', 'CONTEXT_KIND_MISMATCH');
    if (from.kind === 'LOGICAL') return {
        type: 'ContextEnteredV2',
        actorId: p.id,
        affectedIds: [
            p.id
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: p.id,
            fromContextId: from.id,
            toContextId: target.id
        }
    };
    valid(s.scheduler.enabled, 'Physical travel requires a scheduler', 'SCHEDULER_INACTIVE');
    if ((s.localSpace?.config.schemaVersion ?? 0) >= 4) return prepareSeamlessContextWalk(s, p.id, target.id);
    const edge = from.connections.find((e)=>e.contextId === target.id);
    valid(edge && integer(s.simMinute + edge.minutes), 'No declared direct physical link', 'NO_ROUTE');
    if (s.localSpace?.config.schemaVersion === 3) return prepareLocalExitRequest(s, p.id, target.id);
    return {
        type: 'ContextTravelStartedV2',
        actorId: p.id,
        affectedIds: [
            p.id
        ],
        visibility: 'PUBLIC',
        payload: {
            personId: p.id,
            fromContextId: from.id,
            toContextId: target.id,
            departAt: s.simMinute,
            arriveAt: s.simMinute + edge.minutes
        }
    };
}
function nextIntention(s, personId, steps, at) {
    const previous = s.scheduler.agents[personId].intention;
    const same = previous && canonical(previous.steps) === canonical(steps);
    return {
        schemaVersion: 1,
        createdAt: same ? previous.createdAt : at,
        updatedAt: at,
        revision: same ? previous.revision : (previous?.revision ?? 0) + 1,
        remainingSteps: previous?.remainingSteps ?? (isMultiStepPlanning(s.planning) ? s.planning.maxDepth : 1),
        steps: clone(steps)
    };
}
function nextInitiative(s, task) {
    const c = s.socialCommitments?.config;
    valid((c?.ruleVersion === 3 || c?.ruleVersion === 4) && c.initiative.enabled, 'Initiative not enabled', 'INVALID_SCHEDULE');
    const projected = {
        ...s,
        simMinute: task.at
    };
    const records = Object.values(s.socialCommitments.records);
    const open = records.filter((r)=>r.requesterId === task.personId && [
            'PROPOSED',
            'ACCEPTED'
        ].includes(r.status));
    const agent = s.scheduler.agents[task.personId];
    let proposed = null;
    if (open.length < c.initiative.maxOpenPerRequester && records.length < c.maxRecords && agent && !agent.transit && !runningAction(s, task.personId) && s.planning) {
        const plan = planDomainGoals(projected, task.personId);
        const current = s.people[task.personId];
        const dueAt = task.at + c.initiative.dueMinutes;
        const partners = Object.values(s.people).filter((p)=>p.id !== task.personId && p.contextId === current.contextId && !s.scheduler.agents[p.id]?.transit && !runningAction(s, p.id)).map((p)=>({
                id: p.id,
                score: evaluatePartnerExperience(projected, task.personId, p.id).score
            })).filter((p)=>p.score >= c.initiative.minPartnerScore).sort((a, b)=>b.score - a.score || a.id.localeCompare(b.id));
        let selected = null;
        if (plan.chosenActionId) {
            const action = s.actions.pack.actions.find((a)=>a.id === plan.chosenActionId);
            if (action && action.durationMinutes <= c.initiative.dueMinutes) {
                for (const partner of partners){
                    if (availableRegisteredActions(projected, partner.id, plan.chosenTargetId ? {
                        targetId: plan.chosenTargetId
                    } : {}).some((a)=>a.actionId === plan.chosenActionId && a.allowed)) {
                        selected = {
                            actionId: plan.chosenActionId,
                            targetId: plan.chosenTargetId,
                            promisorId: partner.id
                        };
                        break;
                    }
                }
            }
        }
        if (!selected) {
            const targets = Object.values(s.actions?.resources ?? {}).filter((r)=>r.contextId === current.contextId).sort((a, b)=>a.id.localeCompare(b.id));
            const goals = s.planning.goals.filter((g)=>g.scope === 'TARGET' && (!g.personIds || g.personIds.includes(task.personId))).sort((a, b)=>a.id.localeCompare(b.id));
            let best = null;
            let examined = 0;
            outer: for (const goal of goals)for (const target of targets){
                const before = target.values[goal.key];
                if (before === undefined || before === goal.desired) continue;
                for (const partner of partners){
                    if (examined++ >= 64) break outer;
                    for (const allowed of availableRegisteredActions(projected, partner.id, {
                        targetId: target.id
                    })){
                        if (!allowed.allowed || !allowed.requiresTarget || allowed.durationMinutes > c.initiative.dueMinutes) continue;
                        const effect = previewRegisteredEffects(projected, partner.id, allowed.actionId, target.id).find((e)=>e.scope === 'TARGET' && e.key === goal.key);
                        if (!effect) continue;
                        const gain = (Math.abs(goal.desired - effect.before) - Math.abs(goal.desired - effect.after)) * goal.weight;
                        if (gain <= 0) continue;
                        const candidate = {
                            actionId: allowed.actionId,
                            targetId: target.id,
                            promisorId: partner.id,
                            gain,
                            trust: partner.score
                        };
                        if (!best || candidate.gain > best.gain || candidate.gain === best.gain && (candidate.trust > best.trust || candidate.trust === best.trust && `${candidate.promisorId}/${candidate.actionId}/${candidate.targetId}` < `${best.promisorId}/${best.actionId}/${best.targetId}`)) best = candidate;
                    }
                }
            }
            if (best) selected = {
                actionId: best.actionId,
                targetId: best.targetId,
                promisorId: best.promisorId
            };
        }
        if (selected && Number.isSafeInteger(dueAt) && dueAt <= task.at + 43200) {
            const request = {
                type: 'PROPOSE_COMMITMENT',
                actorId: task.personId,
                commitmentId: `autoprop_${task.id}`,
                promisorId: selected.promisorId,
                actionId: selected.actionId,
                dueAt,
                ...selected.targetId ? {
                    targetId: selected.targetId
                } : {}
            };
            proposed = prepareSocialAction(projected, request);
        }
    }
    if (proposed) return [
        {
            ...proposed,
            payload: {
                ...proposed.payload,
                taskId: task.id,
                at: task.at
            }
        }
    ];
    const queue = clone(s.queue.slice(1));
    let nextTaskId = s.scheduler.nextTaskId;
    const nextAt = task.at + c.initiative.intervalMinutes;
    if (records.length < c.maxRecords && Number.isSafeInteger(nextAt) && nextAt < Number.MAX_SAFE_INTEGER - 1440) queue.push({
        id: nextTaskId++,
        at: nextAt,
        priority: 4,
        personId: task.personId,
        kind: 'SOCIAL_INITIATIVE'
    });
    return [
        {
            type: 'SchedulerStep',
            actorId: null,
            affectedIds: [
                task.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                taskId: task.id,
                kind: task.kind,
                personId: task.personId,
                at: task.at,
                agent: clone(agent),
                queue: sorted(queue),
                nextTaskId,
                choice: 'NO_INITIATIVE_MATCH'
            }
        }
    ];
}
function nextOffer(s, task) {
    const cfg = s.socialCommitments?.config;
    valid(cfg?.ruleVersion === 4 && cfg.offer.enabled, 'Offers not enabled', 'INVALID_SCHEDULE');
    const projected = {
        ...s,
        simMinute: task.at
    };
    const records = Object.values(s.socialCommitments.records);
    const agent = s.scheduler.agents[task.personId];
    const open = records.filter((r)=>r.promisorId === task.personId && r.origin === 'OFFER' && [
            'PROPOSED',
            'ACCEPTED'
        ].includes(r.status));
    let proposed = null;
    if (open.length < cfg.offer.maxOpenPerOfferor && records.length < cfg.maxRecords && agent && !agent.transit && !runningAction(s, task.personId) && s.planning && s.actions) {
        const context = s.people[task.personId].contextId;
        const targets = Object.values(s.actions.resources).filter((r)=>r.contextId === context).sort((a, b)=>a.id.localeCompare(b.id));
        const people = Object.values(s.people).filter((p)=>p.id !== task.personId && p.contextId === context && !s.scheduler.agents[p.id]?.transit && !runningAction(s, p.id)).map((p)=>({
                id: p.id,
                score: evaluatePartnerExperience(projected, task.personId, p.id).score
            })).filter((p)=>p.score >= cfg.offer.minPartnerScore).sort((a, b)=>b.score - a.score || a.id.localeCompare(b.id));
        let best = null;
        let checked = 0;
        outer: for (const partner of people){
            const goals = s.planning.goals.filter((g)=>g.scope === 'TARGET' && (!g.personIds || g.personIds.includes(partner.id))).sort((a, b)=>a.id.localeCompare(b.id));
            for (const goal of goals)for (const target of targets){
                const before = target.values[goal.key];
                if (before === undefined || before === goal.desired) continue;
                if (checked++ >= 64) break outer;
                for (const allowed of availableRegisteredActions(projected, task.personId, {
                    targetId: target.id
                })){
                    if (!allowed.allowed || !allowed.requiresTarget || allowed.durationMinutes > cfg.offer.dueMinutes) continue;
                    if (records.some((r)=>r.requesterId === partner.id && r.promisorId === task.personId && r.actionId === allowed.actionId && r.targetId === target.id && [
                            'PROPOSED',
                            'ACCEPTED'
                        ].includes(r.status))) continue;
                    const effect = previewRegisteredEffects(projected, task.personId, allowed.actionId, target.id).find((e)=>e.scope === 'TARGET' && e.key === goal.key);
                    if (!effect) continue;
                    const gain = (Math.abs(goal.desired - effect.before) - Math.abs(goal.desired - effect.after)) * goal.weight;
                    if (gain <= 0) continue;
                    const candidate = {
                        beneficiaryId: partner.id,
                        actionId: allowed.actionId,
                        targetId: target.id,
                        gain,
                        score: partner.score
                    };
                    if (!best || candidate.gain > best.gain || candidate.gain === best.gain && (candidate.score > best.score || candidate.score === best.score && `${candidate.beneficiaryId}/${candidate.actionId}/${candidate.targetId}` < `${best.beneficiaryId}/${best.actionId}/${best.targetId}`)) best = candidate;
                }
            }
        }
        if (best && Number.isSafeInteger(task.at + cfg.offer.dueMinutes)) {
            proposed = prepareSocialAction(projected, {
                type: 'OFFER_COMMITMENT',
                actorId: task.personId,
                commitmentId: `autooffer_${task.id}`,
                beneficiaryId: best.beneficiaryId,
                actionId: best.actionId,
                targetId: best.targetId,
                dueAt: task.at + cfg.offer.dueMinutes
            });
        }
    }
    if (proposed) return [
        {
            ...proposed,
            payload: {
                ...proposed.payload,
                taskId: task.id,
                at: task.at
            }
        }
    ];
    const queue = clone(s.queue.slice(1));
    let nextTaskId = s.scheduler.nextTaskId;
    const nextAt = task.at + cfg.offer.intervalMinutes;
    if (records.length < cfg.maxRecords && Number.isSafeInteger(nextAt) && nextAt < Number.MAX_SAFE_INTEGER - 1440) queue.push({
        id: nextTaskId++,
        at: nextAt,
        priority: 4,
        personId: task.personId,
        kind: 'SOCIAL_OFFER'
    });
    return [
        {
            type: 'SchedulerStep',
            actorId: null,
            affectedIds: [
                task.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                taskId: task.id,
                kind: task.kind,
                personId: task.personId,
                at: task.at,
                agent: clone(agent),
                queue: sorted(queue),
                nextTaskId,
                choice: 'NO_VOLUNTARY_OFFER'
            }
        }
    ];
}
function nextContactSchedule(s, task) {
    const cfg = s.socialContacts?.config;
    valid(cfg?.enabled === true, 'Contact task without its enabled policy', 'INVALID_SCHEDULE');
    const projected = {
        ...s,
        simMinute: task.at
    };
    let change = null;
    if (task.kind === 'CONTACT_SEEK') change = (projected.socialContacts?.schemaVersion === 7 ? nextScheduledMeetingInvitation(projected, task.personId, `autocontact_${task.id}`, prepareContactAction) : null) ?? nextContactBoundaryChoice(projected, task.personId, `autocontact_${task.id}`) ?? (projected.socialContacts?.schemaVersion === 7 ? nextAutonomousMeeting(projected, task.personId, `automeeting_${task.id}`) : null) ?? nextContactInvitation(projected, task.personId, `autocontact_${task.id}`);
    if (task.kind === 'CONTACT_REPLY') {
        const r = projected.socialContacts.records[task.contactId];
        if (r?.status === 'INVITED' && r.recipientId === task.personId && s.people[r.initiatorId].contextId === s.people[r.recipientId].contextId && !s.scheduler.agents[r.initiatorId]?.transit && !s.scheduler.agents[r.recipientId]?.transit) {
            try {
                change = prepareContactAction(projected, {
                    type: 'DECIDE_CONTACT',
                    actorId: task.personId,
                    contactId: r.id
                });
            } catch (err) {
                if (!(err instanceof WorldError) || err.code !== 'CONTACT_BUSY') throw err;
            }
        }
    }
    if (task.kind === 'CONTACT_EXPIRE' || task.kind === 'CONTACT_FINISH') {
        change = nextContactClosing(projected, task.contactId, task.kind);
    }
    if (change) return [
        {
            ...change,
            payload: {
                ...change.payload,
                taskId: task.id,
                at: task.at
            }
        }
    ];
    const queue = clone(s.queue.slice(1));
    let nextTaskId = s.scheduler.nextTaskId;
    if (task.kind === 'CONTACT_SEEK') {
        const nextAt = task.at + cfg.intervalMinutes;
        if (keepContactSeek(s) && integer(nextAt, 0, Number.MAX_SAFE_INTEGER - 1440)) queue.push({
            id: nextTaskId++,
            at: nextAt,
            priority: 4,
            personId: task.personId,
            kind: 'CONTACT_SEEK'
        });
    }
    return [
        {
            type: 'SchedulerStep',
            actorId: null,
            affectedIds: [
                task.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                taskId: task.id,
                kind: task.kind,
                personId: task.personId,
                at: task.at,
                agent: clone(s.scheduler.agents[task.personId]),
                queue: sorted(queue),
                nextTaskId,
                choice: 'CONTACT_NO_CHANGE'
            }
        }
    ];
}
export function nextDomainSchedulerChanges(s) {
    if (s.queue[0]?.kind === 'LOCAL_STEP') return [
        nextLocalStep(s)
    ];
    if (s.queue[0]?.kind === 'LOCAL_EXIT') return [
        nextLocalExit(s)
    ];
    if (s.queue[0]?.kind === 'LOCAL_PLAN') return [
        nextLocalPlan(s)
    ];
    if (s.queue[0]?.kind === 'LOCAL_SENSE') return [
        nextLocalSense(s)
    ];
    if (s.queue[0]?.kind === 'SOCIAL_CLAIM_REVIEW') return [
        nextClaimReview(s)
    ];
    const task = s.queue[0];
    valid(s.scheduler.enabled && task, 'No active scheduler task', 'SCHEDULER_EMPTY');
    if (task.kind === 'ACTION_FINISH') return [
        prepareRegisteredFinish(s)
    ];
    if (task.kind === 'MEETING_EXPIRE') return [
        nextMeetingExpiry(s, task)
    ];
    if (task.kind === 'MEETING_CHECK') return [
        nextMeetingCheck(s, task)
    ];
    if (task.kind === 'MEETING_WAKE') {
        const meeting = s.socialContacts?.schemaVersion === 7 ? s.socialContacts.meetings[task.meetingId] : null;
        valid(meeting?.status === 'ACCEPTED' && meeting.startsAt === task.at && meeting.initiatorId === task.personId, 'Invalid meeting opening task', 'INVALID_SCHEDULE');
        const queue = clone(s.queue.slice(1));
        let nextTaskId = s.scheduler.nextTaskId;
        const present = [
            meeting.initiatorId,
            meeting.recipientId
        ].every((id)=>s.people[id].contextId === meeting.venueContextId && s.scheduler.agents[id]?.activity === 'WAIT' && !s.scheduler.agents[id]?.transit);
        if (present && !queue.some((t)=>t.kind === 'CONTACT_SEEK' && t.personId === meeting.initiatorId && t.at === task.at)) queue.push({
            id: nextTaskId++,
            at: task.at,
            priority: 4,
            personId: meeting.initiatorId,
            kind: 'CONTACT_SEEK'
        });
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: sorted(queue),
                    nextTaskId,
                    choice: present ? 'MEETING_WINDOW_OPEN' : 'MEETING_PARTNER_NOT_PRESENT'
                }
            }
        ];
    }
    if (task.kind.startsWith('CONTACT_')) return nextContactSchedule(s, task);
    if (task.kind === 'SOCIAL_INITIATIVE') return nextInitiative(s, task);
    if (task.kind === 'SOCIAL_OFFER') return nextOffer(s, task);
    if (task.kind === 'COMMITMENT_REPLY') {
        const openOffer = s.socialCommitments?.records[task.commitmentId];
        if (openOffer?.origin === 'OFFER' && (s.people[openOffer.requesterId].contextId !== s.people[openOffer.promisorId].contextId || s.scheduler.agents[openOffer.requesterId]?.transit || s.scheduler.agents[openOffer.promisorId]?.transit)) {
            return [
                {
                    type: 'SchedulerStep',
                    actorId: null,
                    affectedIds: [
                        task.personId
                    ],
                    visibility: 'INTERNAL',
                    payload: {
                        taskId: task.id,
                        kind: task.kind,
                        personId: task.personId,
                        at: task.at,
                        agent: clone(s.scheduler.agents[task.personId]),
                        queue: clone(s.queue.slice(1)),
                        nextTaskId: s.scheduler.nextTaskId,
                        choice: 'OFFER_RECIPIENT_UNAVAILABLE'
                    }
                }
            ];
        }
        if (s.socialCommitments?.records[task.commitmentId]?.status === 'PROPOSED') {
            const projected = {
                ...s,
                simMinute: task.at
            };
            const change = prepareSocialAction(projected, {
                type: 'DECIDE_COMMITMENT',
                actorId: task.personId,
                commitmentId: task.commitmentId
            });
            return [
                {
                    ...change,
                    payload: {
                        ...change.payload,
                        taskId: task.id,
                        at: task.at
                    }
                }
            ];
        }
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'COMMITMENT_ALREADY_ANSWERED'
                }
            }
        ];
    }
    if (task.kind === 'COMMITMENT_DUE') {
        const proof = nextDueChange(s, task);
        if (proof) return [
            proof
        ];
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'COMMITMENT_ALREADY_CLOSED'
                }
            }
        ];
    }
    if (task.kind === 'VISIT_PLAN') return [
        nextSocialVisitChange(s, task)
    ];
    if (task.kind === 'OBJECT_PLAN') return [
        nextWorldInteractionChange(s, task)
    ];
    if (task.kind === 'OBJECT_ACTION') {
        const object = s.worldInteractions?.config.objects.find((o)=>o.id === task.objectId);
        const projected = {
            ...s,
            simMinute: task.at,
            scheduler: {
                ...s.scheduler,
                agents: {
                    ...s.scheduler.agents,
                    [task.personId]: clone(s.scheduler.agents[task.personId])
                }
            }
        };
        if ((projected.worldInteractions?.config.ruleVersion ?? 0) >= 2 && projected.scheduler.agents[task.personId]) accrueDomainNeeds(projected, task.personId, projected.scheduler.agents[task.personId], task.at);
        if (object && object.contextId === projected.people[task.personId].contextId && object.kind !== 'WORK' && (!routineFor(projected, task.personId) || dailyPhase(routineFor(projected, task.personId), task.at) === 'FREE') && !contactBusy(projected, task.personId) && !runningAction(projected, task.personId) && projected.scheduler.agents[task.personId]?.activity === 'WAIT' && evaluateWorldInteractions(projected, task.personId, (projected.worldInteractions?.config.ruleVersion ?? 0) >= 2 ? 0 : 1).options.some((o)=>o.objectId === task.objectId && o.available)) {
            try {
                const change = prepareRegisteredAction(projected, {
                    type: 'EXECUTE_ACTION',
                    actorId: task.personId,
                    actionId: object.actionId,
                    executionId: `obj-${task.id}`,
                    ...object.targetId ? {
                        targetId: object.targetId
                    } : {}
                }, true);
                return [
                    {
                        ...change,
                        payload: {
                            ...change.payload,
                            taskId: task.id,
                            at: task.at
                        }
                    }
                ];
            } catch (err) {
                if (!(err instanceof WorldError)) throw err;
            }
        }
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'OBJECT_NO_LONGER_AVAILABLE'
                }
            }
        ];
    }
    if (task.kind === 'WORK_ACTION') {
        if (constructionOnDuty(s.construction?.project, task.personId) || workshopOnDuty(s, task.personId) || toolBusy(s, task.personId)) return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'CONSTRUCTION_WORKING'
                }
            }
        ];
        const fairnessEnabled = hasWorkFairness(s.socialVisits?.config);
        const trace = fairnessEnabled ? evaluateWorkChoice(s, task.personId, task.at) : null;
        const candidate = trace ? trace.selectedActionId ? {
            personId: task.personId,
            actionId: trace.selectedActionId,
            ...trace.selectedTargetId ? {
                targetId: trace.selectedTargetId
            } : {}
        } : null : selectScheduledWork(s, task.personId, task.at);
        const x = candidate && (!s.worldInteractions || objectOffersAction(s, task.personId, candidate.actionId, candidate.targetId ?? null)) ? candidate : null;
        let executionFailure = null;
        if (x) {
            const projected = {
                ...s,
                simMinute: task.at
            };
            try {
                const change = prepareRegisteredAction(projected, {
                    type: 'EXECUTE_ACTION',
                    actorId: task.personId,
                    actionId: x.actionId,
                    executionId: `work-${task.id}`,
                    ...x.targetId ? {
                        targetId: x.targetId
                    } : {}
                }, true);
                return [
                    {
                        ...change,
                        payload: {
                            ...change.payload,
                            taskId: task.id,
                            at: task.at
                        }
                    }
                ];
            } catch (err) {
                if (!(err instanceof WorldError)) throw err;
                executionFailure = err.code;
            }
        }
        let choice = executionFailure ?? 'WORK_NOT_AVAILABLE';
        if (!executionFailure && hasWorkFairness(s.socialVisits?.config)) {
            const verdict = trace;
            choice = verdict.options.some((o)=>o.whyNot === 'RESOURCE_BUSY') ? 'WORK_RESOURCE_BUSY' : verdict.options.some((o)=>o.whyNot === 'FAIR_TURN_WAIT') ? 'WORK_FAIR_TURN_WAIT' : verdict.reason === 'WORK_UNAVAILABLE' ? 'WORK_UNAVAILABLE' : verdict.reason;
        }
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice
                }
            }
        ];
    }
    if (task.kind === 'AUTO_ACTION') {
        if (constructionOnDuty(s.construction?.project, task.personId) || workshopOnDuty(s, task.personId) || toolBusy(s, task.personId)) return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'CONSTRUCTION_WORKING'
                }
            }
        ];
        const routine = routineFor(s, task.personId);
        if (routine && dailyPhase(routine, task.at) === 'REST') return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'PROTECTED_REST'
                }
            }
        ];
        if (contactBusy(s, task.personId)) return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent: clone(s.scheduler.agents[task.personId]),
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: 'CONTACT_BUSY'
                }
            }
        ];
        const choice = planDomainGoals(s, task.personId);
        let executionFailure = null;
        if (choice.chosenActionId) {
            try {
                const execution = prepareRegisteredAction(s, {
                    type: 'EXECUTE_ACTION',
                    actorId: task.personId,
                    actionId: choice.chosenActionId,
                    executionId: `auto-${task.id}`,
                    ...choice.chosenTargetId ? {
                        targetId: choice.chosenTargetId
                    } : {}
                }, true);
                if (choice.ruleVersion !== 1) {
                    const agent = clone(execution.payload.agent);
                    agent.intention = nextIntention(s, task.personId, choice.steps, task.at);
                    execution.payload.agent = agent;
                }
                return [
                    {
                        ...execution,
                        payload: {
                            ...execution.payload,
                            taskId: task.id,
                            at: task.at
                        }
                    }
                ];
            } catch (err) {
                if (!(err instanceof WorldError)) throw err;
                executionFailure = err.code;
            }
        }
        const agent = clone(s.scheduler.agents[task.personId]);
        if (isMultiStepPlanning(s.planning)) agent.intention = null;
        return [
            {
                type: 'SchedulerStep',
                actorId: null,
                affectedIds: [
                    task.personId
                ],
                visibility: 'INTERNAL',
                payload: {
                    taskId: task.id,
                    kind: task.kind,
                    personId: task.personId,
                    at: task.at,
                    agent,
                    queue: clone(s.queue.slice(1)),
                    nextTaskId: s.scheduler.nextTaskId,
                    choice: executionFailure ?? 'NO_VALID_GOAL'
                }
            }
        ];
    }
    const agent = clone(s.scheduler.agents[task.personId]), queue = clone(s.queue.slice(1));
    const proxy = {
        activity: agent.activity === 'ACTION' ? 'WAIT' : agent.activity,
        updatedAt: agent.updatedAt,
        needs: agent.needs
    };
    accrueDomainNeeds(s, task.personId, proxy, task.at);
    agent.updatedAt = proxy.updatedAt;
    let nextTaskId = s.scheduler.nextTaskId, choice = 'WAIT';
    if (task.kind === 'ARRIVE') {
        valid(agent.transit?.arriveAt === task.at, 'Arrival has no matching journey', 'INVALID_CONTEXT');
        agent.contextId = agent.transit.toContextId;
        agent.transit = null;
        agent.activity = 'WAIT';
        if (hasMeasuredRest(s.socialVisits?.config)) agent.updatedAt = task.at;
        choice = 'CONTEXT_ARRIVED';
        if (s.socialVisits?.config.ruleVersion === 10) {
            for(let i = queue.length - 1; i >= 0; i--)if (queue[i].kind === 'VISIT_PLAN' && queue[i].personId === agent.personId) queue.splice(i, 1);
        }
        if (s.socialContacts?.schemaVersion === 7 && s.socialContacts.config.meetingPolicy.schemaVersion >= 2) {
            const matching = Object.values(s.socialContacts.meetings).some((m)=>m.status === 'ACCEPTED' && m.venueContextId === agent.contextId && task.at >= m.startsAt && task.at + 1 + s.socialContacts.config.durationMinutes <= m.endsAt && [
                    m.initiatorId,
                    m.recipientId
                ].includes(agent.personId) && (m.initiatorId === agent.personId ? agent.contextId : s.people[m.initiatorId].contextId) === m.venueContextId && (m.recipientId === agent.personId ? agent.contextId : s.people[m.recipientId].contextId) === m.venueContextId);
            if (matching) {
                const meeting = Object.values(s.socialContacts.meetings).find((m)=>m.status === 'ACCEPTED' && m.venueContextId === agent.contextId && task.at >= m.startsAt && task.at + 1 + s.socialContacts.config.durationMinutes <= m.endsAt && [
                        m.initiatorId,
                        m.recipientId
                    ].includes(agent.personId) && (m.initiatorId === agent.personId ? agent.contextId : s.people[m.initiatorId].contextId) === m.venueContextId && (m.recipientId === agent.personId ? agent.contextId : s.people[m.recipientId].contextId) === m.venueContextId);
                if (!queue.some((t)=>t.kind === 'CONTACT_SEEK' && t.personId === meeting.initiatorId && t.at === task.at)) queue.push({
                    id: nextTaskId++,
                    at: task.at,
                    priority: 4,
                    personId: meeting.initiatorId,
                    kind: 'CONTACT_SEEK'
                });
            }
        }
        if (hasTemporalConsistencyV8(s.socialVisits?.config) && !queue.some((t)=>t.kind === 'VISIT_PLAN' && t.personId === agent.personId && t.at === task.at)) {
            queue.push({
                id: nextTaskId++,
                at: task.at,
                priority: 4,
                personId: agent.personId,
                kind: 'VISIT_PLAN'
            });
        }
    } else {
        valid(task.kind === 'DECIDE', 'Unsupported context task', 'INVALID_SCHEDULE');
        agent.decisions++;
        choice = agent.transit ? 'TRAVELLING' : runningAction(s, agent.personId) ? 'ACTION_RUNNING' : contactBusy(s, agent.personId) ? 'CONTACT_RUNNING' : 'WAIT';
        valid(integer(task.at + 180), 'Unsafe next decision time', 'INVALID_TIME');
        let nextDecisionAt = task.at + 180;
        if (hasReviewHardening(s.planning)) {
            for (const c of s.planning.commitments){
                if (c.personId !== agent.personId) continue;
                for (const wakeAt of [
                    c.dueAt - c.urgencyWindowMinutes,
                    c.dueAt
                ]){
                    if (wakeAt > task.at && wakeAt < nextDecisionAt) nextDecisionAt = wakeAt;
                }
            }
            if (s.planning.ruleVersion === 5 && s.socialCommitments) {
                for (const r of Object.values(s.socialCommitments.records)){
                    if (r.status !== 'ACCEPTED' || r.promisorId !== agent.personId) continue;
                    for (const wakeAt of [
                        r.dueAt - s.planning.socialCommitmentUrgencyWindowMinutes,
                        r.dueAt
                    ]){
                        if (wakeAt > task.at && wakeAt < nextDecisionAt) nextDecisionAt = wakeAt;
                    }
                }
            }
        }
        queue.push({
            id: nextTaskId++,
            at: nextDecisionAt,
            priority: 5,
            personId: agent.personId,
            kind: 'DECIDE'
        });
        if (s.planning?.autoExecute && choice === 'WAIT') {
            if (hasReviewHardening(s.planning) && queue.some((t)=>t.kind === 'AUTO_ACTION' && t.personId === agent.personId && t.at === task.at)) {
                choice = 'GOAL_ACTION_PENDING';
            } else {
                const projected = {
                    ...s,
                    simMinute: task.at,
                    scheduler: {
                        ...s.scheduler,
                        agents: {
                            ...s.scheduler.agents,
                            [agent.personId]: clone(agent)
                        }
                    }
                };
                const plan = planDomainGoals(projected, agent.personId);
                if (plan.chosenActionId) {
                    if (plan.ruleVersion !== 1) agent.intention = nextIntention(s, agent.personId, plan.steps, task.at);
                    queue.push({
                        id: nextTaskId++,
                        at: task.at,
                        priority: 6,
                        personId: agent.personId,
                        kind: 'AUTO_ACTION'
                    });
                    choice = 'GOAL_ACTION_PENDING';
                } else if (s.planning.ruleVersion === 2 || hasReviewHardening(s.planning)) agent.intention = null;
            }
        }
    }
    return [
        {
            type: 'SchedulerStep',
            actorId: null,
            affectedIds: [
                agent.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                taskId: task.id,
                kind: task.kind,
                personId: agent.personId,
                at: task.at,
                agent,
                queue: sorted(queue),
                nextTaskId,
                choice
            }
        }
    ];
}
const sameChange = (e, c)=>e.type === c.type && e.actorId === c.actorId && e.visibility === c.visibility && canonical(e.affectedIds) === canonical(c.affectedIds) && canonical(e.payload) === canonical(c.payload);
function copyReplayState(before, e) {
    if (Object.values(before.localMarket?.stalls ?? {}).some((stall)=>stall.employment?.endedAt === null)) return clone(before);
    if (before.localSpace) {
        const p = e.payload;
        const safe = !Object.values(before.scheduler.agents).some((a)=>a.transit !== null) && !before.memory?.pending.length && !before.socialCommitments?.pending.length;
        if (safe && (e.type === 'WorldTimeAdvanced' || e.type === 'HostTimeAdvanced')) {
            return {
                ...before
            };
        }
        const localEvent = e.type === 'LocalPositionAdvancedV2' || e.type === 'LocalGoalChosenV2' || e.type === 'LocalPerceptionEvaluatedV2';
        if (safe && localEvent && !p.enteredContextId && p.personId && Object.hasOwn(before.localSpace.positions, p.personId) && Object.hasOwn(before.scheduler.agents, p.personId)) {
            const positions = {
                ...before.localSpace.positions,
                [p.personId]: clone(before.localSpace.positions[p.personId])
            };
            const localSpace = {
                ...before.localSpace,
                positions
            };
            if (e.type === 'LocalPositionAdvancedV2' && before.localSpace.navigationFailures) {
                localSpace.navigationFailures = {
                    ...before.localSpace.navigationFailures,
                    [p.personId]: clone(before.localSpace.navigationFailures[p.personId])
                };
            }
            if (e.type === 'LocalPerceptionEvaluatedV2' || e.type === 'LocalPositionAdvancedV2' && before.localSpace.perceptions?.[p.personId]?.search?.status === 'EN_ROUTE') {
                if (before.localSpace.perceptions) {
                    localSpace.perceptions = {
                        ...before.localSpace.perceptions,
                        [p.personId]: clone(before.localSpace.perceptions[p.personId])
                    };
                }
            }
            if (e.type === 'LocalPerceptionEvaluatedV2' && before.localSpace.moods) localSpace.moods = {
                ...before.localSpace.moods
            };
            const agents = {
                ...before.scheduler.agents,
                [p.personId]: clone(before.scheduler.agents[p.personId])
            };
            return {
                ...before,
                localSpace,
                queue: [
                    ...before.queue
                ],
                ...e.type === 'LocalPositionAdvancedV2' && before.localSpace.config.autonomy?.schemaVersion === 3 && before.memory ? {
                    memory: {
                        ...before.memory,
                        pending: [
                            ...before.memory.pending
                        ]
                    }
                } : {},
                scheduler: {
                    ...before.scheduler,
                    agents
                }
            };
        }
        return clone(before);
    }
    if (e.type === 'WorldTimeAdvanced' || e.type === 'HostTimeAdvanced') {
        return {
            ...before
        };
    }
    if (e.type === 'SchedulerInitialized') {
        return {
            ...before,
            rng: {
                ...before.rng
            }
        };
    }
    if (e.type === 'SchedulerStep') {
        const personId = e.payload.personId;
        const people = {
            ...before.people
        };
        if (personId && Object.hasOwn(people, personId)) {
            people[personId] = {
                ...people[personId]
            };
        }
        const socialVisits = before.socialVisits?.config.ruleVersion === 10 ? {
            ...before.socialVisits,
            lastArrivals: {
                ...before.socialVisits.lastArrivals
            }
        } : before.socialVisits;
        return {
            ...before,
            people,
            scheduler: {
                ...before.scheduler,
                agents: {
                    ...before.scheduler.agents
                }
            },
            ...socialVisits ? {
                socialVisits
            } : {},
            ...before.memory ? {
                memory: {
                    ...before.memory,
                    pending: [
                        ...before.memory.pending
                    ]
                }
            } : {}
        };
    }
    if (e.type === 'NpcObservedV2' && before.memory?.pending.length) {
        const pending = [
            ...before.memory.pending
        ];
        pending[0] = {
            ...pending[0]
        };
        return {
            ...before,
            memory: {
                ...before.memory,
                pending
            }
        };
    }
    if (e.type === 'PrivateMemoryAddedV2' && before.memory) {
        const ownerId = e.payload.memory?.ownerId;
        const byNpc = {
            ...before.memory.byNpc
        };
        if (ownerId && Object.hasOwn(byNpc, ownerId)) byNpc[ownerId] = clone(byNpc[ownerId]);
        const development = before.memory.development ? {
            ...before.memory.development
        } : undefined;
        if (development && ownerId && Object.hasOwn(development, ownerId)) development[ownerId] = clone(development[ownerId]);
        return {
            ...before,
            memory: {
                ...before.memory,
                byNpc,
                pending: [
                    ...before.memory.pending
                ],
                ...development ? {
                    development
                } : {}
            }
        };
    }
    if ([
        'ActionStartedV2',
        'ActionCompletedV2'
    ].includes(e.type) && before.actions) {
        const acts = before.actions;
        const actorValues = {
            ...acts.actorValues
        };
        const resources = {
            ...acts.resources
        };
        for (const eff of e.payload.effects ?? []){
            if (eff.scope === 'ACTOR') {
                const aid = e.payload.execution?.actorId;
                if (aid && Object.hasOwn(actorValues, aid)) actorValues[aid] = {
                    ...actorValues[aid]
                };
            } else if (eff.scope === 'TARGET') {
                const tid = e.payload.execution?.targetId;
                if (tid && Object.hasOwn(resources, tid)) resources[tid] = {
                    ...resources[tid],
                    values: {
                        ...resources[tid].values
                    }
                };
            }
        }
        const actions = acts.schemaVersion === 1 ? {
            ...acts,
            actorValues,
            resources,
            executions: {
                ...acts.executions
            }
        } : acts.schemaVersion === 2 ? {
            ...acts,
            actorValues,
            resources,
            active: {
                ...acts.active
            },
            recent: [
                ...acts.recent
            ],
            usedIds: {
                ...acts.usedIds
            }
        } : {
            ...acts,
            actorValues,
            resources,
            active: {
                ...acts.active
            },
            recent: [
                ...acts.recent
            ]
        };
        const agents = {
            ...before.scheduler.agents
        };
        const aid = e.payload.execution?.actorId;
        if (aid && Object.hasOwn(agents, aid)) agents[aid] = clone(agents[aid]);
        const socialVisits = before.socialVisits ? {
            ...before.socialVisits,
            ...before.socialVisits.workFairness ? {
                workFairness: {
                    ...before.socialVisits.workFairness,
                    starts: {
                        ...before.socialVisits.workFairness.starts
                    },
                    lastStartedAt: {
                        ...before.socialVisits.workFairness.lastStartedAt
                    }
                }
            } : {}
        } : undefined;
        const worldInteractions = before.worldInteractions ? {
            ...before.worldInteractions,
            ...before.worldInteractions.recentCompletions ? {
                recentCompletions: clone(before.worldInteractions.recentCompletions)
            } : {}
        } : undefined;
        const socialCommitments = before.socialCommitments ? {
            ...before.socialCommitments,
            records: clone(before.socialCommitments.records),
            pending: [
                ...before.socialCommitments.pending
            ]
        } : undefined;
        return {
            ...before,
            actions,
            queue: [
                ...before.queue
            ],
            scheduler: {
                ...before.scheduler,
                agents
            },
            ...socialVisits ? {
                socialVisits
            } : {},
            ...worldInteractions ? {
                worldInteractions
            } : {},
            ...socialCommitments ? {
                socialCommitments
            } : {},
            ...before.memory ? {
                memory: {
                    ...before.memory,
                    pending: [
                        ...before.memory.pending
                    ]
                }
            } : {}
        };
    }
    if (e.type === 'SocialVisitConsideredV2' && before.socialVisits) {
        const personId = e.payload.personId;
        const agents = {
            ...before.scheduler.agents
        };
        if (personId && Object.hasOwn(agents, personId)) agents[personId] = clone(agents[personId]);
        const lastDepartures = {
            ...before.socialVisits.lastDepartures
        };
        if (personId && Object.hasOwn(lastDepartures, personId)) lastDepartures[personId] = {
            ...lastDepartures[personId]
        };
        return {
            ...before,
            queue: [
                ...before.queue
            ],
            scheduler: {
                ...before.scheduler,
                agents
            },
            socialVisits: {
                ...before.socialVisits,
                lastDecisions: {
                    ...before.socialVisits.lastDecisions
                },
                lastDepartures
            }
        };
    }
    if (e.type === 'WorldInteractionConsideredV2' && before.worldInteractions) {
        const personId = e.payload.personId;
        const lastAttempts = {
            ...before.worldInteractions.lastAttempts
        };
        if (personId && Object.hasOwn(lastAttempts, personId)) lastAttempts[personId] = {
            ...lastAttempts[personId]
        };
        return {
            ...before,
            queue: [
                ...before.queue
            ],
            scheduler: {
                ...before.scheduler
            },
            worldInteractions: {
                ...before.worldInteractions,
                lastChoices: {
                    ...before.worldInteractions.lastChoices
                },
                lastAttempts
            }
        };
    }
    return clone(before);
}
export const TRUSTED_REPLAY_VALIDATION = Symbol('trusted-replay-validation');
const seedChangingEvents = new Set([
    'OfficeNpcHiredV1',
    'ResidentAdmittedV1',
    'ResidentDepartedV1',
    'WorldGeometryObjectMovedV1',
    'ConstructionCompletedV1',
    'ConstructionCompletedV2',
    'MapBoundsExpandedV1',
    'MapBoundsExpandedV2'
]);
export function applyDomainEvent(before, e, trustedValidation, genesis) {
    valid(e.schemaVersion === 2 && e.rulesetVersion === 2, 'Unsupported domain event', 'UNSUPPORTED_EVENT');
    valid(integer(e.seq, 1) && e.eventId === `${e.worldId}:${e.seq}` && integer(e.simMinute) && Array.isArray(e.affectedIds) && e.authorizationRef === null && typeof e.causationId === 'string' && e.causationId.length > 0 && typeof e.recordedAt === 'string' && Number.isFinite(Date.parse(e.recordedAt)) && record(e.payload), 'Invalid event envelope', 'REPLAY_ERROR');
    if (!before) {
        valid(e.type === 'WorldInitialized' && e.seq === 1 && e.actorId === null && e.visibility === 'INTERNAL' && keys(e.payload, [
            'seed'
        ]), 'Missing domain initialization', 'REPLAY_ERROR');
        const seed = e.payload.seed;
        validateDomainSeed(seed);
        valid(seed.worldId === e.worldId && seed.simMinute === e.simMinute && canonical(e.affectedIds) === canonical(seed.people.map((p)=>p.id)), 'Initial event mismatch', 'REPLAY_ERROR');
        const s = initialDomainState(seed);
        s.version = 1;
        return s;
    }
    valid(isDomainState(before) && before.rulesetVersion === 2 && e.seq === before.version + 1 && e.worldId === before.worldId && e.simMinute === before.simMinute, 'Domain event order/version mismatch', 'REPLAY_ERROR');
    const trusted = trustedValidation === TRUSTED_REPLAY_VALIDATION;
    const unchangedSeed = trusted && !seedChangingEvents.has(e.type);
    const s = trusted ? copyReplayState(before, e) : clone(before), p = e.payload;
    const pendingMemory = nextMemoryChange(before);
    if (pendingMemory) {
        valid(sameChange(e, pendingMemory), 'Memory consequences must follow their verified source', 'INVALID_MEMORY');
        applyMemoryDerived(s, e);
        s.version = e.seq;
        validateDomainState(s, unchangedSeed);
        return s;
    }
    const socialConsequence = nextSocialConsequence(before);
    if (socialConsequence) {
        valid(sameChange(e, socialConsequence), 'Commitment fulfillment must follow its verified action', 'INVALID_COMMITMENT');
        applySocialChange(s, e);
        applyContactCommitmentEvidence(s, e);
        s.version = e.seq;
        queueExperience(s, before, e);
        validateDomainState(s, unchangedSeed);
        return s;
    }
    assertFounderEvent(before, e.type, e.actorId, p);
    let expected;
    switch(e.type){
        case 'FounderApprovalPolicyUpgradedV2':
            valid(e.causationId === 'founder-approval-upgrade-v2', 'Invalid founder policy upgrade key', 'CORRUPT_COMMANDS');
            expected = prepareFounderApprovalUpgrade(before);
            break;
        case 'FounderAuthorityEnabledV1':
            valid(e.causationId === 'founder-authority-enable-v1', 'Invalid founder migration key', 'CORRUPT_COMMANDS');
            expected = prepareFounderAuthorityMigration(before, genesis);
            break;
        case 'FounderConstructionApprovedV1':
            expected = prepareFounderApproval(before, {
                type: 'FOUNDER_CONSTRUCTION_APPROVE',
                actorId: String(e.actorId),
                commitment: p.approval.commitment,
                maxCostCents: p.approval.maxCostCents,
                expiresAt: p.approval.expiresAt
            });
            break;
        case 'FounderConstructionApprovalRevokedV1':
            expected = prepareFounderApproval(before, {
                type: 'FOUNDER_CONSTRUCTION_REVOKE',
                actorId: String(e.actorId),
                commitment: p.commitment
            });
            break;
        case 'FounderMapApprovedV1':
            expected = prepareFounderApproval(before, {
                type: 'FOUNDER_MAP_APPROVE',
                actorId: String(e.actorId),
                width: p.approval.width,
                height: p.approval.height,
                contextId: p.approval.contextId,
                expiresAt: p.approval.expiresAt
            });
            break;
        case 'FounderMandateChangedV1':
            expected = prepareFounderMandate(before, {
                type: 'FOUNDER_MANDATE_SET',
                actorId: String(e.actorId),
                scope: p.scope,
                expiresAt: p.expiresAt
            });
            break;
        case 'InstitutionProposedV1':
            expected = prepareInstitutionAction(before, {
                type: 'INSTITUTION_PROPOSE',
                actorId: String(e.actorId),
                institutionId: p.item.id,
                tier: p.item.tier,
                title: p.item.title,
                participantIds: p.item.participantIds,
                affectedOwnerIds: p.item.affectedOwnerIds,
                resourceId: p.item.resourceId,
                slots: p.item.slots,
                expiresAt: p.item.expiresAt
            });
            break;
        case 'InstitutionConsentedV1':
            expected = prepareInstitutionAction(before, {
                type: 'INSTITUTION_CONSENT',
                actorId: String(e.actorId),
                institutionId: p.institutionId
            });
            break;
        case 'InstitutionPublicEnactedV1':
            expected = prepareInstitutionAction(before, {
                type: 'INSTITUTION_ENACT_PUBLIC',
                actorId: String(e.actorId),
                institutionId: p.institutionId
            });
            break;
        case 'InstitutionWithdrawnV1':
            expected = prepareInstitutionAction(before, {
                type: 'INSTITUTION_WITHDRAW',
                actorId: String(e.actorId),
                institutionId: p.institutionId
            });
            break;
        case 'ResidentDepartedV1':
            expected = prepareEmigrationAction(before, {
                type: 'RESIDENT_DEPART',
                actorId: String(e.actorId),
                reason: p.record.reason
            });
            break;
        case 'MeetingProposedV2':
            expected = p.taskId !== undefined ? nextDomainSchedulerChanges(before)[0] : prepareMeetingAction(before, {
                type: 'PROPOSE_MEETING',
                actorId: String(e.actorId),
                meetingId: p.id,
                recipientId: p.recipientId,
                venueContextId: p.venueContextId,
                startsAt: p.startsAt
            });
            break;
        case 'MeetingRespondedV2':
            expected = prepareMeetingAction(before, {
                type: 'RESPOND_MEETING',
                actorId: String(e.actorId),
                meetingId: p.id,
                response: p.response
            });
            break;
        case 'MeetingCancelledV2':
            expected = prepareMeetingAction(before, {
                type: 'CANCEL_MEETING',
                actorId: String(e.actorId),
                meetingId: p.id
            });
            break;
        case 'MeetingExpiredV2':
        case 'MeetingResolvedV2':
            expected = nextDomainSchedulerChanges(before)[0];
            break;
        case 'ContactHistoryArchivedV1':
            expected = prepareContactAction(before, {
                type: 'ARCHIVE_CONTACTS',
                actorId: 'world'
            });
            break;
        case 'ContactInvitedV2':
            expected = p.taskId !== undefined ? nextDomainSchedulerChanges(before)[0] : p.purpose === 'RECONNECT' ? prepareContactAction(before, {
                type: 'RECONNECT_CONTACT',
                actorId: String(e.actorId),
                contactId: p.id,
                recipientId: p.recipientId
            }) : prepareContactAction(before, {
                type: 'INVITE_CONTACT',
                actorId: String(e.actorId),
                contactId: p.id,
                recipientId: p.recipientId
            });
            break;
        case 'ContactBoundaryChangedV2':
            expected = p.taskId !== undefined ? nextDomainSchedulerChanges(before)[0] : prepareContactAction(before, {
                type: 'ASSESS_CONTACT_BOUNDARY',
                actorId: String(e.actorId),
                partnerId: p.partnerId
            });
            break;
        case 'ContactRespondedV2':
            expected = p.taskId !== undefined ? nextDomainSchedulerChanges(before)[0] : prepareContactAction(before, {
                type: 'RESPOND_CONTACT',
                actorId: String(e.actorId),
                contactId: p.id,
                response: p.response
            });
            break;
        case 'ContactCompletedV2':
        case 'ContactInterruptedV2':
        case 'ContactExpiredV2':
            expected = nextDomainSchedulerChanges(before)[0];
            break;
        case 'CommitmentOfferedV2':
            expected = p.taskId !== undefined && before.queue[0]?.kind === 'SOCIAL_OFFER' ? nextDomainSchedulerChanges(before)[0] : prepareSocialAction(before, {
                type: 'OFFER_COMMITMENT',
                actorId: String(e.actorId),
                commitmentId: p.id,
                beneficiaryId: p.requesterId,
                actionId: p.actionId,
                ...p.targetId === null ? {} : {
                    targetId: p.targetId
                },
                dueAt: p.dueAt
            });
            break;
        case 'CommitmentProposedV2':
            expected = p.taskId !== undefined && before.queue[0]?.kind === 'SOCIAL_INITIATIVE' ? nextDomainSchedulerChanges(before)[0] : prepareSocialAction(before, {
                type: 'PROPOSE_COMMITMENT',
                actorId: String(e.actorId),
                commitmentId: p.id,
                promisorId: p.promisorId,
                actionId: p.actionId,
                ...p.targetId === null ? {} : {
                    targetId: p.targetId
                },
                dueAt: p.dueAt
            });
            break;
        case 'CommitmentRespondedV2':
            expected = p.taskId !== undefined && before.queue[0]?.kind === 'COMMITMENT_REPLY' ? nextDomainSchedulerChanges(before)[0] : p.decisionRuleVersion === 1 ? prepareSocialAction(before, {
                type: 'DECIDE_COMMITMENT',
                actorId: String(e.actorId),
                commitmentId: p.id
            }) : prepareSocialAction(before, {
                type: 'RESPOND_COMMITMENT',
                actorId: String(e.actorId),
                commitmentId: p.id,
                response: p.response
            });
            break;
        case 'CommitmentCancelledV2':
            expected = prepareSocialAction(before, {
                type: 'CANCEL_COMMITMENT',
                actorId: String(e.actorId),
                commitmentId: p.id
            });
            break;
        case 'CommitmentMissedV2':
        case 'CommitmentExpiredV2':
            valid(before.queue[0]?.kind === 'COMMITMENT_DUE', 'Missing deadline task', 'INVALID_COMMITMENT');
            expected = nextDomainSchedulerChanges(before)[0];
            break;
        case 'MemoryReportedV2':
            expected = prepareMemoryAction(before, {
                type: 'SHARE_MEMORY',
                actorId: String(e.actorId),
                memoryId: p.memoryId,
                recipientId: p.recipientId
            });
            break;
        case 'MemoryInterpretedV2':
            expected = prepareMemoryAction(before, {
                type: 'INTERPRET_MEMORY',
                actorId: String(e.actorId),
                memoryId: p.memoryId,
                propositionIndex: p.propositionIndex,
                value: p.value
            });
            break;
        case 'MemoryConsolidatedV2':
            expected = prepareMemoryAction(before, {
                type: 'CONSOLIDATE_MEMORY',
                actorId: String(e.actorId)
            });
            break;
        case 'ActionStartedV2':
        case 'ActionCompletedV2':
            expected = p.taskId !== undefined && [
                'AUTO_ACTION',
                'WORK_ACTION',
                'OBJECT_ACTION'
            ].includes(before.queue[0]?.kind ?? '') ? nextDomainSchedulerChanges(before)[0] : e.actorId === null ? prepareRegisteredFinish(before) : prepareRegisteredAction(before, {
                type: 'EXECUTE_ACTION',
                actorId: e.actorId,
                actionId: p.execution?.actionId,
                executionId: p.execution?.id,
                ...p.execution?.targetId === null ? {} : {
                    targetId: p.execution?.targetId
                }
            });
            break;
        case 'ActionLedgerUpgradedV2':
            expected = upgradeActionRuntime(before);
            break;
        case 'ActionLedgerUpgradedV3':
            expected = upgradeActionRuntimeV3(before);
            break;
        case 'CommunityHistoryArchivedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_ARCHIVE',
                actorId: 'world'
            });
            break;
        case 'CommunityCompletedArchivedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_ARCHIVE_COMPLETED',
                actorId: 'world'
            });
            break;
        case 'FurnishingOrderedV1':
        case 'FurnishingDeliveredV1':
        case 'FurnishingCollectedV1':
        case 'FurnishingUseReservedV1':
        case 'FurnishingUseStartedV1':
        case 'FurnishingUseMinuteV1':
        case 'FurnishingUseCompletedV1':
        case 'FurnishingUseInterruptedV1':
        case 'FurnishingUseCancelledV1':
        case 'FurnishingPlacedV1':
        case 'FurnishingMovedV1':
        case 'FurnishingArchitectAppointedV1':
            expected = prepareFurnishingAction(before, p.action);
            break;
        case 'CommunityProposalCreatedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_PROPOSE',
                actorId: String(e.actorId),
                proposalId: p.proposal.id,
                areaId: p.proposal.areaId,
                summary: p.proposal.summary,
                ...p.proposal.housingProspectId === undefined ? {} : {
                    housingProspectId: p.proposal.housingProspectId
                }
            });
            break;
        case 'CommunityPositionRecordedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_POSITION',
                actorId: String(e.actorId),
                proposalId: p.proposalId
            });
            break;
        case 'CommunityVoteRecordedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_VOTE',
                actorId: String(e.actorId),
                proposalId: p.proposalId,
                vote: p.vote
            });
            break;
        case 'CommunitySupplierSearchRequestedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_SEARCH_SUPPLIER',
                actorId: String(e.actorId),
                proposalId: p.search.proposalId
            });
            break;
        case 'CommunitySupplierRespondedV1':
            expected = prepareCommunityAction(before, {
                type: 'COMMUNITY_SUPPLIER_RESPOND',
                actorId: 'world',
                proposalId: p.response.proposalId
            });
            break;
        case 'CivicGreenAssignedV1':
        case 'CivicGreenChangedV1':
            expected = prepareCivicGreenAction(before, p.action);
            break;
        case 'CityDistrictSurveyedV1':
            expected = prepareCitySurvey(before, {
                type: 'CITY_SURVEY',
                actorId: 'world',
                districtId: p.district.districtId,
                designHash: p.district.designHash,
                bounds: p.district.bounds,
                parcels: p.district.parcels
            });
            break;
        case 'MapBoundsExpandedV1':
        case 'MapBoundsExpandedV2':
            expected = prepareMapExpansion(before, {
                type: 'MAP_EXPAND',
                actorId: 'world',
                width: p.width,
                height: p.height,
                contextId: p.contextId,
                passages: p.passages
            }, e.type === 'MapBoundsExpandedV1');
            break;
        case 'ConstructionProjectRegisteredV1':
        case 'ConstructionProjectRegisteredV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_REGISTER',
                actorId: 'world',
                proposalId: p.project.proposalId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionMaterialsOrderedV1':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_ORDER',
                actorId: 'world',
                projectId: p.projectId
            });
            break;
        case 'ConstructionMaterialsDeliveredV1':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_DELIVER',
                actorId: 'world',
                projectId: p.projectId
            });
            break;
        case 'ConstructionWorkerVolunteeredV1':
        case 'ConstructionWorkerVolunteeredV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_VOLUNTEER',
                actorId: p.workerId,
                projectId: p.projectId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionWorkStartedV1':
        case 'ConstructionWorkStartedV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_START',
                actorId: 'world',
                projectId: p.projectId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionWorkMinuteConfirmedV1':
        case 'ConstructionWorkMinuteConfirmedV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_WORK_MINUTE',
                actorId: 'world',
                projectId: p.projectId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionWorkPausedV1':
        case 'ConstructionWorkPausedV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_PAUSE',
                actorId: 'world',
                projectId: p.projectId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionCompletedV1':
        case 'ConstructionCompletedV2':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_COMPLETE',
                actorId: 'world',
                projectId: p.projectId
            }, e.type.endsWith('V1'));
            break;
        case 'ConstructionCancelledV1':
            expected = prepareConstructionAction(before, {
                type: 'CONSTRUCTION_CANCEL',
                actorId: 'world',
                projectId: p.projectId
            });
            break;
        case 'MarketPricingEnabledV1':
        case 'MarketEmploymentAcceptedV1':
        case 'MarketEmploymentEndedV1':
        case 'MarketShiftChangedV1':
        case 'MarketSaleCompletedV1':
            expected = prepareMarketAction(before, p.action);
            break;
        case 'ResidencyProspectOpenedV1':
            expected = prepareResidencyProspect(before, {
                type: 'RESIDENCE_EXPLORE',
                actorId: String(e.actorId),
                visitId: p.prospect.visitId
            });
            break;
        case 'ResidencyProspectRespondedV1':
            expected = prepareResidencyProspect(before, {
                type: 'RESIDENCE_GUEST_CONSIDER',
                actorId: 'world'
            });
            break;
        case 'ResidencyProspectVotedV1':
            expected = prepareResidencyProspect(before, {
                type: 'RESIDENCE_VOTE',
                actorId: String(e.actorId),
                prospectId: p.prospectId,
                vote: p.vote
            });
            break;
        case 'ResidentialRoomOfferedV1':
            expected = prepareResidentialHousing(before, {
                type: 'RESIDENCE_ROOM_OFFER',
                actorId: String(e.actorId),
                prospectId: p.offer.prospectId,
                buildingId: p.offer.unit.buildingId,
                roomId: p.offer.unit.roomId
            });
            break;
        case 'ResidentialRoomReleasedV1':
            expected = prepareResidentialHousing(before, {
                type: 'RESIDENCE_ROOM_RELEASE',
                actorId: String(e.actorId),
                offerId: p.offerId
            });
            break;
        case 'ResidentAdmittedV1':
        case 'ResidentialRoomDeclinedV1':
            expected = prepareRoomDecision(before, {
                type: 'RESIDENCE_ROOM_REVIEW',
                actorId: 'world',
                offerId: p.offerId
            });
            break;
        case 'ExternalVisitorPeerMetV1':
            expected = prepareExternalVisit(before, {
                type: 'EXTERNAL_VISIT_MEET',
                actorId: String(e.actorId),
                visitId: p.visitId
            });
            break;
        case 'ExternalVisitorInvitedV1':
            expected = prepareExternalVisit(before, {
                type: 'EXTERNAL_VISIT_INVITE',
                actorId: String(e.actorId),
                contactId: p.visit.contactId
            }, true);
            break;
        case 'ExternalVisitorInvitedV2':
            expected = prepareExternalVisit(before, {
                type: 'EXTERNAL_VISIT_INVITE',
                actorId: String(e.actorId),
                contactId: p.visit.contactId
            });
            break;
        case 'ExternalVisitorRespondedV1':
        case 'ExternalVisitorAdvancedV2':
            expected = prepareExternalVisit(before, {
                type: 'EXTERNAL_VISIT_PROGRESS',
                actorId: 'world'
            });
            break;
        case 'ExternalVisitorAdvancedV1':
            expected = prepareExternalVisit(before, {
                type: 'EXTERNAL_VISIT_PROGRESS',
                actorId: 'world'
            });
            break;
        case 'HouseCareOpenedV1':
            expected = prepareCareAction(before, {
                type: 'CARE_OPEN',
                actorId: 'world'
            });
            break;
        case 'HouseCareReservedV1':
            expected = prepareCareAction(before, {
                type: 'CARE_RESERVE',
                actorId: p.personId,
                kind: p.kind,
                ...p.roomId !== undefined ? {
                    roomId: p.roomId
                } : {}
            });
            break;
        case 'HouseCareReservationExpiredV1':
            expected = prepareCareAction(before, {
                type: 'CARE_REVIEW',
                actorId: 'world'
            });
            break;
        case 'HouseCareStartedV1':
            expected = prepareCareAction(before, {
                type: 'CARE_START',
                actorId: p.personId,
                kind: p.kind
            });
            break;
        case 'HouseCareMinuteConfirmedV1':
        case 'HouseCareInterruptedV1':
            expected = prepareCareAction(before, {
                type: 'CARE_OBSERVE',
                actorId: 'world',
                personId: p.personId
            });
            break;
        case 'HouseCareCompletedV1':
            expected = prepareCareAction(before, {
                type: 'CARE_FINISH',
                actorId: p.personId
            });
            break;
        case 'HouseCareCancelledV1':
            expected = prepareCareAction(before, {
                type: 'CARE_CANCEL',
                actorId: p.personId
            });
            break;
        case 'GardenOpenedV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_OPEN',
                actorId: 'world',
                ...p.state.produce !== undefined ? {
                    trackProduce: true
                } : {},
                plots: p.state.plots.map(({ id, x, y, contextId, cropCycle })=>({
                        id,
                        x,
                        y,
                        contextId,
                        ...cropCycle ? {
                            cropCycle
                        } : {}
                    }))
            });
            break;
        case 'GardenAssignedV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_ASSIGN',
                actorId: String(e.actorId),
                plotId: p.job.plotId
            });
            break;
        case 'GardenAdvancedEnabledV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_ADVANCED_ENABLE',
                actorId: 'world'
            });
            break;
        case 'GardenCookingEnabledV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_COOK_ENABLE',
                actorId: 'world'
            });
            break;
        case 'GardenWeatherEnabledV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_WEATHER_ENABLE',
                actorId: 'world'
            });
            break;
        case 'GardenPlotAddedV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_ADD_PLOT',
                actorId: 'world',
                plot: {
                    id: p.plot.id,
                    x: p.plot.x,
                    y: p.plot.y,
                    contextId: p.plot.contextId
                }
            });
            break;
        case 'GardenCookingChangedV1':
            expected = prepareGardenAction(before, p.action);
            break;
        case 'GardenHistoryArchivedV1':
            expected = prepareGardenAction(before, {
                type: 'GARDEN_ARCHIVE',
                actorId: 'world'
            });
            break;
        case 'GardenExportedV1':
        case 'GardenChangedV1':
        case 'GardenChangedV2':
            expected = prepareGardenAction(before, p.action);
            break;
        case 'LivelihoodOpenedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_OPEN',
                actorId: 'world'
            });
            break;
        case 'LivelihoodOffersRenewedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_RENEW',
                actorId: 'world'
            });
            break;
        case 'CognitionOpenedV1':
            expected = prepareCognitionAction(before, {
                type: 'COGNITION_OPEN',
                actorId: 'world'
            });
            break;
        case 'CognitionDialogueUpgradedV1':
            expected = prepareCognitionAction(before, {
                type: 'COGNITION_DIALOGUE_UPGRADE',
                actorId: 'world',
                maxTurns: p.maxTurns
            });
            break;
        case 'CognitionUtteredV1':
            {
                const { id: _id, simMinute: _m, ...turn } = p.turn;
                expected = prepareCognitionAction(before, {
                    type: 'COGNITION_SPEAK',
                    actorId: 'world',
                    turn
                });
                break;
            }
        case 'CognitionRecordedV1':
            {
                const { id: _id, simMinute: _m, ...record } = p.record;
                expected = prepareCognitionAction(before, {
                    type: 'COGNITION_RECORD',
                    actorId: 'world',
                    record
                });
                break;
            }
        case 'CognitionIntentChangedV1':
            {
                const { simMinute: _m, updatedAt: _u, createdVersion: _v, lifeSeenAt: _l, gardenSeenAt: _g, workSeenAt: _w, ...change } = p.entry;
                expected = prepareCognitionAction(before, {
                    type: 'COGNITION_INTENT',
                    actorId: 'world',
                    change
                });
                break;
            }
        case 'LivelihoodAuthorizedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_AUTHORIZE',
                actorId: String(e.actorId)
            });
            break;
        case 'LivelihoodClaimedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_CLAIM',
                actorId: String(e.actorId),
                authorizationId: p.commission?.authorization?.id
            });
            break;
        case 'LivelihoodAuthorizationExpiredV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_AUTH_EXPIRE',
                actorId: 'world'
            });
            break;
        case 'LivelihoodAcceptedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_ACCEPT',
                actorId: String(e.actorId)
            });
            break;
        case 'LivelihoodMinuteConfirmedV1':
        case 'LivelihoodCompletedV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_OBSERVE',
                actorId: 'world'
            });
            break;
        case 'LivelihoodMinuteConfirmedV2':
        case 'LivelihoodCompletedV2':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_OBSERVE_V2',
                actorId: 'world'
            });
            break;
        case 'LivelihoodCancelledV1':
            expected = prepareLivelihoodAction(before, {
                type: 'LIVELIHOOD_CANCEL',
                actorId: 'world'
            });
            break;
        case 'HouseholdHistoryArchivedV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_ARCHIVE',
                actorId: 'world'
            });
            break;
        case 'GovernanceFoundedV1':
            expected = prepareGovernanceAction(before, {
                type: 'GOVERNANCE_FOUND',
                actorId: 'world',
                draw: p.draw
            });
            break;
        case 'GovernanceRuleUpgradedV2':
            expected = prepareGovernanceAction(before, {
                type: 'GOVERNANCE_UPGRADE_V2',
                actorId: 'world'
            });
            break;
        case 'GovernanceElectionOpenedV1':
            expected = prepareGovernanceAction(before, {
                type: 'GOVERNANCE_OPEN_ELECTION',
                actorId: 'world'
            });
            break;
        case 'GovernanceVoteCastV1':
            expected = prepareGovernanceAction(before, {
                type: 'GOVERNANCE_VOTE',
                actorId: String(e.actorId),
                candidateId: p.candidateId
            });
            break;
        case 'GovernanceElectionClosedV1':
            expected = prepareGovernanceAction(before, {
                type: 'GOVERNANCE_CLOSE_ELECTION',
                actorId: 'world'
            });
            break;
        case 'CottageProcurementRequestedV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_REQUEST',
                actorId: String(e.actorId),
                food: p.request.food
            });
            break;
        case 'CottageProcurementCancelledV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_REQUEST_CANCEL',
                actorId: String(e.actorId),
                requestId: p.requestId
            });
            break;
        case 'CottageProcurementApprovedV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_REQUEST_APPROVE',
                actorId: String(e.actorId),
                requestId: p.requestId
            });
            break;
        case 'CottageFoodOrderedV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_ORDER',
                actorId: String(e.actorId),
                food: p.food
            });
            break;
        case 'CottageFoodDeliveredV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_DELIVER',
                actorId: 'world'
            });
            break;
        case 'CottageWaterCollectedV1':
            expected = prepareCottageAction(before, {
                type: 'COTTAGE_RAIN',
                actorId: 'world'
            });
            break;
        case 'HouseholdOpenedV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_OPEN',
                actorId: 'world'
            });
            break;
        case 'HouseholdMarketSuppliedV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_MARKET_SUPPLY',
                actorId: 'world'
            });
            break;
        case 'HouseholdOrderedV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_ORDER',
                actorId: String(e.actorId),
                food: p.order.food,
                quantity: p.order.quantity
            }, true);
            break;
        case 'HouseholdOrderedV2':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_ORDER',
                actorId: String(e.actorId),
                food: p.order.food,
                quantity: p.order.quantity
            });
            break;
        case 'HouseholdDeliveryDelayedV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_DELAY_DELIVERY',
                actorId: 'world'
            });
            break;
        case 'HouseholdDeliveredV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_DELIVER',
                actorId: 'world'
            });
            break;
        case 'HouseholdCancelledV1':
            expected = prepareHouseholdAction(before, {
                type: 'HOUSEHOLD_CANCEL',
                actorId: 'world'
            });
            break;
        case 'LifeOpenedV1':
            expected = prepareLifeAction(before, {
                type: 'LIFE_OPEN',
                actorId: 'world'
            });
            break;
        case 'LifeHistoryArchivedV1':
            expected = prepareLifeAction(before, {
                type: 'LIFE_ARCHIVE',
                actorId: 'world'
            });
            break;
        case 'LifeSupplyChangedV1':
            expected = prepareLifeAction(before, p.action);
            break;
        case 'WaterOpenedV1':
            expected = prepareWaterAction(before, {
                type: 'WATER_OPEN',
                actorId: 'world',
                config: p.state.config
            });
            break;
        case 'WaterWeatherEnabledV1':
            expected = prepareWaterAction(before, {
                type: 'WATER_WEATHER_ENABLE',
                actorId: 'world'
            });
            break;
        case 'WaterChangedV1':
        case 'WaterCatchmentChangedV1':
            expected = prepareWaterAction(before, p.action);
            break;
        case 'WorkshopStartedV1':
            expected = prepareWorkshopAction(before, {
                type: 'WORKSHOP_START',
                actorId: String(e.actorId),
                structureId: p.job.structureId,
                recipeId: p.job.recipeId,
                jobId: p.job.id,
                ...p.job.purpose !== undefined ? {
                    purpose: p.job.purpose
                } : {},
                ...p.job.practiceVersion !== undefined ? {
                    practiceVersion: p.job.practiceVersion
                } : {}
            });
            break;
        case 'WorkshopMinuteConfirmedV1':
            expected = prepareWorkshopAction(before, {
                type: 'WORKSHOP_WORK_MINUTE',
                actorId: String(e.actorId),
                jobId: p.jobId
            });
            break;
        case 'WorkshopCompletedV1':
            expected = prepareWorkshopAction(before, {
                type: 'WORKSHOP_COMPLETE',
                actorId: String(e.actorId),
                jobId: p.jobId
            });
            break;
        case 'WorkshopCancelledV1':
            expected = prepareWorkshopAction(before, {
                type: 'WORKSHOP_CANCEL',
                actorId: String(e.actorId),
                jobId: p.jobId
            });
            break;
        case 'ToolMaintenanceV1':
            expected = prepareToolAction(before, p.action);
            break;
        case 'PropertyOpenedV1':
            expected = preparePropertyAction(before, {
                type: 'PROPERTY_OPEN',
                actorId: 'world'
            });
            break;
        case 'PropertyCabinetRelocatedV1':
            expected = preparePropertyAction(before, {
                type: 'PROPERTY_RELOCATE_CABINET',
                actorId: 'world'
            });
            break;
        case 'PropertyChangedV1':
            expected = preparePropertyAction(before, actionFromPropertyRecord(p.entry));
            break;
        case 'LifeFoodOfferChangedV2':
        case 'LifeFoodAidChangedV1':
            expected = prepareLifeAction(before, p.action);
            break;
        case 'LifeFoodChangedV1':
            {
                const r = p.entry;
                const action = r.kind === 'TAKE' ? {
                    type: 'LIFE_TAKE',
                    actorId: r.actorId,
                    food: r.food,
                    receiptId: r.id
                } : r.kind === 'EAT' ? {
                    type: 'LIFE_EAT',
                    actorId: r.actorId,
                    food: r.food,
                    receiptId: r.id
                } : r.kind === 'OFFER' ? {
                    type: 'LIFE_OFFER',
                    actorId: r.actorId,
                    recipientId: r.otherId,
                    food: r.food,
                    offerId: r.id
                } : {
                    type: 'LIFE_RESPOND',
                    actorId: r.actorId,
                    offerId: String(r.id).split(':')[0],
                    response: r.kind
                };
                expected = prepareLifeAction(before, action);
                break;
            }
        case 'EconomyOpenedV1':
            expected = prepareEconomyAction(before, {
                type: 'ECONOMY_OPEN',
                actorId: 'world'
            });
            break;
        case 'EconomyCapitalInvestedV1':
            expected = prepareEconomyAction(before, {
                type: 'ECONOMY_INVEST_CAPITAL',
                actorId: 'world',
                investmentId: p.transfer?.id,
                amountCents: p.transfer?.amountCents
            });
            break;
        case 'FiscalLedgerOpenedV1':
            expected = prepareFiscalAction(before, {
                type: 'FISCAL_OPEN',
                actorId: 'world',
                initialCents: p.state?.initialCents
            });
            break;
        case 'FiscalAccountOpenedV1':
            expected = prepareFiscalAction(before, {
                type: 'FISCAL_OPEN_ACCOUNT',
                actorId: 'world',
                accountId: p.account?.id,
                kind: p.account?.kind,
                ownerId: p.account?.ownerId,
                label: p.account?.label
            });
            break;
        case 'FiscalTransferRecordedV1':
            expected = prepareFiscalAction(before, {
                type: 'FISCAL_TRANSFER',
                actorId: e.actorId ?? 'world',
                transferId: p.transfer?.id,
                from: p.transfer?.from,
                to: p.transfer?.to,
                amountCents: p.transfer?.amountCents,
                purpose: p.transfer?.purpose,
                ...p.transfer?.ruleRef !== undefined ? {
                    ruleRef: p.transfer.ruleRef
                } : {}
            });
            break;
        case 'FiscalExternalFlowRecordedV1':
            expected = prepareFiscalAction(before, {
                type: 'FISCAL_EXTERNAL_FLOW',
                actorId: 'world',
                transferId: p.transfer?.id,
                direction: p.transfer?.kind === 'EXTERNAL_INFLOW' ? 'INFLOW' : 'OUTFLOW',
                accountId: p.transfer?.kind === 'EXTERNAL_INFLOW' ? p.transfer?.to : p.transfer?.from,
                amountCents: p.transfer?.amountCents,
                purpose: p.transfer?.purpose
            });
            break;
        case 'WorldGeometryObjectMovedV1':
            expected = prepareWorldGeometryMove(before, {
                type: 'WORLD_GEOMETRY_MOVE',
                actorId: 'world',
                objectId: p.objectId,
                to: p.to,
                expectedRevision: p.expectedRevision,
                ...p.catalog ? {
                    catalog: p.catalog
                } : {}
            });
            break;
        case 'OfficeWorkReservedV1':
            expected = prepareOfficeWorkAction(before, {
                type: 'OFFICE_WORK_RESERVE',
                actorId: 'world',
                orderId: p.lease.orderId,
                personId: p.lease.personId,
                stage: p.lease.stage,
                stationId: p.lease.stationId,
                requiredMinutes: p.lease.requiredMinutes
            });
            break;
        case 'OfficeWorkMinuteConfirmedV1':
        case 'OfficeWorkInterruptedV1':
            expected = prepareOfficeWorkAction(before, {
                type: 'OFFICE_WORK_OBSERVE',
                actorId: 'world',
                orderId: p.orderId,
                personId: p.personId
            });
            break;
        case 'OfficeWorkReleasedV1':
            expected = prepareOfficeWorkAction(before, {
                type: 'OFFICE_WORK_RELEASE',
                actorId: 'world',
                orderId: p.orderId,
                personId: p.personId,
                outcome: p.outcome
            });
            break;
        case 'OfficeCaseOpenedV1':
            expected = prepareOfficeWorkAction(before, {
                type: 'OFFICE_CASE_OPEN',
                actorId: String(e.actorId),
                caseId: p.item.id,
                kind: p.item.kind,
                summary: p.item.summary
            });
            break;
        case 'OfficeCaseTransitionedV1':
            expected = prepareOfficeWorkAction(before, {
                type: 'OFFICE_CASE_TRANSITION',
                actorId: String(e.actorId),
                caseId: p.caseId,
                toStatus: p.toStatus,
                ...p.note !== null ? {
                    note: p.note
                } : {}
            });
            break;
        case 'OfficeNpcHiredV1':
            expected = prepareOfficeRecruit(before, {
                type: 'HIRE_OFFICE_NPC',
                actorId: 'world',
                candidate: p.candidate,
                spawn: p.spawn,
                bed: p.bed
            });
            break;
        case 'SchedulerInitialized':
            expected = prepareDomainScheduler(before, p.rngSocial);
            break;
        case 'SocialClaimSharedV1':
            expected = prepareSocialClaimAction(before, p.action);
            break;
        case 'SocialClaimReactionResolvedV1':
            expected = nextClaimReview(before);
            break;
        case 'LocationReportSharedV1':
        case 'LocationReportCheckedV1':
            expected = prepareLocationReportAction(before, p.action);
            break;
        case 'LocalWorldRouteRequestedV2':
            expected = prepareDomainAction(before, {
                type: 'ENTER_CONTEXT',
                actorId: String(e.actorId),
                contextId: p.toContextId
            });
            break;
        case 'LocalSearchRequestedV3':
            expected = prepareLocalAction(before, {
                type: 'SEEK_LAST_SEEN',
                actorId: String(e.actorId),
                subjectId: p.subjectId
            });
            break;
        case 'LocalMoveRequestedV2':
            expected = prepareLocalAction(before, {
                type: 'MOVE_LOCAL',
                actorId: String(e.actorId),
                x: p.to.x,
                y: p.to.y
            });
            break;
        case 'LocalMoveInterruptedV1':
            expected = prepareLocalAction(before, {
                type: 'INTERRUPT_LOCAL',
                actorId: String(e.actorId),
                reason: p.reason
            });
            break;
        case 'LocalDoorChangedV2':
            expected = prepareLocalAction(before, {
                type: 'USE_LOCAL_DOOR',
                actorId: String(e.actorId),
                doorId: p.doorId,
                open: p.open
            });
            break;
        case 'LocalPositionAdvancedV2':
            expected = nextLocalStep(before);
            break;
        case 'LocalGoalChosenV2':
            expected = nextLocalPlan(before);
            break;
        case 'LocalPerceptionEvaluatedV2':
            expected = nextLocalSense(before);
            break;
        case 'LocalExitRequestedV2':
            expected = prepareDomainAction(before, {
                type: 'ENTER_CONTEXT',
                actorId: String(e.actorId),
                contextId: p.toContextId
            });
            break;
        case 'LocalExitCheckedV2':
            expected = nextLocalExit(before);
            break;
        case 'SchedulerStep':
            expected = nextDomainSchedulerChanges(before)[0];
            break;
        case 'SocialVisitConsideredV2':
        case 'WorldInteractionConsideredV2':
            expected = nextDomainSchedulerChanges(before)[0];
            break;
        case 'ContextEnteredV2':
        case 'ContextTravelStartedV2':
            expected = prepareDomainAction(before, {
                type: 'ENTER_CONTEXT',
                actorId: String(e.actorId),
                contextId: p.toContextId
            });
            break;
        case 'WorldTimeAdvanced':
            valid(integer(p.toMinute) && p.toMinute > before.simMinute && (!before.queue[0] || before.queue[0].at > p.toMinute), 'Clock skips scheduled work', 'INVALID_EVENT');
            expected = {
                type: e.type,
                actorId: null,
                affectedIds: [],
                visibility: 'INTERNAL',
                payload: {
                    toMinute: p.toMinute
                }
            };
            break;
        case 'HostTimeAdvanced':
            valid(p.schemaVersion === 1 && integer(p.fromMinute) && p.fromMinute < before.simMinute && p.toMinute === before.simMinute && p.toMinute - p.fromMinute <= 4320, 'Invalid host time receipt', 'INVALID_EVENT');
            expected = {
                type: e.type,
                actorId: null,
                affectedIds: [],
                visibility: 'INTERNAL',
                payload: {
                    schemaVersion: 1,
                    fromMinute: p.fromMinute,
                    toMinute: p.toMinute
                }
            };
            break;
        default:
            return fail('UNSUPPORTED_EVENT', 'Unsupported domain event type');
    }
    valid(sameChange(e, expected), 'Event differs from verified context policy', 'INVALID_EVENT');
    if ((hasMeasuredRest(s.socialVisits?.config) || !!s.homeRecovery) && [
        'ContactRespondedV2',
        'ContactCompletedV2',
        'ContactInterruptedV2',
        'ContactExpiredV2'
    ].includes(e.type)) {
        const boundaryAt = p.taskId !== undefined && Number.isSafeInteger(p.at) ? p.at : s.simMinute;
        for (const personId of e.affectedIds){
            const agent = s.scheduler.agents[personId];
            if (agent) {
                accrueDomainNeeds(s, personId, agent, boundaryAt);
                agent.updatedAt = boundaryAt;
            }
        }
    }
    if ([
        'ResidentialRoomOfferedV1',
        'ResidentialRoomReleasedV1'
    ].includes(e.type)) applyResidentialHousing(s, e.type, p);
    else if (e.type === 'ResidentAdmittedV1' || e.type === 'ResidentialRoomDeclinedV1') {
        applyRoomDecision(s, e.type, p);
        if (e.type === 'ResidentAdmittedV1') {
            registerScheduledResident(s, s.scheduler, s.queue, p.contactId);
            sorted(s.queue);
        }
    } else if ([
        'ResidencyProspectOpenedV1',
        'ResidencyProspectRespondedV1',
        'ResidencyProspectVotedV1'
    ].includes(e.type)) applyResidencyProspect(s, e.type, p);
    else if ([
        'ExternalVisitorInvitedV1',
        'ExternalVisitorInvitedV2',
        'ExternalVisitorRespondedV1',
        'ExternalVisitorAdvancedV1',
        'ExternalVisitorAdvancedV2',
        'ExternalVisitorPeerMetV1'
    ].includes(e.type)) applyExternalVisit(s, e.type, p);
    else if (e.type.startsWith('Furnishing')) applyFurnishingEvent(s, e.type, p);
    else if (e.type.startsWith('Construction')) {
        applyConstructionEvent(s, e.type, p);
        const commitment = constructionCommitmentFromEvent(e.type, p);
        if (commitment) consumeConstructionApproval(s, commitment);
    } else if ([
        'MarketPricingEnabledV1',
        'MarketEmploymentAcceptedV1',
        'MarketEmploymentEndedV1',
        'MarketShiftChangedV1',
        'MarketSaleCompletedV1'
    ].includes(e.type)) applyMarketEvent(s, e.type, p);
    else if ([
        'CommunityHistoryArchivedV1',
        'CommunityCompletedArchivedV1',
        'CommunityProposalCreatedV1',
        'CommunityPositionRecordedV1',
        'CommunityVoteRecordedV1',
        'CommunitySupplierSearchRequestedV1',
        'CommunitySupplierRespondedV1'
    ].includes(e.type)) applyCommunityEvent(s, e.type, p);
    else if ([
        'InstitutionProposedV1',
        'InstitutionConsentedV1',
        'InstitutionPublicEnactedV1',
        'InstitutionWithdrawnV1'
    ].includes(e.type)) applyInstitutionEvent(s, e.type, p);
    else if (e.type === 'ResidentDepartedV1') applyEmigrationEvent(s, p);
    else if (e.type === 'WaterOpenedV1' || e.type === 'WaterWeatherEnabledV1' || e.type === 'WaterChangedV1' || e.type === 'WaterCatchmentChangedV1') applyWaterEvent(s, e.type, p);
    else if (e.type.startsWith('HouseCare')) applyCareEvent(s, e.type, p);
    else if ([
        'GardenOpenedV1',
        'GardenAdvancedEnabledV1',
        'GardenCookingEnabledV1',
        'GardenWeatherEnabledV1',
        'GardenPlotAddedV1',
        'GardenCookingChangedV1',
        'GardenAssignedV1',
        'GardenHistoryArchivedV1',
        'GardenChangedV1',
        'GardenChangedV2',
        'GardenExportedV1'
    ].includes(e.type)) applyGardenEvent(s, e.type, p);
    else if ([
        'LivelihoodOpenedV1',
        'LivelihoodOffersRenewedV1',
        'LivelihoodAcceptedV1',
        'LivelihoodAuthorizedV1',
        'LivelihoodClaimedV1',
        'LivelihoodAuthorizationExpiredV1',
        'LivelihoodMinuteConfirmedV1',
        'LivelihoodCompletedV1',
        'LivelihoodMinuteConfirmedV2',
        'LivelihoodCompletedV2',
        'LivelihoodCancelledV1'
    ].includes(e.type)) applyLivelihoodEvent(s, e.type, p);
    else if (e.type === 'CognitionOpenedV1' || e.type === 'CognitionDialogueUpgradedV1' || e.type === 'CognitionRecordedV1' || e.type === 'CognitionIntentChangedV1' || e.type === 'CognitionUtteredV1') applyCognitionEvent(s, e.type, p);
    else if (e.type === 'FounderConstructionApprovedV1' || e.type === 'FounderConstructionApprovalRevokedV1' || e.type === 'FounderMapApprovedV1') applyFounderApproval(s, e.type, p, e.actorId);
    else if (e.type === 'FounderApprovalPolicyUpgradedV2') {
        s.founderAuthority = {
            ...s.founderAuthority,
            ruleVersion: 2
        };
        delete s.founderAuthority.approvals;
    } else if (e.type === 'FounderAuthorityEnabledV1') s.founderAuthority = initialFounderAuthority(p.founderIds);
    else if (e.type === 'FounderMandateChangedV1') applyFounderMandate(s, e.actorId, {
        scope: p.scope,
        expiresAt: p.expiresAt
    });
    else if (GOVERNANCE_EVENTS.some((type)=>type === e.type)) applyGovernanceEvent(s, e.type, e.actorId, p);
    else if ([
        'CottageFoodOrderedV1',
        'CottageFoodDeliveredV1',
        'CottageWaterCollectedV1',
        'CottageProcurementRequestedV1',
        'CottageProcurementCancelledV1',
        'CottageProcurementApprovedV1'
    ].includes(e.type)) applyCottageAction(s, e.type, p);
    else if ([
        'HouseholdHistoryArchivedV1',
        'HouseholdOpenedV1',
        'HouseholdOrderedV1',
        'HouseholdOrderedV2',
        'HouseholdDeliveredV1',
        'HouseholdCancelledV1',
        'HouseholdMarketSuppliedV1',
        'HouseholdDeliveryDelayedV1'
    ].includes(e.type)) applyHouseholdEvent(s, e.type, p);
    else if (e.type === 'LifeOpenedV1' || e.type === 'LifeFoodChangedV1' || e.type === 'LifeFoodAidChangedV1' || e.type === 'LifeFoodOfferChangedV2' || e.type === 'LifeSupplyChangedV1' || e.type === 'LifeHistoryArchivedV1') applyLifeEvent(s, e.type, p);
    else if (e.type === 'ToolMaintenanceV1') applyToolEvent(s, p);
    else if (e.type.startsWith('Workshop')) applyWorkshopEvent(s, e.type, p);
    else if (e.type === 'PropertyOpenedV1' || e.type === 'PropertyChangedV1' || e.type === 'PropertyCabinetRelocatedV1') applyPropertyEvent(s, e.type, p);
    else if (e.type === 'EconomyOpenedV1' || e.type === 'EconomyCapitalInvestedV1') applyEconomyEvent(s, e.type, p);
    else if ([
        'FiscalLedgerOpenedV1',
        'FiscalAccountOpenedV1',
        'FiscalTransferRecordedV1',
        'FiscalExternalFlowRecordedV1'
    ].includes(e.type)) applyFiscalEvent(s, e.type, p);
    else if (e.type === 'CivicGreenAssignedV1' || e.type === 'CivicGreenChangedV1') applyCivicGreenEvent(s, e.type, p);
    else if (e.type === 'CityDistrictSurveyedV1') applyCitySurvey(s, p.district);
    else if (e.type === 'MapBoundsExpandedV1' || e.type === 'MapBoundsExpandedV2') {
        applyMapExpansion(s.localSpace.config, {
            width: p.width,
            height: p.height,
            contextId: p.contextId,
            passages: p.passages
        }, e.type === 'MapBoundsExpandedV2');
        consumeMapApproval(s, p.width, p.height, p.contextId);
    } else if (e.type === 'WorldGeometryObjectMovedV1') applyWorldGeometryMove(s, p);
    else if ([
        'OfficeWorkReservedV1',
        'OfficeWorkMinuteConfirmedV1',
        'OfficeWorkInterruptedV1',
        'OfficeWorkReleasedV1',
        'OfficeCaseOpenedV1',
        'OfficeCaseTransitionedV1'
    ].includes(e.type)) applyOfficeWorkEvent(s, e.type, p);
    else if (e.type === 'OfficeNpcHiredV1') {
        applyOfficeRecruit(s, {
            type: 'HIRE_OFFICE_NPC',
            actorId: 'world',
            candidate: p.candidate,
            spawn: p.spawn,
            bed: p.bed
        });
        if (s.life) s.life.residents[p.candidate.id] = newLifeResident(p.candidate.id, s.simMinute);
    } else if (e.type === 'LocationReportSharedV1' || e.type === 'LocationReportCheckedV1') applyLocationReportChange(s, e);
    else if (e.type === 'SocialClaimSharedV1') applySocialClaimChange(s, e);
    else if (e.type === 'SocialClaimReactionResolvedV1') applyClaimReview(s, e);
    else if (e.type === 'LocalPerceptionEvaluatedV2') applyLocalSenseChange(s, p, e.eventId);
    else if ([
        'LocalExitRequestedV2',
        'LocalExitCheckedV2'
    ].includes(e.type)) applyLocalExitChange(s, e.type, p);
    else if ([
        'LocalWorldRouteRequestedV2',
        'LocalMoveRequestedV2',
        'LocalMoveInterruptedV1',
        'LocalSearchRequestedV3',
        'LocalDoorChangedV2',
        'LocalPositionAdvancedV2',
        'LocalGoalChosenV2'
    ].includes(e.type)) applyLocalChange(s, e.type, p);
    else if ([
        'MeetingProposedV2',
        'MeetingRespondedV2',
        'MeetingCancelledV2',
        'MeetingExpiredV2',
        'MeetingResolvedV2'
    ].includes(e.type)) applyMeetingChange(s, e);
    else if ([
        'MemoryReportedV2',
        'MemoryInterpretedV2',
        'MemoryConsolidatedV2'
    ].includes(e.type)) applyMemoryAction(s, before, e);
    else if ([
        'ContactHistoryArchivedV1',
        'ContactInvitedV2',
        'ContactRespondedV2',
        'ContactCompletedV2',
        'ContactInterruptedV2',
        'ContactExpiredV2',
        'ContactBoundaryChangedV2'
    ].includes(e.type)) applyContactChange(s, e);
    else if ([
        'CommitmentOfferedV2',
        'CommitmentProposedV2',
        'CommitmentRespondedV2',
        'CommitmentCancelledV2',
        'CommitmentMissedV2',
        'CommitmentExpiredV2'
    ].includes(e.type)) {
        applySocialChange(s, e);
        applyContactCommitmentEvidence(s, e);
    } else if (e.type === 'ActionStartedV2' || e.type === 'ActionCompletedV2') applyRegisteredChange(s, p, e.type === 'ActionStartedV2');
    else if (e.type === 'ActionLedgerUpgradedV2') applyActionRuntimeUpgrade(s);
    else if (e.type === 'ActionLedgerUpgradedV3') applyActionRuntimeUpgradeV3(s);
    else if (e.type === 'SchedulerInitialized') {
        s.scheduler = clone(p.scheduler);
        s.queue = clone(p.queue);
        s.rng.social = p.rngSocial;
    } else if (e.type === 'SocialVisitConsideredV2') applySocialVisitChange(s, e);
    else if (e.type === 'WorldInteractionConsideredV2') applyWorldInteractionChange(s, e);
    else if (e.type === 'SchedulerStep') {
        s.simMinute = p.at;
        s.scheduler.agents[p.personId] = clone(p.agent);
        s.queue = clone(p.queue);
        s.scheduler.nextTaskId = p.nextTaskId;
        s.scheduler.processedTasks++;
        s.people[p.personId].contextId = p.agent.contextId;
        if (p.kind === 'ARRIVE' && s.socialVisits?.config.ruleVersion === 10 && s.socialVisits.config.venues.some((v)=>v.contextId === p.agent.contextId) && s.socialVisits.lastDecisions[p.personId]?.destinationId === p.agent.contextId) {
            s.socialVisits.lastArrivals[p.personId] = {
                contextId: p.agent.contextId,
                at: p.at
            };
        }
    } else if (e.type === 'ContextEnteredV2') {
        s.people[p.personId].contextId = p.toContextId;
        if (s.scheduler.agents[p.personId]) s.scheduler.agents[p.personId].contextId = p.toContextId;
    } else if (e.type === 'ContextTravelStartedV2') {
        const a = s.scheduler.agents[p.personId];
        if (hasMeasuredRest(s.socialVisits?.config) || s.homeRecovery) {
            accrueDomainNeeds(s, p.personId, a, s.simMinute);
            a.updatedAt = s.simMinute;
        }
        a.activity = 'TRAVEL';
        a.transit = {
            fromContextId: p.fromContextId,
            toContextId: p.toContextId,
            departAt: p.departAt,
            arriveAt: p.arriveAt
        };
        s.queue.push({
            id: s.scheduler.nextTaskId++,
            personId: p.personId,
            at: p.arriveAt,
            priority: 0,
            kind: 'ARRIVE'
        });
        sorted(s.queue);
    } else if (e.type === 'WorldTimeAdvanced') s.simMinute = p.toMinute;
    if (s.localSpace) reconcileLocalTravel(before, s);
    accrueRetailPayroll(before, s);
    s.version = e.seq;
    findVerifiedFulfillments(s, e);
    queueExperience(s, before, e);
    validateDomainState(s, unchangedSeed);
    return s;
}
export function authorizeDomain(s, a, origin, mandateId) {
    valid(!mandateId, 'V1 mandates cannot authorize domain V2', 'POLICY_DENIED');
    if (origin === 'system') valid((a.type === 'ADVANCE_TIME' || a.type === 'FURNISH_DELIVER' || a.type === 'FURNISH_USE_OBSERVE' || [
        'WATER_OPEN',
        'WATER_WEATHER_ENABLE',
        'WATER_RECHARGE',
        'WATER_OBSERVE',
        'WATER_WAIT',
        'WATER_CATCHMENT_DELIVER'
    ].includes(a.type) || a.type === 'LIFE_OPEN' || a.type === 'LIFE_ARCHIVE' || a.type === 'ARCHIVE_CONTACTS' || a.type === 'COMMUNITY_ARCHIVE' || a.type === 'COMMUNITY_ARCHIVE_COMPLETED' || [
        'HOUSEHOLD_OPEN',
        'HOUSEHOLD_DELIVER',
        'HOUSEHOLD_CANCEL',
        'HOUSEHOLD_MARKET_SUPPLY',
        'HOUSEHOLD_DELAY_DELIVERY',
        'HOUSEHOLD_ARCHIVE'
    ].includes(a.type) || [
        'LIVELIHOOD_OPEN',
        'LIVELIHOOD_RENEW',
        'LIVELIHOOD_OBSERVE',
        'LIVELIHOOD_OBSERVE_V2',
        'LIVELIHOOD_CANCEL',
        'LIVELIHOOD_AUTH_EXPIRE'
    ].includes(a.type) || a.type === 'COGNITION_OPEN' || a.type === 'COGNITION_DIALOGUE_UPGRADE' || a.type === 'COGNITION_RECORD' || a.type === 'COGNITION_INTENT' || a.type === 'COGNITION_SPEAK' || a.type === 'COMMUNITY_SUPPLIER_RESPOND' || a.type === 'GARDEN_ADVANCED_ENABLE' || a.type === 'GARDEN_COOK_ENABLE' || a.type === 'GARDEN_WEATHER_ENABLE' || a.type === 'GARDEN_ADD_PLOT' || a.type === 'GARDEN_OPEN' || a.type === 'GARDEN_ARCHIVE' || a.type === 'TOOL_ENABLE' || a.type === 'TOOL_DIAGNOSTICS_ENABLE' || a.type === 'TOOL_MANUFACTURING_ENABLE' || a.type === 'TOOL_TRADE_ENABLE' || a.type === 'TOOL_SERVICES_ENABLE' || a.type === 'TOOL_INFRASTRUCTURE_ENABLE' || a.type === 'TOOL_EQUIPMENT_ENABLE' || a.type === 'TOOL_PUMP_ENABLE' || a.type === 'TOOL_COMPUTER_ENABLE' || a.type === 'TOOL_DOORS_ENABLE' || a.type === 'TOOL_DELIVER' || a.type === 'PROPERTY_OPEN' || a.type === 'PROPERTY_RELOCATE_CABINET' || a.type === 'CARE_OPEN' || a.type === 'CARE_OBSERVE' || a.type === 'CARE_REVIEW' || [
        'COTTAGE_DELIVER',
        'COTTAGE_RAIN',
        'GOVERNANCE_FOUND',
        'GOVERNANCE_UPGRADE_V2',
        'GOVERNANCE_OPEN_ELECTION',
        'GOVERNANCE_CLOSE_ELECTION'
    ].includes(a.type) || a.type === 'HIRE_OFFICE_NPC' || a.type === 'EXTERNAL_VISIT_PROGRESS' || a.type === 'RESIDENCE_GUEST_CONSIDER' || a.type === 'RESIDENCE_ROOM_REVIEW' || a.type === 'WORLD_GEOMETRY_MOVE' || a.type === 'MAP_EXPAND' || a.type === 'CITY_SURVEY' || a.type === 'ECONOMY_OPEN' || a.type === 'ECONOMY_INVEST_CAPITAL' || a.type === 'MARKET_PRICING_ENABLE' || a.type === 'FISCAL_OPEN' || a.type === 'FISCAL_OPEN_ACCOUNT' || a.type === 'FISCAL_TRANSFER' || a.type === 'FISCAL_EXTERNAL_FLOW' || [
        'CONSTRUCTION_REGISTER',
        'CONSTRUCTION_ORDER',
        'CONSTRUCTION_DELIVER',
        'CONSTRUCTION_START',
        'CONSTRUCTION_WORK_MINUTE',
        'CONSTRUCTION_PAUSE',
        'CONSTRUCTION_COMPLETE',
        'CONSTRUCTION_CANCEL'
    ].includes(a.type) || a.type.startsWith('OFFICE_WORK_')) && a.actorId === 'world', 'System may only advance time or recruit via trusted office host', 'POLICY_DENIED');
    else valid(origin === 'npc' && [
        'FOUNDER_MANDATE_SET',
        'FOUNDER_CONSTRUCTION_APPROVE',
        'FOUNDER_CONSTRUCTION_REVOKE',
        'FOUNDER_MAP_APPROVE',
        'INSTITUTION_PROPOSE',
        'INSTITUTION_CONSENT',
        'INSTITUTION_ENACT_PUBLIC',
        'INSTITUTION_WITHDRAW',
        'RESIDENT_DEPART',
        'OFFICE_CASE_OPEN',
        'OFFICE_CASE_TRANSITION',
        'FURNISH_USE_RESERVE',
        'FURNISH_USE_REPAIR',
        'FURNISH_USE_START',
        'FURNISH_USE_CANCEL',
        'FURNISH_PROPOSE',
        'FURNISH_ORDER',
        'FURNISH_COLLECT',
        'FURNISH_PLACE',
        'FURNISH_MOVE',
        'FURNISH_NOMINATE',
        'FURNISH_APPOINT',
        'WATER_PLAN',
        'WATER_STEP',
        'WATER_CANCEL',
        'WATER_CATCHMENT_ORDER',
        'WATER_CATCHMENT_WORK',
        'ENTER_CONTEXT',
        'EXECUTE_ACTION',
        'SHARE_MEMORY',
        'INTERPRET_MEMORY',
        'CONSOLIDATE_MEMORY',
        'PROPOSE_COMMITMENT',
        'OFFER_COMMITMENT',
        'RESPOND_COMMITMENT',
        'CANCEL_COMMITMENT',
        'DECIDE_COMMITMENT',
        'INVITE_CONTACT',
        'RESPOND_CONTACT',
        'DECIDE_CONTACT',
        'RECONNECT_CONTACT',
        'ASSESS_CONTACT_BOUNDARY',
        'PROPOSE_MEETING',
        'RESPOND_MEETING',
        'CANCEL_MEETING',
        'MOVE_LOCAL',
        'INTERRUPT_LOCAL',
        'USE_LOCAL_DOOR',
        'TOOL_COMMUNITY_ORDER',
        'TOOL_ORDER',
        'TOOL_COLLECT',
        'TOOL_EQUIPMENT_START',
        'TOOL_EQUIPMENT_STEP',
        'TOOL_EQUIPMENT_CANCEL',
        'TOOL_START',
        'TOOL_STEP',
        'TOOL_CANCEL',
        'TOOL_OFFER',
        'TOOL_ACCEPT',
        'TOOL_DECLINE',
        'TOOL_WITHDRAW',
        'TOOL_RETURN',
        'TOOL_SERVICE_OFFER',
        'TOOL_SERVICE_ACCEPT',
        'TOOL_SERVICE_DECLINE',
        'TOOL_SERVICE_START',
        'TOOL_SERVICE_ABORT',
        'TOOL_SERVICE_RETURN',
        'PROPERTY_TAKE',
        'PROPERTY_STORE',
        'PROPERTY_HANDOVER',
        'PROPERTY_GIFT',
        'PROPERTY_RELEASE',
        'WORKSHOP_START',
        'WORKSHOP_WORK_MINUTE',
        'WORKSHOP_COMPLETE',
        'WORKSHOP_CANCEL',
        'CONSTRUCTION_VOLUNTEER',
        'MARKET_ACCEPT_EMPLOYMENT',
        'MARKET_VOLUNTEER',
        'MARKET_START_SHIFT',
        'MARKET_END_SHIFT',
        'MARKET_BUY',
        'FISCAL_TRANSFER',
        'COTTAGE_ORDER',
        'COTTAGE_REQUEST',
        'COTTAGE_REQUEST_CANCEL',
        'COTTAGE_REQUEST_APPROVE',
        'GOVERNANCE_VOTE',
        'EXTERNAL_VISIT_INVITE',
        'EXTERNAL_VISIT_MEET',
        'RESIDENCE_EXPLORE',
        'RESIDENCE_VOTE',
        'RESIDENCE_ROOM_OFFER',
        'RESIDENCE_ROOM_RELEASE',
        'SEEK_LAST_SEEN',
        'COMMUNITY_PROPOSE',
        'COMMUNITY_POSITION',
        'COMMUNITY_VOTE',
        'COMMUNITY_SEARCH_SUPPLIER',
        'LIFE_TAKE',
        'LIFE_EAT',
        'LIFE_OFFER',
        'LIFE_OFFER_TIMED',
        'LIFE_EXPIRE_OFFER',
        'LIFE_WITHDRAW_OFFER',
        'LIFE_RESPOND',
        'LIFE_AID_REQUEST_LOCAL',
        'LIFE_AID_ANSWER_LOCAL',
        'LIFE_AID_REQUEST',
        'LIFE_AID_ANSWER',
        'LIFE_AID_RECEIVE',
        'LIFE_SUPPLY_ASSIGN',
        'LIFE_SUPPLY_PICKUP',
        'LIFE_SUPPLY_DEPOSIT',
        'LIFE_SUPPLY_RELEASE',
        'HOUSEHOLD_ORDER',
        'LIVELIHOOD_ACCEPT',
        'LIVELIHOOD_AUTHORIZE',
        'LIVELIHOOD_CLAIM',
        'GARDEN_ASSIGN',
        'GARDEN_STEP',
        'GARDEN_RELEASE',
        'GARDEN_HANDOVER',
        'GARDEN_EAT',
        'GARDEN_COOK_EAT',
        'GARDEN_COOK_START',
        'GARDEN_COOK_STEP',
        'GARDEN_COOK_CANCEL',
        'GARDEN_SAVE_SEED',
        'GARDEN_EXPORT',
        'CIVIC_GREEN_ASSIGN',
        'CIVIC_GREEN_STEP',
        'CIVIC_GREEN_RELEASE',
        'CARE_RESERVE',
        'CARE_START',
        'CARE_FINISH',
        'CARE_CANCEL',
        'TELL_CLAIM',
        'RELAY_CLAIM',
        'TELL_LOCATION_REPORT',
        'RELAY_LOCATION_REPORT',
        'CHECK_LOCATION_REPORT'
    ].includes(a.type) && s.people[a.actorId]?.kind === 'NPC', 'No synthetic player/principal authority', 'POLICY_DENIED');
    return false;
}
export function validateDomainState(s, staticSeedAlreadyVerified = false) {
    valid(keys(s, [
        'schemaVersion',
        'domainContractVersion',
        'rulesetVersion',
        'worldId',
        'version',
        'simMinute',
        'people',
        'contexts',
        'authority',
        'personalities',
        'rng',
        'queue',
        'scheduler',
        'actions',
        'memory',
        'decision',
        'planning',
        'socialCommitments',
        'socialContacts',
        'socialVisits',
        'homeRecovery',
        'worldInteractions',
        'localSpace',
        'citySurveys',
        'civicGreen',
        'officeWork',
        'worldGeometry',
        'economy',
        'fiscalLedger',
        'household',
        'livelihood',
        'cognition',
        'garden',
        'life',
        'property',
        'water',
        'houseCare',
        'communityConsent',
        'construction',
        'localMarket',
        'externalVisits',
        'residencyProspects',
        'residentialHousing',
        'cottage',
        'governance',
        'furnishings',
        'founderAuthority',
        'institutions',
        'emigration'
    ]) && s.schemaVersion === 2 && s.domainContractVersion === 2 && s.rulesetVersion === 2 && integer(s.version, 1) && integer(s.simMinute), 'Invalid domain state', 'INVALID_CONTEXT_STATE');
    valid(record(s.people) && record(s.contexts) && Object.entries(s.people).every(([id, p])=>p?.id === id) && Object.entries(s.contexts).every(([id, c])=>c?.id === id), 'Invalid context identity maps', 'INVALID_CONTEXT_STATE');
    valid(record(s.rng) && integer(s.rng.social, 1, 0xffffffff) && integer(s.rng.generation, 0, 0xffffffff), 'Invalid domain RNG', 'INVALID_CONTEXT_STATE');
    if (!staticSeedAlreadyVerified) validateDomainSeed({
        schemaVersion: 3,
        domainContractVersion: 2,
        rulesetVersion: 2,
        confirmedByUser: true,
        worldId: s.worldId,
        simMinute: Math.min(s.simMinute, Number.MAX_SAFE_INTEGER - 1440),
        people: Object.values(s.people),
        contexts: Object.values(s.contexts),
        authority: s.authority,
        personalities: s.personalities,
        ...s.actions ? {
            actionPack: s.actions.pack
        } : {},
        ...s.memory ? {
            memory: s.memory.config
        } : {},
        ...s.decision ? {
            decision: s.decision
        } : {},
        ...s.planning ? {
            planning: s.planning
        } : {},
        ...s.socialCommitments ? {
            socialCommitments: s.socialCommitments.config
        } : {},
        ...s.socialContacts ? {
            socialContacts: s.socialContacts.config
        } : {},
        ...s.socialVisits ? {
            socialVisits: s.socialVisits.config
        } : {},
        ...s.homeRecovery ? {
            homeRecovery: s.homeRecovery
        } : {},
        ...s.worldInteractions ? {
            worldInteractions: s.worldInteractions.config
        } : {},
        ...s.localSpace ? {
            localSpace: s.localSpace.config
        } : {}
    });
    const sch = s.scheduler;
    valid(record(sch) && keys(sch, [
        'enabled',
        'nextTaskId',
        'agents',
        'processedTasks'
    ]) && typeof sch.enabled === 'boolean' && integer(sch.nextTaskId, 1) && integer(sch.processedTasks) && record(sch.agents) && Array.isArray(s.queue), 'Invalid context scheduler', 'INVALID_CONTEXT_STATE');
    valid(canonical(Object.keys(sch.agents).sort()) === canonical(sch.enabled ? Object.keys(s.people).sort() : []) && (sch.enabled || s.queue.length === 0), 'Invalid scheduler population', 'INVALID_CONTEXT_STATE');
    valid(new Set(s.queue.map((t)=>t.id)).size === s.queue.length && queueOrdered(s.queue) && s.queue.every((t)=>record(t) && keys(t, [
            'id',
            'at',
            'priority',
            'personId',
            'kind',
            ...t.kind === 'ACTION_FINISH' ? [
                'executionId'
            ] : [],
            ...t.kind === 'OBJECT_ACTION' ? [
                'objectId'
            ] : [],
            ...[
                'MEETING_EXPIRE',
                'MEETING_CHECK',
                'MEETING_WAKE'
            ].includes(t.kind) ? [
                'meetingId'
            ] : [],
            ...t.kind === 'COMMITMENT_DUE' || t.kind === 'COMMITMENT_REPLY' ? [
                'commitmentId'
            ] : [],
            ...[
                'CONTACT_REPLY',
                'CONTACT_EXPIRE',
                'CONTACT_FINISH'
            ].includes(t.kind) ? [
                'contactId'
            ] : []
        ]) && integer(t.id, 1, sch.nextTaskId - 1) && integer(t.at, s.simMinute) && Object.hasOwn(s.people, t.personId) && (t.kind === 'DECIDE' && t.priority === 5 || t.kind === 'ARRIVE' && t.priority === 0 || t.kind === 'AUTO_ACTION' && t.priority === 6 && s.planning?.autoExecute === true || t.kind === 'ACTION_FINISH' && t.priority === 1 && actionExecutionById(s, t.executionId)?.status === 'RUNNING' || t.kind === 'COMMITMENT_DUE' && t.priority === 2 && !!s.socialCommitments?.records[t.commitmentId] && s.socialCommitments.records[t.commitmentId].dueAt + 1 === t.at && s.socialCommitments.records[t.commitmentId].promisorId === t.personId || t.kind === 'SOCIAL_INITIATIVE' && t.priority === 4 && (s.socialCommitments?.config.ruleVersion === 3 || s.socialCommitments?.config.ruleVersion === 4) && s.socialCommitments.config.initiative.enabled === true || t.kind === 'SOCIAL_OFFER' && t.priority === 4 && s.socialCommitments?.config.ruleVersion === 4 && s.socialCommitments.config.offer.enabled === true || t.kind === 'CONTACT_SEEK' && t.priority === 4 && s.socialContacts?.config.enabled === true || t.kind === 'MEETING_EXPIRE' && t.priority === 2 && s.socialContacts?.schemaVersion === 7 && s.socialContacts.meetings[t.meetingId]?.status === 'PROPOSED' && s.socialContacts.meetings[t.meetingId].recipientId === t.personId && s.socialContacts.meetings[t.meetingId].proposedAt + s.socialContacts.config.meetingPolicy.responseWindowMinutes + 1 === t.at || t.kind === 'MEETING_WAKE' && t.priority === 3 && s.socialContacts?.schemaVersion === 7 && s.socialContacts.config.meetingPolicy.schemaVersion >= 2 && s.socialContacts.meetings[t.meetingId]?.status === 'ACCEPTED' && s.socialContacts.meetings[t.meetingId].initiatorId === t.personId && s.socialContacts.meetings[t.meetingId].startsAt === t.at || t.kind === 'MEETING_CHECK' && t.priority === 2 && s.socialContacts?.schemaVersion === 7 && s.socialContacts.config.meetingPolicy.schemaVersion >= 2 && s.socialContacts.meetings[t.meetingId]?.status === 'ACCEPTED' && s.socialContacts.meetings[t.meetingId].initiatorId === t.personId && s.socialContacts.meetings[t.meetingId].endsAt + 1 === t.at || t.kind === 'LOCAL_STEP' && t.priority === 1 && !!s.localSpace || t.kind === 'LOCAL_PLAN' && t.priority === 4 && (s.localSpace?.config.schemaVersion ?? 0) >= 2 || t.kind === 'LOCAL_SENSE' && t.priority === 3 && (s.localSpace?.config.schemaVersion ?? 0) >= 5 || t.kind === 'SOCIAL_CLAIM_REVIEW' && t.priority === 3 && (s.localSpace?.config.schemaVersion ?? 0) >= 9 || t.kind === 'LOCAL_EXIT' && t.priority === 2 && s.localSpace?.config.schemaVersion === 3 || t.kind === 'VISIT_PLAN' && t.priority === 4 && s.socialVisits?.config.enabled === true || t.kind === 'OBJECT_PLAN' && t.priority === 4 && s.worldInteractions?.config.enabled === true || t.kind === 'OBJECT_ACTION' && t.priority === 5 && !!s.worldInteractions?.config.objects.some((o)=>o.id === t.objectId) || t.kind === 'WORK_ACTION' && t.priority === 5 && (s.socialVisits?.config.ruleVersion ?? 0) >= 3 || t.kind === 'CONTACT_REPLY' && t.priority === 3 && s.socialContacts?.config.autoRespond === true && !!s.socialContacts.records[t.contactId] && s.socialContacts.records[t.contactId].recipientId === t.personId && s.socialContacts.records[t.contactId].invitedAt + 1 === t.at || t.kind === 'CONTACT_EXPIRE' && t.priority === 2 && !!s.socialContacts?.records[t.contactId] && s.socialContacts.records[t.contactId].recipientId === t.personId && s.socialContacts.records[t.contactId].invitedAt + s.socialContacts.config.responseWindowMinutes + 1 === t.at || t.kind === 'CONTACT_FINISH' && t.priority === 1 && !!s.socialContacts?.records[t.contactId] && s.socialContacts.records[t.contactId].initiatorId === t.personId && s.socialContacts.records[t.contactId].repliedAt !== null && s.socialContacts.records[t.contactId].repliedAt + s.socialContacts.config.durationMinutes === t.at || t.kind === 'COMMITMENT_REPLY' && t.priority === 3 && !!s.socialCommitments && s.socialCommitments.config.ruleVersion !== 1 && s.socialCommitments.config.autoRespond === true && !!s.socialCommitments.records[t.commitmentId] && s.socialCommitments.records[t.commitmentId].proposedAt + 1 === t.at && (s.socialCommitments.records[t.commitmentId].origin === 'OFFER' ? s.socialCommitments.records[t.commitmentId].requesterId : s.socialCommitments.records[t.commitmentId].promisorId) === t.personId)), 'Invalid context queue', 'INVALID_CONTEXT_STATE');
    for (const [id, a] of Object.entries(sch.agents)){
        valid(record(a) && keys(a, [
            'personId',
            'contextId',
            'activity',
            'updatedAt',
            'decisions',
            'needs',
            'transit',
            'intention'
        ]) && a.personId === id && a.contextId === s.people[id].contextId && integer(a.updatedAt, 0, s.simMinute) && integer(a.decisions) && record(a.needs) && [
            'energy',
            'social',
            'stress'
        ].every((k)=>integer(a.needs[k], 0, 100)) && (a.transit === null ? a.activity === 'WAIT' && !runningAction(s, id) || a.activity === 'ACTION' && !!runningAction(s, id) : record(a.transit) && keys(a.transit, [
            'fromContextId',
            'toContextId',
            'departAt',
            'arriveAt'
        ]) && a.activity === 'TRAVEL' && a.transit.fromContextId === a.contextId && s.contexts[a.contextId].kind === 'SPATIAL' && s.contexts[a.transit.toContextId]?.kind === 'SPATIAL' && integer(a.transit.departAt, 0, s.simMinute) && integer(a.transit.arriveAt, s.simMinute) && s.queue.some((t)=>t.kind === 'ARRIVE' && t.personId === id && t.at === a.transit.arriveAt)), 'Invalid context agent', 'INVALID_CONTEXT_STATE');
        if (a.intention !== undefined) {
            valid(isMultiStepPlanning(s.planning) && (a.intention === null || record(a.intention) && keys(a.intention, [
                'schemaVersion',
                'createdAt',
                'updatedAt',
                'revision',
                'remainingSteps',
                'steps'
            ]) && a.intention.schemaVersion === 1 && integer(a.intention.revision, 1) && integer(a.intention.remainingSteps, 1, s.planning.maxDepth) && integer(a.intention.createdAt, 0, s.simMinute) && integer(a.intention.updatedAt, a.intention.createdAt, s.simMinute) && Array.isArray(a.intention.steps) && a.intention.steps.length >= 1 && a.intention.steps.length <= s.planning.maxDepth && a.intention.steps.every((step)=>record(step) && keys(step, [
                    'actionId',
                    'targetId'
                ]) && s.actions?.pack.actions.some((x)=>x.id === step.actionId && x.requiresTarget === (step.targetId !== null)) && (step.targetId === null || typeof step.targetId === 'string' && Object.hasOwn(s.actions.resources, step.targetId)))), 'Invalid private plan intention', 'INVALID_CONTEXT_STATE');
        }
        valid(s.queue.filter((t)=>t.kind === 'DECIDE' && t.personId === id).length === 1, 'Missing/duplicate decision task', 'INVALID_CONTEXT_STATE');
    }
    validateActionRuntime(s, true);
    validateDomainMemoryState(s, true);
    validateSocialState(s, true);
    validateContactState(s, true);
    validateSocialVisitState(s, true);
    validateWorldInteractionState(s, true);
    validateLocalSpace(s, true);
    validateCitySurveys(s);
    validateCivicGreen(s);
    validateOfficeWork(s);
    validateWorldGeometry(s);
    validateEconomy(s);
    validateFiscalLedger(s);
    validateLife(s);
    validateHousehold(s);
    validateLivelihood(s);
    validateCognition(s);
    validateGarden(s);
    validateProperty(s);
    validateMaintenance(s);
    validateWorkshop(s);
    validateWater(s);
    validateCare(s);
    validateCommunityConsent(s);
    validateConstruction(s);
    validateLocalMarket(s);
    validateExternalVisits(s);
    validateResidencyProspects(s);
    validateResidentialHousing(s);
    validateCottage(s);
    validateFurnishings(s);
    validateGovernance(s);
    validateFounderAuthority(s);
    validateInstitutions(s);
    validateEmigration(s);
}
export function validateDomainBundle(before, events, afterAlreadyReplayed) {
    valid(events.length >= 1, 'Missing domain command event', 'CORRUPT_COMMANDS');
    let state;
    if (afterAlreadyReplayed) {
        state = afterAlreadyReplayed;
    } else {
        state = applyDomainEvent(before, events[0]);
        for (const e of events.slice(1)){
            valid(!!nextMemoryChange(state) || !!nextSocialConsequence(state), 'Unrelated derived event in social/memory bundle', 'CORRUPT_COMMANDS');
            state = applyDomainEvent(state, e);
        }
    }
    valid(!state.memory?.pending.length, 'Missing mandatory private memory consequences', 'UNPAIRED_MEMORY');
    valid(!state.socialCommitments?.pending.length, 'Missing mandatory commitment proofs', 'UNPAIRED_COMMITMENT');
    const e = events[0];
    const hostResultWithMemory = (before.memory?.config.ruleVersion ?? 0) >= 3 && householdExperience(e) !== null;
    if (e.type === 'HouseCareOpenedV1' || e.type === 'HouseCareMinuteConfirmedV1' || e.type === 'HouseCareInterruptedV1' || e.type === 'HouseCareReservationExpiredV1') valid(e.causationId.startsWith('house-care-') && e.actorId === null && events.length === 1, 'House care observation requires trusted host authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'GardenOpenedV1' || e.type === 'GardenHistoryArchivedV1' || e.type === 'GardenAdvancedEnabledV1' || e.type === 'GardenCookingEnabledV1' || e.type === 'GardenPlotAddedV1') valid(e.causationId.startsWith('garden-control-') && e.actorId === null && events.length === 1, 'Garden opening requires trusted host authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'GardenExportedV1') valid(e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC' && events.length === 1, 'Export requires resident authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'GardenCookingChangedV1') valid(e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC' && events.length === 1, 'Cooking requires resident authority', 'CORRUPT_COMMANDS');
    else if ([
        'LivelihoodOpenedV1',
        'LivelihoodOffersRenewedV1',
        'LivelihoodMinuteConfirmedV1',
        'LivelihoodCompletedV1',
        'LivelihoodMinuteConfirmedV2',
        'LivelihoodCompletedV2',
        'LivelihoodCancelledV1',
        'LivelihoodAuthorizationExpiredV1'
    ].includes(e.type)) valid(e.causationId.startsWith('livelihood-control-') && e.actorId === null && (events.length === 1 || hostResultWithMemory), 'Work observation requires trusted host authority', 'CORRUPT_COMMANDS');
    else if ([
        'LivelihoodAuthorizedV1',
        'LivelihoodClaimedV1'
    ].includes(e.type)) valid(events.length === 1 && e.actorId !== null && before.people[e.actorId]?.kind === 'NPC', 'External work requires resident authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'CognitionOpenedV1' || e.type === 'CognitionRecordedV1' || e.type === 'CognitionIntentChangedV1' || e.type === 'CognitionUtteredV1') valid(e.causationId.startsWith('cognition-control-') && e.actorId === null && (events.length === 1 || hostResultWithMemory), 'Cognition records require trusted host authority', 'CORRUPT_COMMANDS');
    else if ([
        'HouseholdHistoryArchivedV1',
        'HouseholdOpenedV1',
        'HouseholdDeliveredV1',
        'HouseholdCancelledV1',
        'HouseholdMarketSuppliedV1',
        'HouseholdDeliveryDelayedV1'
    ].includes(e.type)) valid(e.causationId.startsWith('household-control-') && e.actorId === null && events.length === 1, 'Household host control requires an authorized event', 'CORRUPT_COMMANDS');
    else if (e.type === 'LifeOpenedV1') valid(e.causationId.startsWith('life-open-') && e.actorId === null && events.length === 1, 'Life opening requires host-owned event', 'CORRUPT_COMMANDS');
    else if (e.type === 'WaterOpenedV1' || [
        'WaterChangedV1',
        'WaterCatchmentChangedV1'
    ].includes(e.type) && e.actorId === null) valid(e.causationId.startsWith('water-control-') && (events.length === 1 || hostResultWithMemory), 'Water observation requires trusted host authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'ToolMaintenanceV1') valid(events.length === 1 && ([
        'TOOL_ENABLE',
        'TOOL_DIAGNOSTICS_ENABLE',
        'TOOL_MANUFACTURING_ENABLE',
        'TOOL_TRADE_ENABLE',
        'TOOL_SERVICES_ENABLE',
        'TOOL_INFRASTRUCTURE_ENABLE',
        'TOOL_EQUIPMENT_ENABLE',
        'TOOL_PUMP_ENABLE',
        'TOOL_COMPUTER_ENABLE',
        'TOOL_DOORS_ENABLE',
        'TOOL_DELIVER'
    ].includes(e.payload.action.type) ? e.actorId === null && e.causationId.startsWith('tool-control-') : e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC'), 'Tool authority invalid', 'CORRUPT_COMMANDS');
    else if (e.type === 'PropertyOpenedV1') valid(e.causationId.startsWith('property-open-') && e.actorId === null && events.length === 1, 'Property opening requires host-owned event', 'CORRUPT_COMMANDS');
    else if (e.type === 'PropertyCabinetRelocatedV1') valid(e.causationId === 'property-relocate-p06-cabinet' && e.actorId === null && events.length === 1, 'Cabinet relocation requires the P06 repair command', 'CORRUPT_COMMANDS');
    else if ([
        'ConstructionWorkerVolunteeredV1',
        'ConstructionWorkerVolunteeredV2'
    ].includes(e.type)) valid(e.causationId.startsWith('construction-volunteer-') && e.actorId === e.payload.workerId && events.length === 1, 'Construction volunteering requires a resident command', 'CORRUPT_COMMANDS');
    else if (e.type === 'CivicGreenAssignedV1' || e.type === 'CivicGreenChangedV1') valid(e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC' && events.length === 1, 'Public planting requires a genuine resident action', 'CORRUPT_COMMANDS');
    else if (e.type === 'CityDistrictSurveyedV1') valid(e.causationId.startsWith('city-survey-') && e.actorId === null && events.length === 1, 'Survey must come from trusted host command', 'CORRUPT_COMMANDS');
    else if (e.type === 'MapBoundsExpandedV1' || e.type === 'MapBoundsExpandedV2') valid(e.causationId.startsWith('map-expand-') && e.actorId === null && events.length === 1, 'Map expansion requires one host-owned command', 'CORRUPT_COMMANDS');
    else if (/^Construction(ProjectRegistered|MaterialsOrdered|MaterialsDelivered|WorkStarted|WorkMinuteConfirmed|WorkPaused|Completed|Cancelled)V[12]$/.test(e.type)) valid(e.causationId.startsWith('construction-control-') && e.actorId === null && (events.length === 1 || hostResultWithMemory), 'Construction lifecycle requires a host-authorized result', 'CORRUPT_COMMANDS');
    else if ([
        'MarketEmploymentAcceptedV1',
        'MarketEmploymentEndedV1',
        'MarketShiftChangedV1',
        'MarketSaleCompletedV1'
    ].includes(e.type)) valid(e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC' && (events.length === 1 || hostResultWithMemory), 'Market activity requires a resident command', 'CORRUPT_COMMANDS');
    else if ([
        'FurnishingUseMinuteV1',
        'FurnishingUseCompletedV1',
        'FurnishingUseInterruptedV1'
    ].includes(e.type)) valid(e.actorId === null && e.causationId.startsWith('furnish-use-observe-') && events.length === 1, 'Object use progress requires trusted host authority', 'CORRUPT_COMMANDS');
    else if ([
        'FurnishingUseReservedV1',
        'FurnishingUseStartedV1',
        'FurnishingUseCancelledV1'
    ].includes(e.type)) valid(e.actorId === e.payload.action.actorId && before.people[e.actorId]?.kind === 'NPC' && events.length === 1, 'Object use requires resident authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'FurnishingDeliveredV1') valid(e.actorId === null && e.causationId.startsWith('furnish-control-') && events.length === 1, 'Untrusted furnishing delivery', 'CORRUPT_COMMANDS');
    else if (e.type === 'WorldGeometryObjectMovedV1') valid(e.causationId.startsWith('world-geometry-') && e.actorId === null && events.length === 1, 'Geometry publication requires one host-owned event', 'CORRUPT_COMMANDS');
    else if ([
        'OfficeWorkReservedV1',
        'OfficeWorkMinuteConfirmedV1',
        'OfficeWorkInterruptedV1',
        'OfficeWorkReleasedV1'
    ].includes(e.type)) valid(e.causationId.startsWith('office-work-') && e.actorId === null && events.length === 1, 'Office work requires one host-owned event', 'CORRUPT_COMMANDS');
    else if (e.type === 'ExternalVisitorInvitedV1' || e.type === 'ExternalVisitorInvitedV2') valid(e.causationId.startsWith('visitor-invite-') && e.actorId === e.payload.visit.inviterId && events.length === 1, 'Visitor invitation must be from a resident', 'CORRUPT_COMMANDS');
    else if ([
        'ExternalVisitorAdvancedV1',
        'ExternalVisitorAdvancedV2',
        'ExternalVisitorRespondedV1'
    ].includes(e.type)) valid(e.causationId.startsWith('visitor-control-') && e.actorId === null && (events.length === 1 || hostResultWithMemory), 'Visitor travel requires trusted host clock', 'CORRUPT_COMMANDS');
    else if (e.type === 'ExternalVisitorPeerMetV1') valid(e.causationId.startsWith('visitor-meet-') && e.actorId === e.payload.residentId && (events.length === 1 || hostResultWithMemory), 'Visitor meeting requires a resident with real proximity', 'CORRUPT_COMMANDS');
    else if (e.type === 'ResidencyProspectOpenedV1') valid(e.causationId.startsWith('prospect-open-') && e.actorId === e.payload.prospect.sponsorId && events.length === 1, 'Candidacy discussion requires a confirmed resident command', 'CORRUPT_COMMANDS');
    else if (e.type === 'ResidencyProspectRespondedV1') valid(e.causationId.startsWith('prospect-control-') && e.actorId === null && events.length === 1, 'Outside interest requires a trusted clock', 'CORRUPT_COMMANDS');
    else if (e.type === 'ResidencyProspectVotedV1') valid(e.causationId.startsWith('prospect-vote-') && e.actorId === e.payload.voterId && events.length === 1, 'Community support requires a resident vote', 'CORRUPT_COMMANDS');
    else if (e.type === 'FounderApprovalPolicyUpgradedV2') valid(events.length === 1 && e.actorId === null && e.causationId === 'founder-approval-upgrade-v2', 'Founder policy upgrade requires trusted host', 'CORRUPT_COMMANDS');
    else if (e.type === 'FounderAuthorityEnabledV1') valid(events.length === 1 && e.actorId === null && e.causationId === 'founder-authority-enable-v1', 'Founder migration requires trusted host', 'CORRUPT_COMMANDS');
    else if ([
        'FounderMandateChangedV1',
        'FounderConstructionApprovedV1',
        'FounderConstructionApprovalRevokedV1',
        'FounderMapApprovedV1'
    ].includes(e.type)) valid(events.length === 1 && e.actorId !== null && before.founderAuthority?.founderIds.includes(e.actorId), 'Founder mandate requires resident authority', 'CORRUPT_COMMANDS');
    else if (GOVERNANCE_EVENTS.some((type)=>type === e.type)) valid(events.length === 1 && (e.type === 'GovernanceVoteCastV1' ? e.actorId !== null && e.causationId.startsWith('governance-vote-') : e.actorId === null && e.causationId.startsWith('governance-control-')), 'Invalid governance authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'CottageFoodDeliveredV1' || e.type === 'CottageWaterCollectedV1') valid(e.causationId.startsWith('cottage-control-') && e.actorId === null && events.length === 1, 'Cottage supply receipts require the trusted clock', 'CORRUPT_COMMANDS');
    else if ([
        'ResidentialRoomOfferedV1',
        'ResidentialRoomReleasedV1'
    ].includes(e.type)) valid(e.causationId.startsWith('housing-offer-') && events.length === 1 && e.actorId !== null && !!before.people[e.actorId], 'Housing offers require one resident-authorized event', 'CORRUPT_COMMANDS');
    else if (e.type === 'ResidentAdmittedV1' || e.type === 'ResidentialRoomDeclinedV1') valid(e.causationId === `housing-reply-${e.payload.offerId}` && e.actorId === null && (events.length === 1 || hostResultWithMemory), 'A room response requires the trusted contact policy', 'CORRUPT_COMMANDS');
    else if (e.type === 'OfficeNpcHiredV1') valid(e.causationId.startsWith('office-hire-') && e.actorId === null && events.length === 1, 'Office recruitment requires one host-owned event', 'CORRUPT_COMMANDS');
    else if (e.type === 'SchedulerInitialized') valid(e.causationId === `scheduler-start-${e.payload.rngSocial}`, 'Invalid scheduler command key', 'CORRUPT_COMMANDS');
    else if (e.type === 'LocalPositionAdvancedV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'LOCAL_STEP', 'Local step must be scheduled', 'CORRUPT_COMMANDS');
    else if (e.type === 'LocalPerceptionEvaluatedV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'LOCAL_SENSE', 'Perception must be scheduled', 'CORRUPT_COMMANDS');
    else if (e.type === 'SocialClaimReactionResolvedV1') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'SOCIAL_CLAIM_REVIEW', 'Claim review must be scheduled', 'CORRUPT_COMMANDS');
    else if (e.type === 'LocalGoalChosenV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'LOCAL_PLAN', 'Local plan must be scheduled', 'CORRUPT_COMMANDS');
    else if (e.type === 'LocalExitCheckedV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'LOCAL_EXIT', 'Local exit must be scheduled', 'CORRUPT_COMMANDS');
    else if (e.type === 'SocialVisitConsideredV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'VISIT_PLAN', 'Social visit requires its scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'WorldInteractionConsideredV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'OBJECT_PLAN', 'World interaction requires its scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'MeetingExpiredV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'MEETING_EXPIRE', 'Meeting expiration requires scheduler authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'MeetingResolvedV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'MEETING_CHECK', 'Meeting completion requires scheduler authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'SchedulerStep') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}`, 'Invalid task receipt', 'CORRUPT_COMMANDS');
    else if ([
        'ContactInvitedV2',
        'ContactBoundaryChangedV2',
        'MeetingProposedV2'
    ].includes(e.type) && e.payload.taskId !== undefined) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'CONTACT_SEEK', 'Autonomous contact requires scheduler authority', 'CORRUPT_COMMANDS');
    else if ([
        'ContactRespondedV2',
        'ContactCompletedV2',
        'ContactInterruptedV2',
        'ContactExpiredV2'
    ].includes(e.type) && e.payload.taskId !== undefined) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind.startsWith('CONTACT_'), 'Contact task requires scheduler authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'CommitmentOfferedV2' && e.payload.taskId !== undefined) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'SOCIAL_OFFER', 'Offer requires its scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'CommitmentProposedV2' && e.payload.taskId !== undefined) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'SOCIAL_INITIATIVE', 'Initiative requires its scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'CommitmentRespondedV2' && e.payload.taskId !== undefined) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'COMMITMENT_REPLY', 'Auto response requires its matching scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'CommitmentMissedV2' || e.type === 'CommitmentExpiredV2') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'COMMITMENT_DUE', 'Deadline requires scheduler authority', 'CORRUPT_COMMANDS');
    else if (e.type === 'ActionLedgerUpgradedV2' || e.type === 'ActionLedgerUpgradedV3') valid(e.causationId === `action-ledger-upgrade-v${e.type.endsWith('V2') ? '2' : '3'}` && e.actorId === null && e.visibility === 'INTERNAL' && events.length === 1, 'Action ledger upgrade requires a host-only single event', 'CORRUPT_COMMANDS');
    else if (e.type === 'HostTimeAdvanced') valid(e.causationId.startsWith('host-advance:'), 'Invalid host receipt', 'CORRUPT_COMMANDS');
    else if ([
        'ActionStartedV2',
        'ActionCompletedV2'
    ].includes(e.type) && e.payload.taskId !== undefined && before.queue[0]?.kind === 'OBJECT_ACTION') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}`, 'World-object action requires scheduler authority', 'CORRUPT_COMMANDS');
    else if ([
        'ActionStartedV2',
        'ActionCompletedV2'
    ].includes(e.type) && e.payload.taskId !== undefined && before.queue[0]?.kind === 'WORK_ACTION') valid(e.causationId === `scheduler-task-${before.queue[0]?.id}`, 'Work action requires its scheduler task', 'CORRUPT_COMMANDS');
    else if (e.type === 'ActionCompletedV2' && e.actorId === null) valid(e.causationId === `scheduler-task-${before.queue[0]?.id}` && before.queue[0]?.kind === 'ACTION_FINISH', 'Action completion requires its own scheduler task', 'CORRUPT_COMMANDS');
}
