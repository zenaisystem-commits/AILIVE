import { applyVenueAction, initializeVenueActions } from './venue-actions.js';
import { enabledVenueRegistry, validateVenueRegistry } from './venue-capabilities.js';
import { WORK_HELP_COMMITMENT_EVENTS, applyWorkCommitmentEvent } from './work-help-commitments.js';
import { WORK_HELP_EVENTS, applyWorkHelpEvent } from './work-help-requests.js';
import { WORK_V3_EVENTS, applyWorkV3Event } from './work-orders-v3.js';
import { WORK_V2_EVENTS, applyWorkV2Event } from './work-orders-v2.js';
import { HELP_IMPACT_EVENTS, applyHelpImpactEvent } from './help-impacts.js';
import { PRACTICAL_HELP_EVENTS, applyPracticalHelpEvent } from './practical-job-help.js';
import { FOLLOW_UP_EVENTS, applyFollowUpEvent } from './help-follow-ups.js';
import { NEGOTIATION_EVENTS, applyNegotiationEvent } from './help-negotiations.js';
import { AUTONOMOUS_REQUEST_EVENTS, applyAutonomousRequestEvent } from './autonomous-help-requests.js';
import { SOCIAL_NEED_EVENTS } from './social-needs.js';
import { ACAS_SOCIAL_SELECTION_EVENTS, ACAS_SOCIAL_MODEL } from './acas-social-selection.js';
import { HELP_CONSEQUENCE_EVENTS, applyHelpConsequenceEvent, applyDirectRefusal } from './social-help-consequences.js';
import { SOCIAL_ACTION_EVENTS, applySocialActionEvent } from './social-action-evidence.js';
import { HELP_EVENTS, applyHelpEvent } from './social-help-fulfillment.js';
import { SOCIAL_REPORT_EVENTS, applySocialReportEvent } from './social-action-report.js';
import { applyIntelligenceEvent, INTELLIGENCE_EVENTS } from './intelligence.js';
import { validateEvent, validateScheduler } from './validation.js';
import { clone } from './canonical.js';
import { initialAppraisalState, recordEncounterAppraisals } from './appraisal.js';
import { initialLearningState, recordEncounterLearning } from './learning.js';
import { initialPortableMemory, recordPortableExperience, portableEncounterSympathy } from './portable-memory.js';
import { GOAL_EVENT_TYPES, applyGoalEvent } from './goals.js';
import { WorldError } from './types.js';
function mapIds(items) { return Object.fromEntries(items.map(x => [x.id, clone(x)])); }
export function initialState(seed) {
    return {
        ...(seed.characters ? { characters: { ...clone(seed.characters), initializedEventId: `${seed.worldId}:1` } } : {}),
        ...(seed.portablePersonalities ? {
            portablePersonalities: clone(seed.portablePersonalities), portablePlaceTags: clone(seed.portablePlaceTags ?? {})
        } : {}),
        ...(seed.portableMemory ? { portableMemory: initialPortableMemory(seed.portablePersonalities.profiles) } : {}),
        worldId: seed.worldId, schemaVersion: 1, rulesetVersion: 1, version: 0,
        simMinute: seed.simMinute, protagonistId: seed.protagonistId,
        people: mapIds(seed.people), locations: mapIds(seed.locations), groups: mapIds(seed.groups),
        relationships: clone(seed.relationships), claims: clone(seed.claims), obligations: mapIds(seed.obligations),
        invitations: {}, mandates: {}, dialogue: [], socialRelations: [],
        rng: { social: 173, generation: 509 }, queue: [],
        scheduler: { enabled: false, nextTaskId: 1, agents: {}, processedTasks: 0, decisionLog: [], reservations: [] }, cooldowns: {},
        social: { claims: {}, knowledge: {}, helpRequests: {} }
    };
}
export function applyEvent(current, event) {
    if (!Number.isSafeInteger(event.seq) || event.seq < 1 || event.eventId !== `${event.worldId}:${event.seq}` ||
        !Number.isSafeInteger(event.simMinute) || event.simMinute < 0 ||
        !Array.isArray(event.affectedIds) || !event.affectedIds.every(id => typeof id === 'string') ||
        typeof event.causationId !== 'string' || !Number.isFinite(Date.parse(event.recordedAt)))
        throw new WorldError('REPLAY_ERROR', 'Invalid event envelope');
    if (event.schemaVersion !== 1 || event.rulesetVersion !== 1)
        throw new WorldError('UNSUPPORTED_EVENT', 'Unsupported event version');
    validateEvent(current, event);
    if (event.type === 'WorldInitialized') {
        if (current !== null || event.seq !== 1)
            throw new WorldError('REPLAY_ERROR', 'Invalid initial event');
        const seed = event.payload.seed;
        if (seed.worldId !== event.worldId || event.simMinute !== seed.simMinute)
            throw new WorldError('REPLAY_ERROR', 'Seed/world mismatch');
        const state = initialState(seed);
        state.version = 1;
        return state;
    }
    if (!current || event.seq !== current.version + 1 || current.worldId !== event.worldId || event.simMinute !== current.simMinute)
        throw new WorldError('REPLAY_ERROR', 'Event order/world mismatch');
    const state = clone(current);
    const p = event.payload;
    recordPortableExperience(state, event, current);
    if (WORK_HELP_COMMITMENT_EVENTS.has(event.type)) {
        applyWorkCommitmentEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (WORK_HELP_EVENTS.has(event.type)) {
        applyWorkHelpEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (WORK_V3_EVENTS.has(event.type)) {
        applyWorkV3Event(state, event);
        if (event.type !== 'WorkProfilesEnabledV3') {
            state.scheduler.pendingWorkV3Proof?.shift();
            if (state.scheduler.pendingWorkV3Proof?.length === 0)
                delete state.scheduler.pendingWorkV3Proof;
        }
        state.version = event.seq;
        return state;
    }
    if (WORK_V2_EVENTS.has(event.type)) {
        applyWorkV2Event(state, event);
        if (event.type !== 'WorkOrdersEnabledV2') {
            state.scheduler.pendingWorkV2Proof?.shift();
            if (state.scheduler.pendingWorkV2Proof?.length === 0)
                delete state.scheduler.pendingWorkV2Proof;
        }
        state.version = event.seq;
        return state;
    }
    if (PRACTICAL_HELP_EVENTS.has(event.type)) {
        applyPracticalHelpEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (HELP_IMPACT_EVENTS.has(event.type)) {
        applyHelpImpactEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (FOLLOW_UP_EVENTS.has(event.type)) {
        applyFollowUpEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (NEGOTIATION_EVENTS.has(event.type)) {
        applyNegotiationEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (HELP_CONSEQUENCE_EVENTS.has(event.type)) {
        applyHelpConsequenceEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (SOCIAL_NEED_EVENTS.has(event.type)) {
        state.socialNeedsRouter = { contractVersion: 1, model: 'SocialNeedRouterV1', enabledByEventId: event.eventId };
        state.version = event.seq;
        return state;
    }
    if (ACAS_SOCIAL_SELECTION_EVENTS.has(event.type)) {
        state.acasSocialSelection = { contractVersion: 1, model: ACAS_SOCIAL_MODEL, enabledByEventId: event.eventId };
        state.version = event.seq;
        return state;
    }
    if (AUTONOMOUS_REQUEST_EVENTS.has(event.type)) {
        applyAutonomousRequestEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (HELP_EVENTS.has(event.type)) {
        applyHelpEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (SOCIAL_ACTION_EVENTS.has(event.type)) {
        applySocialActionEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (SOCIAL_REPORT_EVENTS.has(event.type)) {
        applySocialReportEvent(state, event);
        state.version = event.seq;
        return state;
    }
    if (INTELLIGENCE_EVENTS.has(event.type)) {
        applyIntelligenceEvent(state, event, current);
        state.version = event.seq;
        return state;
    }
    if (GOAL_EVENT_TYPES.has(event.type)) {
        applyGoalEvent(state, event);
        state.version = event.seq;
        return state;
    }
    switch (event.type) {
        case 'HostTimeAdvanced': break; // receipt only; scheduler already advanced the world
        case 'VenueCapabilitiesEnabledV1':
            state.venueRegistry = enabledVenueRegistry(current, event);
            state.venueActions = initializeVenueActions();
            validateVenueRegistry({ ...state, version: event.seq });
            break;
        case 'ContactHelpPolicyEnabledV1':
            state.contactHelpPolicy = { contractVersion: 1, enabledByEventId: event.eventId };
            break;
        case 'ExperienceLearningEnabled':
            state.learning = initialLearningState(state, event.eventId);
            break;
        case 'AppraisalTrackingEnabled':
            state.appraisals = initialAppraisalState(state, event.eventId);
            break;
        case 'VenueActionStartedV1':
        case 'VenueActionResolvedV1':
            applyVenueAction(state, event);
            break;
        case 'CharacterFoundationInitialized':
            state.characters = { ...clone(p.foundation), initializedEventId: event.eventId };
            break;
        case 'InvitationSent':
            state.invitations[String(p.id)] = clone(p);
            break;
        case 'InvitationResponded': {
            const inv = state.invitations[String(p.invitationId)];
            if (!inv || inv.status !== 'PENDING')
                throw new WorldError('REPLAY_ERROR', 'Cannot apply invitation response');
            inv.status = p.response;
            break;
        }
        case 'InvitationExpired': {
            const inv = state.invitations[String(p.invitationId)];
            if (!inv || inv.status !== 'PENDING')
                throw new WorldError('REPLAY_ERROR', 'Cannot expire invitation');
            inv.status = 'EXPIRED_UNANSWERED';
            break;
        }
        case 'InvitationUnplayed': {
            const inv = state.invitations[String(p.invitationId)];
            if (!inv || (inv.recipientId !== state.protagonistId && inv.senderId !== state.protagonistId) || inv.status !== 'ACCEPTED' || inv.meetingAt > state.simMinute)
                throw new WorldError('REPLAY_ERROR', 'Invalid unplayed invitation');
            inv.status = 'UNPLAYED';
            break;
        }
        case 'CommitmentUnplayed': {
            const obligation = state.obligations[String(p.obligationId)];
            if (!obligation || obligation.ownerId !== state.protagonistId || obligation.kind !== 'SOCIAL' ||
                obligation.status !== 'CONFIRMED' || obligation.endsAt > state.simMinute)
                throw new WorldError('REPLAY_ERROR', 'Invalid unplayed commitment');
            obligation.status = 'UNPLAYED';
            break;
        }
        case 'ShiftCompleted': {
            const obligation = state.obligations[String(p.obligationId)];
            if (!obligation || obligation.status !== 'CONFIRMED')
                throw new WorldError('REPLAY_ERROR', 'Cannot complete shift');
            obligation.status = 'COMPLETED';
            if (state.scheduler.enabled && state.scheduler.agents[obligation.ownerId])
                state.scheduler.agents[obligation.ownerId].shifts += 1;
            break;
        }
        case 'CommitmentMade':
            state.obligations[String(p.id)] = { ...p, kind: 'SOCIAL', status: 'CONFIRMED', origin: 'COMMITMENT' };
            break;
        case 'RelationshipEstablished':
            state.socialRelations.push({ kind: p.relation, a: String(p.a), b: String(p.b), since: Number(p.since) });
            break;
        case 'StatementMade':
            state.dialogue.push({ speakerId: String(p.speakerId), text: String(p.text) });
            break;
        case 'WorldTimeAdvanced':
            state.simMinute = Number(p.toMinute);
            break;
        case 'SchedulerInitialized': {
            if (state.scheduler.enabled)
                throw new WorldError('REPLAY_ERROR', 'Scheduler already active');
            state.scheduler = clone(p.scheduler);
            state.queue = clone(p.queue);
            state.rng.social = Number(p.rngSocial);
            break;
        }
        case 'VenueScenarioQueued': {
            if (!state.scheduler.enabled)
                throw new WorldError('REPLAY_ERROR', 'Cannot queue scenario without scheduler');
            state.queue = clone(p.queue);
            state.scheduler.nextTaskId = Number(p.nextTaskId);
            break;
        }
        case 'SchedulerStep': {
            if (!state.scheduler.enabled)
                throw new WorldError('REPLAY_ERROR', 'Scheduler not enabled');
            const nextTime = Number(p.at);
            if (!Number.isSafeInteger(nextTime) || nextTime < state.simMinute)
                throw new WorldError('REPLAY_ERROR', 'Invalid scheduler time');
            state.simMinute = nextTime;
            state.queue = clone(p.queue);
            state.scheduler.nextTaskId = Number(p.nextTaskId);
            state.scheduler.processedTasks += 1;
            state.scheduler.agents[String(p.personId)] = clone(p.agent);
            state.rng.social = Number(p.rngSocial);
            state.scheduler.reservations = clone(p.reservations);
            if (Array.isArray(p.workHelpProof) && p.workHelpProof.length) {
                state.scheduler.pendingWorkHelpProof = clone(p.workHelpProof);
                state.scheduler.lastWorkHelpStepEventId = event.eventId;
            }
            if (Array.isArray(p.workV3Proof) && p.workV3Proof.length) {
                state.scheduler.pendingWorkV3Proof = clone(p.workV3Proof);
            }
            if (Array.isArray(p.workV2Proof) && p.workV2Proof.length) {
                state.scheduler.pendingWorkV2Proof = clone(p.workV2Proof);
            }
            if (p.venueActionProof) {
                state.scheduler.pendingVenueAction = clone(p.venueActionProof);
                state.scheduler.lastVenueActionStepEventId = event.eventId;
            }
            if (p.contactPolicyDecision) {
                state.scheduler.lastContactChoice = { stepEventId: event.eventId, taskId: Number(p.taskId),
                    decision: clone(p.contactPolicyDecision) };
            }
            else if (state.scheduler.lastContactChoice) {
                delete state.scheduler.lastContactChoice;
            }
            if (p.practicalAssistOffer) {
                state.scheduler.pendingPracticalHelpStart = clone(p.practicalAssistOffer);
                state.scheduler.lastPracticalHelpStepEventId = event.eventId;
            }
            if (p.practicalAssistFinishProof) {
                state.scheduler.pendingPracticalHelpFinish = clone(p.practicalAssistFinishProof);
                state.scheduler.lastPracticalHelpStepEventId = event.eventId;
            }
            if (p.followUpProposal) {
                state.scheduler.pendingHelpFollowUp = clone(p.followUpProposal);
                state.scheduler.lastHelpFollowUpStepEventId = event.eventId;
            }
            if (p.counterAcceptanceId || Array.isArray(p.counterExpiryIds) && p.counterExpiryIds.length) {
                state.scheduler.lastNegotiationStepEventId = event.eventId;
                state.scheduler.lastNegotiationTaskId = Number(p.taskId);
            }
            if (p.autonomousHelpProposal) {
                state.scheduler.pendingAutonomousHelpRequest = clone(p.autonomousHelpProposal);
                state.scheduler.lastAutonomousHelpStepEventId = event.eventId;
            }
            if (p.helpMissedEvidence) {
                state.scheduler.pendingHelpMissedEvidence = clone(p.helpMissedEvidence);
                state.scheduler.lastHelpReviewStepEventId = event.eventId;
                state.scheduler.lastHelpReviewTaskId = Number(p.taskId);
            }
            if (p.supportFinishProof) {
                state.scheduler.pendingSupportFinish = clone(p.supportFinishProof);
                state.scheduler.lastSupportFinishStepEventId = event.eventId;
            }
            if (p.helpEvidence) {
                state.scheduler.pendingHelpEvidence = clone(p.helpEvidence);
                state.scheduler.lastHelpStepEventId = event.eventId;
                state.scheduler.lastHelpTaskId = Number(p.taskId);
            }
            if (p.choice && p.choice !== 'TICK') {
                state.scheduler.decisionLog.push({ personId: String(p.personId), at: nextTime, choice: String(p.choice) });
                // Bounded read-model; canonical history remains in the EventLog.
                if (state.scheduler.decisionLog.length > 100)
                    state.scheduler.decisionLog.shift();
            }
            break;
        }
        case 'SocialAutonomyEnabled':
            state.social.initiativeEnabled = true;
            break;
        case 'SocialEncountered': {
            const a = String(p.initiatorId), b = String(p.partnerId), at = Number(p.at);
            const pair = [a, b].sort().join(':');
            // Canonical trace plus stable cooldowns. Memory retrieval reads this event, not a fabricated transcript.
            state.cooldowns[`social:pair:${pair}`] = at + 360;
            state.cooldowns[`social:person:${a}`] = at + 360;
            state.cooldowns[`social:person:${b}`] = at + 360;
            recordEncounterAppraisals(state, event);
            recordEncounterLearning(state, event);
            for (const [from, to] of [[a, b], [b, a]]) {
                let r = state.relationships.find(x => x.fromId === from && x.toId === to);
                if (!r) {
                    r = { fromId: from, toId: to, familiarity: 0, sympathy: 0, trust: 0 };
                    state.relationships.push(r);
                }
                r.familiarity = Math.min(100, r.familiarity + 2);
                r.sympathy = Math.max(-100, Math.min(100, r.sympathy + portableEncounterSympathy(state, from, event.eventId)));
            }
            break;
        }
        case 'ShiftMissed': {
            const obligation = state.obligations[String(p.obligationId)];
            if (!obligation || obligation.status !== 'CONFIRMED')
                throw new WorldError('REPLAY_ERROR', 'Cannot miss shift');
            obligation.status = 'MISSED';
            break;
        }
        case 'RecurringShiftMissed': break;
        case 'RecurringShiftCompleted': {
            const agent = state.scheduler.agents[String(p.personId)];
            if (!agent)
                throw new WorldError('REPLAY_ERROR', 'Unknown agent for shift completion');
            agent.shifts += 1;
            break;
        }
        case 'KnowledgeRecorded': {
            const item = p.entry;
            if (state.social.knowledge[item.id])
                throw new WorldError('REPLAY_ERROR', 'Duplicate knowledge');
            if (p.claim) {
                const claim = p.claim;
                if (state.social.claims[claim.id])
                    throw new WorldError('REPLAY_ERROR', 'Duplicate claim');
                state.social.claims[claim.id] = clone(claim);
            }
            if (!state.social.claims[item.claimId])
                throw new WorldError('REPLAY_ERROR', 'Knowledge without claim');
            state.social.knowledge[item.id] = clone(item);
            break;
        }
        case 'HelpRequested': {
            const req = p.request;
            if (state.social.helpRequests[req.id])
                throw new WorldError('REPLAY_ERROR', 'Duplicate help request');
            state.social.helpRequests[req.id] = clone(req);
            break;
        }
        case 'HelpResponded': {
            const req = state.social.helpRequests[String(p.requestId)];
            if (!req || req.status !== 'PENDING')
                throw new WorldError('REPLAY_ERROR', 'Invalid help response');
            req.status = p.response;
            if (state.helpNegotiations && p.response === 'COUNTER' && state.people[req.senderId]?.kind === 'NPC' && state.people[req.recipientId]?.kind === 'NPC')
                req.counterResponseEventId = event.eventId;
            applyDirectRefusal(state, event);
            break;
        }
        case 'HelpExpired': {
            const req = state.social.helpRequests[String(p.requestId)];
            if (!req || req.status !== 'PENDING')
                throw new WorldError('REPLAY_ERROR', 'Invalid help expiry');
            req.status = 'EXPIRED_UNANSWERED';
            break;
        }
        case 'RelationshipAdjusted': {
            const r = state.relationships.find(x => x.fromId === p.fromId && x.toId === p.toId);
            if (!r)
                throw new WorldError('REPLAY_ERROR', 'Missing directed relationship');
            r.sympathy = Math.max(-100, Math.min(100, r.sympathy + Number(p.sympathyDelta)));
            r.trust = Math.max(-100, Math.min(100, r.trust + Number(p.trustDelta)));
            break;
        }
        case 'MandateIssued':
            state.mandates[String(p.id)] = clone(p);
            break;
        case 'MandateConsumed':
            state.mandates[String(p.id)].used += 1;
            break;
        case 'MandateRevoked':
            state.mandates[String(p.id)].revoked = true;
            break;
        default: throw new WorldError('UNSUPPORTED_EVENT', `Unknown event type ${event.type}`);
    }
    if (['SchedulerInitialized', 'SchedulerStep', 'VenueScenarioQueued'].includes(event.type))
        validateScheduler(state);
    applyIntelligenceEvent(state, event, current);
    state.version = event.seq;
    return state;
}
export function replay(events, base = null) {
    let state = base;
    for (const event of events)
        state = applyEvent(state, event);
    if (!state)
        throw new WorldError('REPLAY_ERROR', 'Missing initialization event');
    return state;
}
