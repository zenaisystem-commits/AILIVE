import { validateVenueActionsState, validateVenueActionEvent } from './venue-actions.js';
import { validateVenueCapabilitiesEvent, validateVenueRegistry, venueSupportsSocial } from './venue-capabilities.js';
import { WORK_HELP_COMMITMENT_EVENTS, validateWorkCommitmentEvent, validateWorkCommitmentState, planWorkCommitment, planWorkCommitmentClosures, workCommitmentChanges } from './work-help-commitments.js';
import { WORK_HELP_EVENTS, validateWorkHelpEvent, validateWorkHelpState, planWorkHelpRequest, planWorkHelpResponse, planWorkHelpExpirations, planWorkHelpLapses, workHelpChanges } from './work-help-requests.js';
import { WORK_V3_EVENTS, validateWorkV3Event, validateWorkV3State } from './work-orders-v3.js';
import { WORK_V2_EVENTS, validateWorkV2Event, validateWorkV2State } from './work-orders-v2.js';
import { HELP_IMPACT_EVENTS, validateHelpImpactEvent, validateHelpImpactState, expectedSupportFinish } from './help-impacts.js';
import { PRACTICAL_HELP_EVENTS, validatePracticalHelpEvent, validatePracticalHelpState, planPracticalHelp, expectedPracticalFinish } from './practical-job-help.js';
import { FOLLOW_UP_EVENTS, validateFollowUpEvent, validateFollowUpState, planHelpFollowUp } from './help-follow-ups.js';
import { NEGOTIATION_EVENTS, validateNegotiationEvent, validateNegotiationState, planCounterAcceptance, expiredCounterChanges } from './help-negotiations.js';
import { AUTONOMOUS_REQUEST_EVENTS, validateAutonomousRequestEvent, validateAutonomousRequestState, planAutonomousHelpRequest } from './autonomous-help-requests.js';
import { SOCIAL_NEED_EVENTS, assessSocialNeed, validateSocialNeedsEvent, validateSocialNeedsState } from './social-needs.js';
import { ACAS_SOCIAL_SELECTION_EVENTS, planAcasSocialSelection, validateAcasSocialSelectionEvent, validateAcasSocialSelectionState } from './acas-social-selection.js';
import { HELP_CONSEQUENCE_EVENTS, validateHelpConsequenceEvent, validateHelpConsequenceState, expectedMissedHelp } from './social-help-consequences.js';
import { SOCIAL_ACTION_EVENTS, validateSocialActionEvent, validateSocialActionState } from './social-action-evidence.js';
import { HELP_EVENTS, expectedHelpEvidence, validateHelpEvent, validateHelpState } from './social-help-fulfillment.js';
import { SOCIAL_REPORT_EVENTS, validateSocialReportEvent, validateSocialReportState } from './social-action-report.js';
import { INTELLIGENCE_EVENTS, validateIntelligenceEvent, validateIntelligenceState } from './intelligence.js';
import { chooseDirectHelpContact, validateContactHelpPolicyEvent, validateContactHelpPolicyState } from './contact-help-policy.js';
import { canonical } from './canonical.js';
import { WorldError } from './types.js';
import { validateSeed } from './seed.js';
import { prepare } from './commands.js';
import { hasCalendarConflict } from './social.js';
import { prepareCharacterInitialization, validateCharacterState } from './personality.js';
import { validatePortablePersonalityState } from './portable-personality.js';
import { validatePortableMemoryState } from './portable-memory.js';
import { prepareAppraisalEnable, validateAppraisalState } from './appraisal.js';
import { prepareLearningEnable, validateLearningState } from './learning.js';
import { GOAL_EVENT_TYPES, validateGoalEvent, validateGoalsState, GOALS_FOCUS } from './goals.js';
function requireValid(ok, message) {
    if (!ok)
        throw new WorldError('INVALID_EVENT', message);
}
const minute = (v) => Number.isSafeInteger(v) && Number(v) >= 0;
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const id = (v) => typeof v === 'string' && v.length > 0 && v.length <= 16000;
const priorities = { ARRIVE: 0, SHIFT_END: 1, JOB_FINISH: 1, SHIFT_PREP: 2, SHIFT_BEGIN: 3, RETURN_HOME: 4, VENUE_REQUEST: 4, HELP_PREP: 2, HELP_EXECUTE: 4, HELP_REVIEW: 4, SUPPORT_FINISH: 4, JOB_HELP_FINISH: 4, WORK_V2_FINISH: 1, WORK_V3_FINISH: 1, WORK_V3_DEADLINE: 2, WORK_HELP_REPLY: 4, WORK_HELP_CONFIRM: 4, WORK_HELP_CLOSE: 4, VENUE_ACTION_FINISH: 4, DECIDE: 5 };
/** Structural runtime checks; deterministic transition/bundle checks also run at archive boundaries. */
export function validateScheduler(state) {
    validateIntelligenceState(state);
    validateSocialActionState(state);
    validateHelpState(state);
    validateSocialReportState(state);
    validateCharacterState(state);
    validatePortablePersonalityState(state);
    validatePortableMemoryState(state);
    validateAppraisalState(state);
    validateLearningState(state);
    validateGoalsState(state);
    validateContactHelpPolicyState(state);
    validateAutonomousRequestState(state);
    validateSocialNeedsState(state);
    validateAcasSocialSelectionState(state);
    validateNegotiationState(state);
    validateFollowUpState(state);
    validateHelpConsequenceState(state);
    validateHelpImpactState(state);
    validatePracticalHelpState(state);
    validateWorkV2State(state);
    validateWorkV3State(state);
    validateWorkHelpState(state);
    validateWorkCommitmentState(state);
    validateVenueRegistry(state);
    validateVenueActionsState(state);
    const s = state.scheduler;
    requireValid(record(s) && typeof s.enabled === 'boolean' && Array.isArray(state.queue), 'Invalid scheduler');
    requireValid(minute(s.processedTasks) && minute(s.nextTaskId) && s.nextTaskId >= 1 && record(s.agents) && Array.isArray(s.reservations) && Array.isArray(s.decisionLog), 'Invalid scheduler counters');
    requireValid(s.needsInitializationVersion === undefined || s.needsInitializationVersion === 2, 'Invalid initial-needs contract version');
    if (!s.enabled) {
        requireValid(state.queue.length === 0 && Object.keys(s.agents).length === 0, 'Inactive scheduler has runtime work');
        return;
    }
    requireValid(Object.keys(s.agents).length === Object.keys(state.people).length, 'Missing agents');
    requireValid(minute(state.rng.social) && state.rng.social > 0 && state.rng.social <= 0xffffffff, 'Invalid scheduler RNG');
    if (s.lastContactChoice) {
        const x = s.lastContactChoice;
        requireValid(!!state.contactHelpPolicy && minute(x.taskId) && x.taskId > 0 &&
            x.stepEventId.startsWith(`${state.worldId}:`) &&
            Number.isSafeInteger(Number(x.stepEventId.slice(state.worldId.length + 1))) &&
            Number(x.stepEventId.slice(state.worldId.length + 1)) <= state.version + 1 &&
            ['DirectHelpContactChoiceV1', 'SocialHelpConsequenceChoiceV1'].includes(x.decision.model) &&
            x.decision.policyEventId === state.contactHelpPolicy.enabledByEventId &&
            state.people[x.decision.senderId]?.kind === 'NPC' && state.people[x.decision.recipientId]?.kind === 'NPC' &&
            state.people[x.decision.baselineRecipientId]?.kind === 'NPC' &&
            x.decision.recipientId !== x.decision.baselineRecipientId &&
            (x.decision.model === 'DirectHelpContactChoiceV1' ?
                x.decision.appliedPoints > 0 && x.decision.appliedPoints <= 12 :
                !!state.socialHelpConsequences && x.decision.appliedPoints >= -3 && x.decision.appliedPoints <= -1), 'Invalid persisted contact policy proof');
    }
    const ids = new Set();
    let previous;
    for (const t of state.queue) {
        requireValid(record(t) && Object.hasOwn(priorities, t.kind) && minute(t.id) && t.id >= 1 && t.id < s.nextTaskId && !ids.has(t.id), 'Invalid or duplicate task');
        ids.add(t.id);
        requireValid(minute(t.at) && t.at >= state.simMinute && t.priority === priorities[t.kind] && Object.hasOwn(s.agents, t.personId), 'Invalid task time/priority/agent');
        if (previous)
            requireValid(previous.at < t.at || previous.at === t.at && (previous.priority < t.priority || previous.priority === t.priority && previous.id < t.id), 'Unsorted scheduler queue');
        previous = t;
        const a = s.agents[t.personId];
        if (t.kind === 'DECIDE')
            requireValid(state.people[t.personId].kind === 'NPC', 'Avatar decision task');
        if (t.kind === 'HELP_PREP' || t.kind === 'HELP_EXECUTE' || t.kind === 'HELP_REVIEW')
            requireValid(!!state.socialHelpFulfillment &&
                id(t.requestId) && state.people[t.personId].kind === 'NPC' &&
                state.social.helpRequests[t.requestId]?.scheduledEventId &&
                (state.social.helpRequests[t.requestId].senderId === t.personId ||
                    state.social.helpRequests[t.requestId].recipientId === t.personId), 'Invalid help appointment task');
        if (t.kind === 'JOB_HELP_FINISH')
            requireValid(!!state.practicalJobHelp && id(t.jobId) && state.people[t.personId]?.kind === 'NPC' &&
                (state.practicalJobHelp.sessions[t.jobId]?.finishTaskId === t.id && state.practicalJobHelp.sessions[t.jobId]?.status === 'ACTIVE' ||
                    state.scheduler.pendingPracticalHelpStart?.finishTaskId === t.id && state.scheduler.pendingPracticalHelpStart?.jobId === t.jobId), 'Invalid practical assistance finish task');
        if (t.kind === 'SUPPORT_FINISH')
            requireValid(!!state.supportImpacts && id(t.requestId) &&
                state.supportImpacts.sessions[`case:${t.requestId}`]?.taskId === t.id &&
                state.supportImpacts.sessions[`case:${t.requestId}`]?.status === 'ACTIVE' &&
                state.people[t.personId]?.kind === 'NPC', 'Invalid support completion task');
        if (t.kind === 'VENUE_ACTION_FINISH') {
            const a = state.venueActions?.active[t.personId], pending = state.scheduler.pendingVenueAction;
            requireValid(!!state.venueRegistry &&
                (a?.finishTaskId === t.id && a.endsAt === t.at || pending?.phase === 'START' && pending.session.finishTaskId === t.id && pending.session.endsAt === t.at), 'Venue finish task needs a real action session');
        }
        if (t.kind === 'WORK_HELP_REPLY') {
            const found = Object.values(state.workHelpRequests?.byOrder ?? {}).some(r => r.id === t.requestId && r.helperId === t.personId);
            const upcoming = s.pendingWorkHelpProof?.some(x => x.type === 'WorkHelpRequestedV1' &&
                x.payload.request?.id === t.requestId &&
                x.payload.request?.helperId === t.personId);
            requireValid(!!state.workHelpRequests && id(t.requestId) && state.people[t.personId]?.kind === 'NPC' &&
                (found || upcoming), 'Work reply must reference an existing or just-committed NPC request');
        }
        if (t.kind === 'WORK_HELP_CONFIRM') {
            const known = Object.values(state.workHelpRequests?.byOrder ?? {}).some(r => r.id === t.requestId && r.ownerId === t.personId);
            const beingAccepted = s.pendingWorkHelpProof?.some(x => x.type === 'WorkHelpRespondedV1' &&
                x.payload.requestId === t.requestId && x.payload.response === 'WILLING');
            requireValid(!!state.workHelpCommitments && id(t.requestId) && state.people[t.personId]?.kind === 'NPC' &&
                (known || beingAccepted), 'Work confirmation must be initiated by the request owner');
        }
        if (t.kind === 'WORK_HELP_CLOSE') {
            const known = state.workHelpCommitments?.byRequest[t.requestId ?? ''];
            const beingConfirmed = s.pendingWorkHelpProof?.some(x => x.type === 'WorkHelpCommitmentConfirmedV1' &&
                x.payload.requestId === t.requestId);
            requireValid(!!state.workHelpCommitments && id(t.requestId) && state.people[t.personId]?.kind === 'NPC' &&
                ((known?.ownerId === t.personId && t.at === known.endsAt) || !!beingConfirmed), 'Work slot closure must belong to an actual reservation');
        }
        if (t.kind === 'WORK_V3_DEADLINE')
            requireValid(!!state.workProfilesV3 && id(t.jobId) &&
                state.people[t.personId]?.kind === 'NPC', 'Invalid V3 deadline task');
        if (t.kind === 'WORK_V3_FINISH')
            requireValid(!!state.workProfilesV3 && id(t.jobId) && minute(t.runStartedAt) &&
                state.people[t.personId]?.kind === 'NPC' && t.at > t.runStartedAt && t.at - t.runStartedAt <= 30, 'Invalid V3 work finish task');
        if (t.kind === 'WORK_V2_FINISH')
            requireValid(!!state.workOrdersV2 && id(t.jobId) && minute(t.runStartedAt) &&
                state.people[t.personId]?.kind === 'NPC' && t.at > t.runStartedAt && t.at - t.runStartedAt <= 40, 'Invalid V2 work finish task');
        if (t.kind === 'JOB_FINISH')
            requireValid(state.goalsJobs && GOALS_FOCUS.includes(t.personId) &&
                id(t.jobId) && minute(t.runStartedAt) && t.at >= t.runStartedAt && t.at - t.runStartedAt <= 20, 'Invalid job timer');
        if (t.kind === 'RETURN_HOME')
            requireValid(state.people[t.personId].kind === 'PLAYER', 'Invalid home routine');
        if (t.kind === 'ARRIVE')
            requireValid(a.transit && t.at === a.transit.arriveAt, 'Arrival without transit');
        if (t.kind.startsWith('SHIFT_')) {
            const o = t.obligationId && state.obligations[t.obligationId];
            requireValid(o && o.kind === 'SHIFT' && o.ownerId === t.personId && minute(t.day), 'Invalid shift task');
            const start = o.startsAt + t.day * 1440, end = o.endsAt + t.day * 1440;
            requireValid(minute(start) && minute(end), 'Unsafe recurring shift');
            if (t.kind === 'SHIFT_BEGIN')
                requireValid(t.at === start, 'Invalid shift start');
            if (t.kind === 'SHIFT_END')
                requireValid(t.at === end, 'Invalid shift end');
        }
        if (t.kind === 'VENUE_REQUEST')
            requireValid(state.people[t.personId].kind === 'NPC' && t.venueId && Object.hasOwn(state.locations, t.venueId) && minute(t.startsAt) && minute(t.endsAt) && t.at < t.startsAt && t.startsAt < t.endsAt, 'Invalid venue task');
    }
    for (const [personId, a] of Object.entries(s.agents)) {
        requireValid(record(a) && Object.hasOwn(state.people, personId) && a.personId === personId && Object.hasOwn(state.locations, a.locationId), 'Invalid agent identity/location');
        requireValid(['HOME', 'REST', 'WORK', 'LEISURE', 'WAIT', 'TRAVEL', ...(state.intelligence ? ['SLEEP', 'EAT', 'EXERCISE', 'ENTERTAINMENT', 'PROJECT'] : state.practicalJobHelp ? ['PROJECT'] : [])].includes(a.activity) && record(a.needs) && ['energy', 'social', 'stress'].every(k => minute(a.needs[k]) && a.needs[k] <= 100), 'Invalid agent activity/needs');
        requireValid([a.updatedAt, a.decisions, a.travels, a.shifts].every(minute) && a.updatedAt <= state.simMinute, 'Invalid agent counters');
        requireValid((a.activity === 'TRAVEL') === (a.transit !== null), 'Transit/activity mismatch');
        if (a.transit) {
            const t = a.transit;
            requireValid(minute(t.departAt) && minute(t.arriveAt) && t.departAt <= state.simMinute && t.arriveAt >= state.simMinute && t.departAt < t.arriveAt && t.fromId !== t.toId && t.fromId === a.locationId && Array.isArray(t.route) && t.route.length >= 2 && t.route[0] === t.fromId && t.route.at(-1) === t.toId, 'Invalid transit');
            requireValid(t.route.every((loc, i) => Object.hasOwn(state.locations, loc) && (i === 0 || state.locations[t.route[i - 1]].connections.includes(loc))), 'Invalid transit route');
            requireValid(state.queue.filter(q => q.personId === personId && q.kind === 'ARRIVE' && q.at === t.arriveAt).length === 1, 'Missing/duplicate arrival');
        }
        if (a.duty)
            requireValid(Object.hasOwn(state.obligations, a.duty.obligationId) && state.obligations[a.duty.obligationId].ownerId === personId && minute(a.duty.startsAt) && minute(a.duty.endsAt) && a.duty.startsAt < a.duty.endsAt, 'Invalid duty');
        if (state.people[personId].kind === 'NPC')
            requireValid(state.queue.some(q => q.personId === personId && (q.kind === 'DECIDE' || q.kind === 'ARRIVE')), 'NPC lost its continuation');
    }
    for (const o of Object.values(state.obligations).filter(o => o.kind === 'SHIFT' && o.origin === 'SEED'))
        requireValid(state.queue.filter(t => t.kind === 'SHIFT_END' && t.obligationId === o.id).length === 1, 'Missing/duplicate recurring shift end');
    requireValid(s.decisionLog.length <= 100 && s.decisionLog.every(d => record(d) && Object.hasOwn(state.people, d.personId) && minute(d.at) && d.at <= state.simMinute && typeof d.choice === 'string'), 'Invalid bounded decision log');
    for (const r of s.reservations)
        requireValid(record(r) && Object.hasOwn(state.people, r.personId) && Object.hasOwn(state.locations, r.locationId) && minute(r.startsAt) && minute(r.endsAt) && r.startsAt < r.endsAt, 'Invalid reservation');
}
/** Event payload validation is independent of transport checksums. No commands are executed here. */
export function validateEvent(state, e) {
    requireValid(record(e.payload) && ['PUBLIC', 'PRIVATE', 'INTERNAL'].includes(e.visibility) && (e.authorizationRef === null || id(e.authorizationRef)), 'Invalid event body');
    if (e.type === 'WorldInitialized') {
        const seed = e.payload.seed;
        validateSeed(seed);
        if (seed.characters !== undefined || seed.portablePersonalities !== undefined)
            requireValid(e.visibility === 'INTERNAL' && e.actorId === null && e.authorizationRef === null &&
                canonical(e.affectedIds) === canonical(seed.people.map((p) => p.id)), 'Character-bearing initial seed must remain an internal host event');
        return;
    }
    requireValid(state, 'Missing world');
    requireValid((e.actorId === null || Object.hasOwn(state.people, e.actorId)) && e.affectedIds.every(x => Object.hasOwn(state.people, x)), 'Unknown event actor/subject');
    const p = e.payload, person = (v) => typeof v === 'string' && Object.hasOwn(state.people, v), location = (v) => typeof v === 'string' && Object.hasOwn(state.locations, v);
    if (WORK_HELP_COMMITMENT_EVENTS.has(e.type)) {
        validateWorkCommitmentEvent(state, e);
        return;
    }
    if (WORK_HELP_EVENTS.has(e.type)) {
        validateWorkHelpEvent(state, e);
        return;
    }
    if (WORK_V3_EVENTS.has(e.type)) {
        validateWorkV3Event(state, e);
        return;
    }
    if (WORK_V2_EVENTS.has(e.type)) {
        validateWorkV2Event(state, e);
        return;
    }
    if (PRACTICAL_HELP_EVENTS.has(e.type)) {
        validatePracticalHelpEvent(state, e);
        return;
    }
    if (HELP_IMPACT_EVENTS.has(e.type)) {
        validateHelpImpactEvent(state, e);
        return;
    }
    if (FOLLOW_UP_EVENTS.has(e.type)) {
        validateFollowUpEvent(state, e);
        return;
    }
    if (NEGOTIATION_EVENTS.has(e.type)) {
        validateNegotiationEvent(state, e);
        return;
    }
    if (HELP_CONSEQUENCE_EVENTS.has(e.type)) {
        validateHelpConsequenceEvent(state, e);
        return;
    }
    if (SOCIAL_NEED_EVENTS.has(e.type)) {
        validateSocialNeedsEvent(state, e);
        return;
    }
    if (ACAS_SOCIAL_SELECTION_EVENTS.has(e.type)) {
        validateAcasSocialSelectionEvent(state, e);
        return;
    }
    if (AUTONOMOUS_REQUEST_EVENTS.has(e.type)) {
        validateAutonomousRequestEvent(state, e);
        return;
    }
    if (e.type === 'VenueCapabilitiesEnabledV1') {
        validateVenueCapabilitiesEvent(state, e);
        return;
    }
    if (e.type === 'VenueActionStartedV1' || e.type === 'VenueActionResolvedV1') {
        validateVenueActionEvent(state, e);
        return;
    }
    if (e.type === 'ContactHelpPolicyEnabledV1') {
        validateContactHelpPolicyEvent(state, e);
        return;
    }
    if (HELP_EVENTS.has(e.type)) {
        validateHelpEvent(state, e);
        return;
    }
    if (SOCIAL_ACTION_EVENTS.has(e.type)) {
        validateSocialActionEvent(state, e);
        return;
    }
    if (SOCIAL_REPORT_EVENTS.has(e.type)) {
        validateSocialReportEvent(state, e);
        return;
    }
    if (INTELLIGENCE_EVENTS.has(e.type)) {
        validateIntelligenceEvent(state, e);
        return;
    }
    if (GOAL_EVENT_TYPES.has(e.type)) {
        validateGoalEvent(state, e);
        return;
    }
    const actor = (v) => { requireValid(person(v) && e.actorId === v, 'Event actor cannot impersonate another person'); };
    const system = () => requireValid(e.actorId === null && e.authorizationRef === null, 'Expected host time/scheduler event');
    switch (e.type) {
        case 'HostTimeAdvanced':
            system();
            requireValid(e.visibility === 'INTERNAL' && p.schemaVersion === 1 && minute(p.fromMinute) &&
                minute(p.toMinute) && p.toMinute === state.simMinute && p.toMinute > p.fromMinute &&
                p.toMinute - p.fromMinute <= 4320 && Object.keys(p).sort().join('|') === 'fromMinute|schemaVersion|toMinute', 'Invalid trusted host advance receipt');
            break;
        case 'ExperienceLearningEnabled': {
            system();
            const planned = prepareLearningEnable(state);
            requireValid(e.visibility === 'INTERNAL' && canonical(p) === canonical(planned.payload) &&
                canonical(e.affectedIds) === canonical(planned.affectedIds), 'Invalid learning opt-in');
            break;
        }
        case 'AppraisalTrackingEnabled': {
            system();
            const planned = prepareAppraisalEnable(state);
            requireValid(e.visibility === 'INTERNAL' && canonical(p) === canonical(planned.payload) &&
                canonical(e.affectedIds) === canonical(planned.affectedIds), 'Invalid appraisal opt-in');
            break;
        }
        case 'CharacterFoundationInitialized': {
            system();
            requireValid(e.visibility === 'INTERNAL' && record(p.foundation), 'Character initialization must be internal');
            const planned = prepareCharacterInitialization(state, { generationSeed: p.foundation.generationSeed, generatorVersion: p.foundation.generatorVersion });
            requireValid(canonical(p) === canonical(planned.payload) && canonical(e.affectedIds) === canonical(planned.affectedIds), 'Invalid character initialization');
            break;
        }
        case 'SocialAutonomyEnabled':
            system();
            requireValid(state.scheduler.enabled && state.social.initiativeEnabled !== true && p.enabled === true, 'Invalid social autonomy enablement');
            break;
        case 'SocialEncountered': {
            actor(p.initiatorId);
            requireValid(state.scheduler.enabled && state.social.initiativeEnabled === true &&
                person(p.partnerId) && p.partnerId !== p.initiatorId &&
                state.people[p.initiatorId].kind === 'NPC' && state.people[p.partnerId].kind === 'NPC' &&
                p.kind === 'SMALL_TALK' && p.at === state.simMinute && Number.isSafeInteger(p.at + 360) && venueSupportsSocial(state, p.locationId, p.at) &&
                canonical(e.affectedIds) === canonical([p.initiatorId, p.partnerId]) && e.authorizationRef === null, 'Invalid encounter identities or provenance');
            const a = state.scheduler.agents[p.initiatorId], b = state.scheduler.agents[p.partnerId];
            const pair = [p.initiatorId, p.partnerId].sort().join(':');
            requireValid(a && b && a.locationId === p.locationId && b.locationId === p.locationId &&
                a.transit === null && b.transit === null && a.activity === 'LEISURE' && ['LEISURE', 'WAIT'].includes(b.activity) &&
                !a.duty && !b.duty &&
                (state.cooldowns[`social:pair:${pair}`] ?? 0) <= p.at &&
                (state.cooldowns[`social:person:${p.initiatorId}`] ?? 0) <= p.at &&
                (state.cooldowns[`social:person:${p.partnerId}`] ?? 0) <= p.at, 'Encounter requires available co-located NPCs outside cooldown');
            break;
        }
        case 'StatementMade':
            actor(p.speakerId);
            requireValid(typeof p.text === 'string' && p.text.trim() && p.text.length <= 200, 'Invalid statement');
            break;
        case 'RelationshipEstablished': throw new WorldError('CONSENT_REQUIRED', 'Mutual relationship protocol is not implemented');
        case 'CommitmentMade':
            actor(p.ownerId);
            requireValid(id(p.id) && !state.obligations[p.id] && location(p.locationId) && minute(p.startsAt) && minute(p.endsAt) && p.startsAt >= state.simMinute && p.startsAt < p.endsAt, 'Invalid commitment payload');
            requireValid(!hasCalendarConflict(state, p.ownerId, p.startsAt, p.endsAt), 'Commitment conflicts with confirmed calendar');
            break;
        case 'InvitationSent':
            actor(p.senderId);
            requireValid(id(p.id) && !state.invitations[p.id] && person(p.recipientId) && p.senderId !== p.recipientId && location(p.locationId) && p.status === 'PENDING' && minute(p.meetingAt) && p.meetingAt < Number.MAX_SAFE_INTEGER && minute(p.expiresAt) && p.expiresAt > state.simMinute && p.meetingAt >= p.expiresAt && typeof p.text === 'string' && p.text.trim() && p.text.length <= 200, 'Invalid invitation payload');
            break;
        case 'InvitationResponded': {
            const inv = state.invitations[p.invitationId];
            requireValid(inv && inv.status === 'PENDING' && state.simMinute < inv.expiresAt && ['ACCEPTED', 'DECLINED'].includes(p.response), 'Invalid invitation response');
            actor(inv.recipientId);
            if (p.response === 'ACCEPTED')
                requireValid(![inv.senderId, inv.recipientId].some(who => hasCalendarConflict(state, who, inv.meetingAt, inv.meetingAt + 1, undefined, inv.id)), 'Accepted invitation conflicts with calendar');
            break;
        }
        case 'InvitationExpired': {
            system();
            const inv = state.invitations[p.invitationId];
            requireValid(inv && inv.status === 'PENDING' && inv.expiresAt <= state.simMinute, 'Premature invitation expiry');
            break;
        }
        case 'InvitationUnplayed':
            system();
            break;
        case 'CommitmentUnplayed':
            system();
            break;
        case 'WorldTimeAdvanced':
            system();
            requireValid(minute(p.toMinute) && p.toMinute > state.simMinute && (!state.scheduler.enabled || !state.queue[0] || state.queue[0].at > p.toMinute), 'Clock would rewind or skip scheduled work');
            break;
        case 'SchedulerInitialized':
            system();
            requireValid(!state.scheduler.enabled && record(p.scheduler) && Array.isArray(p.queue) && minute(p.rngSocial) && p.rngSocial > 0 && p.rngSocial <= 0xffffffff, 'Invalid scheduler initialization');
            break;
        case 'VenueScenarioQueued':
            system();
            requireValid(state.scheduler.enabled && Array.isArray(p.queue) && minute(p.nextTaskId) && p.nextTaskId > state.scheduler.nextTaskId, 'Invalid venue queue');
            break;
        case 'SchedulerStep':
            system();
            requireValid(state.scheduler.enabled && state.queue[0] && p.taskId === state.queue[0].id && p.at === state.queue[0].at && p.kind === state.queue[0].kind && p.personId === state.queue[0].personId && Array.isArray(p.queue) && record(p.agent) && minute(p.nextTaskId) && p.nextTaskId >= state.scheduler.nextTaskId, 'Invalid scheduler transition');
            {
                const workHelpRequest = p.kind === 'DECIDE' && state.workHelpRequests
                    ? planWorkHelpRequest(state, p.agent, p.at, p.taskId) : null;
                const workHelpResponse = p.kind === 'WORK_HELP_REPLY' && state.workHelpRequests
                    ? planWorkHelpResponse(state, p.agent, p.at, p.taskId, state.queue[0].requestId) : null;
                const workHelpExpirations = state.workHelpRequests ? planWorkHelpExpirations(state, p.at, p.taskId) : [];
                const workHelpLapses = state.workHelpRequests ? planWorkHelpLapses(state, p.at, p.taskId) : [];
                const reservation = p.kind === 'WORK_HELP_CONFIRM' && state.workHelpCommitments
                    ? planWorkCommitment(state, p.agent, p.at, p.taskId, state.queue[0].requestId) : null;
                const releases = state.workHelpCommitments ? planWorkCommitmentClosures(state, p.at, p.taskId) : [];
                const workHelpExpected = [...workHelpChanges(state, p.at, workHelpRequest, workHelpResponse, workHelpExpirations, workHelpLapses),
                    ...workCommitmentChanges(state, reservation, releases)];
                requireValid(canonical(p.workHelpProof ?? []) === canonical(workHelpExpected.map(c => ({ type: c.type,
                    actorId: c.actorId, affectedIds: c.affectedIds, visibility: c.visibility, payload: c.payload }))), 'Work-help decisions require exact scheduler proof');
                requireValid(p.workV3Proof === undefined || state.workProfilesV3 && Array.isArray(p.workV3Proof) &&
                    p.workV3Proof.length > 0 && p.workV3Proof.length <= 2, 'Unexpected V3 work proof');
                requireValid(p.workV2Proof === undefined || state.workOrdersV2 && Array.isArray(p.workV2Proof) &&
                    p.workV2Proof.length > 0 && p.workV2Proof.length <= 2, 'Unexpected V2 work proof');
                const counterChoice = state.helpNegotiations && p.kind === 'DECIDE'
                    ? planCounterAcceptance(state, p.personId, p.at) : null;
                const expiredCounters = state.helpNegotiations && p.kind === 'DECIDE' && !counterChoice
                    ? expiredCounterChanges(state, p.personId, p.at, p.taskId).slice(0, 1) : [];
                requireValid((p.counterAcceptanceId ?? null) === (counterChoice?.originalRequestId ?? null) &&
                    canonical(p.counterExpiryIds ?? []) === canonical(expiredCounters.map(x => x.payload.originalRequestId)), 'Negotiation proof does not match live scheduler choice');
                const expectedNeed = state.socialNeedsRouter && p.kind === 'DECIDE'
                    ? assessSocialNeed(state, p.agent) : null;
                requireValid(canonical(p.socialNeedAssessment ?? null) === canonical(expectedNeed), 'Social need assessment must match the modeled NPC needs');
                const expectedAcas = state.acasSocialSelection && p.kind === 'DECIDE'
                    ? planAcasSocialSelection(state, p.agent, p.at) : null;
                requireValid(canonical(p.acasSocialSelection ?? null) === canonical(expectedAcas), 'ACAS-3 selection proof must match verified scheduler actor and utility ranking');
                const expectedFollowUp = state.helpFollowUps && p.kind === 'DECIDE'
                    ? planHelpFollowUp(state, p.agent, p.at, p.taskId) : null;
                requireValid(canonical(p.followUpProposal ?? null) === canonical(expectedFollowUp), 'Follow-up must be justified by a prior missed help and a new NPC decision');
                const expectedAutonomousHelp = state.autonomousHelpRequests && p.kind === 'DECIDE' && !expectedFollowUp
                    ? planAutonomousHelpRequest(state, p.agent, p.at, p.taskId) : null;
                requireValid(canonical(p.autonomousHelpProposal ?? null) === canonical(expectedAutonomousHelp), 'Scheduler autonomous help proposal is not justified by modeled needs');
                const expectedContactChoice = state.contactHelpPolicy && state.people[p.personId]?.kind === 'NPC'
                    ? chooseDirectHelpContact(state, p.agent, p.at) : null;
                requireValid(canonical(p.contactPolicyDecision ?? null) === canonical(expectedContactChoice), 'Scheduler contact policy proof differs from verified first-hand experience');
                const offer = state.practicalJobHelp && p.kind === 'DECIDE' ? planPracticalHelp(state, { ...state.scheduler.agents[p.personId], needs: p.agent.needs }, p.at, p.taskId) : null;
                const expectedOffer = p.choice === 'JOB_ASSIST_START' && offer ? { ...offer, finishTaskId: state.scheduler.nextTaskId } : null;
                requireValid(canonical(p.practicalAssistOffer ?? null) === canonical(expectedOffer), 'Voluntary job assistance must match a real available NPC and running job');
                if (state.queue[0].kind === 'JOB_HELP_FINISH') {
                    requireValid(canonical(p.practicalAssistFinishProof ?? null) === canonical(expectedPracticalFinish(state, state.queue[0])), 'Practical help finish proof must match the task and live job');
                }
                else
                    requireValid(p.practicalAssistFinishProof === undefined, 'Unexpected practical help finish');
                if (state.queue[0].kind === 'SUPPORT_FINISH') {
                    requireValid(canonical(p.supportFinishProof ?? null) === canonical(expectedSupportFinish(state, state.queue[0])), 'Support finishing proof differs from participant availability');
                }
                else
                    requireValid(p.supportFinishProof === undefined, 'Support completion proof on unrelated task');
                if (state.queue[0].kind === 'HELP_REVIEW') {
                    requireValid(canonical(p.helpMissedEvidence ?? null) === canonical(expectedMissedHelp(state, state.queue[0])), 'Help terminal outcome differs from validated appointment and participants');
                }
                else
                    requireValid(p.helpMissedEvidence === undefined, 'Help terminal evidence on unrelated task');
                if (state.queue[0].kind === 'HELP_EXECUTE') {
                    const expected = expectedHelpEvidence(state, state.queue[0]);
                    requireValid(canonical(p.helpEvidence ?? null) === canonical(expected), 'Scheduler help evidence differs from actual joint availability');
                }
                else
                    requireValid(p.helpEvidence === undefined, 'Help evidence on unrelated task');
                const survivors = state.queue.slice(1);
                const incoming = new Map(p.queue.map((t) => [t.id, t]));
                requireValid(survivors.every(t => incoming.has(t.id) && canonical(incoming.get(t.id)) === canonical(t)), 'Scheduler lost queued work');
                const oldIds = new Set(survivors.map(t => t.id));
                requireValid(p.queue.every((t) => oldIds.has(t.id) || t.id >= state.scheduler.nextTaskId && t.id < p.nextTaskId), 'Scheduler reused an allocated task ID');
            }
            break;
        case 'ShiftCompleted':
        case 'ShiftMissed': {
            const o = state.obligations[p.obligationId];
            requireValid(o && o.kind === 'SHIFT' && o.status === 'CONFIRMED' && o.endsAt <= state.simMinute, 'Invalid shift outcome');
            actor(o.ownerId);
            break;
        }
        case 'RecurringShiftCompleted':
        case 'RecurringShiftMissed': {
            const o = state.obligations[p.obligationId];
            requireValid(o && o.kind === 'SHIFT' && o.origin === 'SEED' && p.personId === o.ownerId && minute(p.day) && o.endsAt + p.day * 1440 <= state.simMinute, 'Invalid recurring outcome');
            actor(o.ownerId);
            break;
        }
        case 'HelpRequested': {
            const r = p.request;
            requireValid(record(r), 'Invalid help request');
            actor(r.senderId);
            requireValid(id(r.id) && !state.social.helpRequests[r.id] && person(r.recipientId) && r.senderId !== r.recipientId && location(r.locationId) && r.status === 'PENDING' && [r.startsAt, r.endsAt, r.expiresAt].every(minute) && r.expiresAt > state.simMinute && r.expiresAt <= r.startsAt && r.startsAt < r.endsAt, 'Invalid help interval');
            break;
        }
        case 'HelpResponded': {
            const r = state.social.helpRequests[p.requestId];
            requireValid(r && r.status === 'PENDING' && state.simMinute < r.expiresAt && ['ACCEPTED', 'DECLINED', 'COUNTER'].includes(p.response), 'Invalid help response');
            actor(r.recipientId);
            break;
        }
        case 'HelpExpired': {
            system();
            const r = state.social.helpRequests[p.requestId];
            requireValid(r && r.status === 'PENDING' && r.expiresAt <= state.simMinute, 'Premature help expiry');
            break;
        }
        case 'RelationshipAdjusted':
            requireValid(person(p.fromId) && p.fromId !== state.protagonistId && person(p.toId) && p.fromId !== p.toId && e.actorId === p.toId && Number.isSafeInteger(p.sympathyDelta) && Number.isSafeInteger(p.trustDelta) && Math.abs(p.sympathyDelta) <= 2 && Math.abs(p.trustDelta) <= 2 && id(p.evidenceId), 'Invalid directed relationship effect');
            break;
        case 'KnowledgeRecorded': {
            const k = p.entry;
            requireValid(record(k) && id(k.id) && person(k.holderId) && person(k.sourcePersonId) && id(k.claimId) && id(k.rootEvidenceId) && minute(k.receivedAt) && k.receivedAt <= state.simMinute && minute(k.confidence) && k.confidence <= 100 && Array.isArray(k.chain) && k.chain.length >= 1 && k.chain.length <= 8 && new Set(k.chain).size === k.chain.length && k.chain.every(person) && k.chain.at(-1) === k.holderId, 'Invalid knowledge');
            if (k.mode === 'SELF_REPORT') {
                actor(k.holderId);
                requireValid(k.sourceKnowledgeId === null && k.sourcePersonId === k.holderId && k.chain.length === 1, 'Invalid self report');
            }
            else {
                const source = state.social.knowledge[k.sourceKnowledgeId];
                requireValid(source, 'Missing knowledge source');
                if (k.mode === 'INTERPRETATION') {
                    actor(k.holderId);
                    requireValid(source.holderId === k.holderId && p.claim?.kind === 'INTERPRETATION', 'Interpretation without own source');
                }
                else {
                    actor(k.sourcePersonId);
                    requireValid(k.mode === 'HEARD' && source.holderId === e.actorId && source.claimId === k.claimId && canonical(k.chain) === canonical([...source.chain, k.holderId]), 'Invalid knowledge transmission');
                }
            }
            if (p.claim) {
                const c = p.claim;
                requireValid(record(c) && c.id === k.claimId && person(c.subjectId) && c.authoredBy === e.actorId && minute(c.createdAt) && c.createdAt <= state.simMinute, 'Invalid social claim');
                if (c.kind === 'SHIFT_REPORT') {
                    const o = state.obligations[c.obligationId];
                    requireValid(o && o.ownerId === c.authoredBy && o.kind === 'SHIFT' && c.evidenceId === `seed:obligation:${o.id}`, 'Unfounded shift report');
                }
                else
                    requireValid(c.kind === 'INTERPRETATION' && ['AVOIDING_MEETING', 'BUSY', 'UNCERTAIN'].includes(c.tag) && state.social.knowledge[c.evidenceId]?.holderId === e.actorId, 'Unfounded interpretation');
            }
            break;
        }
        case 'MandateIssued': {
            actor(state.protagonistId);
            requireValid(id(p.id) && !state.mandates[p.id] && p.actorId === state.protagonistId && minute(p.expiresAt) && p.expiresAt > state.simMinute && p.used === 0 && p.maxUses === 1 && p.revoked === false && typeof p.scopeKey === 'string', 'Invalid mandate');
            let action;
            try {
                action = JSON.parse(p.scopeKey);
            }
            catch {
                throw new WorldError('INVALID_EVENT', 'Invalid mandate scope');
            }
            requireValid(action.actorId === state.protagonistId && action.type !== 'BATCH' && canonical(action) === p.scopeKey && prepare(state, action).protectedChanges.length > 0, 'Invalid mandate scope');
            break;
        }
        case 'MandateConsumed': {
            systemMandate();
            const m = state.mandates[p.id];
            requireValid(m && !m.revoked && m.used < m.maxUses && state.simMinute < m.expiresAt, 'Invalid mandate consumption');
            break;
        }
        case 'MandateRevoked':
            actor(state.protagonistId);
            requireValid(state.mandates[p.id] && !state.mandates[p.id].revoked && e.authorizationRef === null, 'Invalid mandate revocation');
            break;
        default: throw new WorldError('UNSUPPORTED_EVENT', `Unknown event type ${e.type}`);
    }
    function systemMandate() { requireValid(e.actorId === null && e.authorizationRef === p.id, 'Mandate consumption must reference its authorization'); }
    if (e.authorizationRef !== null) {
        const m = state.mandates[e.authorizationRef];
        requireValid(m && !m.revoked && m.used < m.maxUses && state.simMinute < m.expiresAt, 'Invalid event authorization');
    }
}
