/** j.1c.0/.1 – an opt-in, evidenced, timed support action.
 * Appointment attendance, structured support and a modeled need effect are distinct facts.
 */
import { canonical, clone } from './canonical.js';
import { hasCalendarConflict } from './social.js';
import { isSleepingTime } from './daily-life.js';
import { WorldError } from './types.js';
export const HELP_IMPACT_EVENTS = new Set(['SocialSupportImpactsEnabledV1', 'HelpCaseOpenedV1',
    'SupportInteractionStartedV1', 'SupportInteractionCompletedV1', 'HelpImpactAppliedV1',
    'SocialSupportOutcomesEnabledV1', 'SupportOutcomeAppliedV1']);
export const SUPPORT_MINUTES = 10;
const same = (a, b) => canonical(a) === canonical(b);
function valid(v, msg) { if (!v)
    throw new WorldError('INVALID_HELP_IMPACT', msg); }
const number = (v) => Number.isSafeInteger(v) && v >= 0;
const scheduleOrder = (a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id;
export function prepareSupportImpactsEnable(s) {
    valid(!!s.scheduler.enabled && !!s.intelligence && !!s.socialNeedsRouter &&
        !!s.autonomousHelpRequests && !!s.socialHelpFulfillment && !s.supportImpacts, 'Support impacts require active autonomous help, modeled needs and a new host opt-in');
    return { type: 'SocialSupportImpactsEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, model: 'TimedEmotionalSupportV1', durationMinutes: SUPPORT_MINUTES, scope: 'NEW_AUTONOMOUS_STRESS_REQUESTS_ONLY' } };
}
/** Opt-in independent of the existing j.1c.1 stress impact contract. Existing sessions
 * retain the exact effect model they captured at start, even if enabled mid-session. */
export function prepareSupportOutcomesEnable(s) {
    valid(!!s.supportImpacts && !s.supportImpacts.outcomeEnabledByEventId, 'Resource-sensitive outcomes require an existing timed-support opt-in');
    return { type: 'SocialSupportOutcomesEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, model: 'ResourceSensitiveSupportV1', scope: 'FUTURE_SUPPORT_SESSIONS_ONLY',
            qualities: ['RELIEF', 'NO_MEASURABLE_RELIEF', 'TAXING'], cost: 'CAPPED_HELPER_ENERGY' } };
}
/** A deterministic, deliberately modest heuristic. Quality is a modeled result,
 * NOT a claim about what either NPC said, meant or emotionally experienced. */
export function evaluateSupportOutcome(recipientStress, performerEnergy, performerStress) {
    for (const n of [recipientStress, performerEnergy, performerStress])
        valid(Number.isSafeInteger(n) && n >= 0 && n <= 100, 'Invalid modeled need');
    const performerEnergyDelta = performerEnergy === 0 ? 0 : -Math.min(3, performerEnergy);
    if (recipientStress < 10)
        return { quality: 'NO_MEASURABLE_RELIEF', reason: 'NO_IMMEDIATE_NEED',
            recipientStressDelta: 0, performerEnergyDelta };
    if (performerEnergy < 25 || performerStress >= 85)
        return { quality: 'TAXING', reason: 'OVEREXTENDED',
            recipientStressDelta: Math.min(2, 100 - recipientStress), performerEnergyDelta };
    if (performerEnergy < 60 || performerStress >= 70)
        return { quality: 'NO_MEASURABLE_RELIEF', reason: 'LIMITED_RESOURCES',
            recipientStressDelta: 0, performerEnergyDelta };
    return { quality: 'RELIEF', reason: 'AVAILABLE_AND_RESOURCED',
        recipientStressDelta: recipientStress === 0 ? 0 : -Math.min(6, Math.floor(recipientStress / 10)), performerEnergyDelta };
}
/** Always opened immediately after a genuinely autonomous, new request. */
export function prepareHelpCaseOpen(s, requestId) {
    const r = s.social.helpRequests[requestId], ev = r?.needEvidence;
    if (!s.supportImpacts || !r || !ev || s.supportImpacts.cases[`case:${requestId}`] ||
        ev.sourceEventId !== `${s.worldId}:${s.version}` || ev.model !== 'StressOverloadHelpRequestV1' ||
        ev.observedStress < 43 || r.status !== 'PENDING')
        return null;
    const entry = { contractVersion: 1, caseId: `case:${requestId}`, requestId, requestEventId: ev.sourceEventId,
        ownerId: r.senderId, kind: 'EMOTIONAL_SUPPORT', needKey: 'stress', observedAt: ev.observedAt,
        observedStress: ev.observedStress, status: 'OPEN' };
    return { type: 'HelpCaseOpenedV1', actorId: r.senderId, affectedIds: [r.senderId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, entry } };
}
/** The E1 proof is a prerequisite, not proof of a conversation. */
export function prepareSupportStart(s, requestId) {
    const c = s.supportImpacts?.cases[`case:${requestId}`], r = s.social.helpRequests[requestId];
    if (!c || c.status !== 'OPEN' || !r || r.status !== 'FULFILLED' || r.fulfilledEventId !== `${s.worldId}:${s.version}` ||
        s.simMinute + SUPPORT_MINUTES > r.endsAt || s.simMinute + SUPPORT_MINUTES > Number.MAX_SAFE_INTEGER)
        return null;
    for (const id of [r.senderId, r.recipientId]) {
        const a = s.scheduler.agents[id];
        if (!a || a.locationId !== r.locationId || a.transit || a.duty ||
            hasCalendarConflict(s, id, s.simMinute, s.simMinute + SUPPORT_MINUTES, `help:${requestId}`) ||
            (s.intelligence?.config.identities.some(x => x.personId === id) &&
                (isSleepingTime(s, id, s.simMinute) || isSleepingTime(s, id, s.simMinute + SUPPORT_MINUTES - 1))))
            return null;
    }
    const taskId = s.scheduler.nextTaskId;
    const session = { contractVersion: 1, caseId: c.caseId, requestId, fulfillmentEventId: r.fulfilledEventId,
        startedAt: s.simMinute, endsAt: s.simMinute + SUPPORT_MINUTES, locationId: r.locationId,
        recipientId: r.senderId, performerId: r.recipientId, taskId, status: 'ACTIVE',
        ...(s.supportImpacts?.outcomeEnabledByEventId ? { outcomeModel: 'ResourceSensitiveSupportV1' } : {}) };
    const queue = clone(s.queue);
    queue.push({ id: taskId, at: session.endsAt, priority: 4, kind: 'SUPPORT_FINISH', personId: r.senderId, requestId });
    queue.sort(scheduleOrder);
    return { type: 'SupportInteractionStartedV1', actorId: r.recipientId, affectedIds: [r.recipientId, r.senderId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, session, queue, nextTaskId: taskId + 1 } };
}
export function ongoingSession(s, id, at) {
    return Object.values(s.supportImpacts?.sessions ?? {}).find(x => x.status === 'ACTIVE' &&
        at >= x.startedAt && at < x.endsAt && (x.recipientId === id || x.performerId === id)) ?? null;
}
export function expectedSupportFinish(s, t) {
    if (t.kind !== 'SUPPORT_FINISH' || !t.requestId)
        return null;
    const x = s.supportImpacts?.sessions[`case:${t.requestId}`];
    if (!x || x.status !== 'ACTIVE' || x.taskId !== t.id || x.endsAt !== t.at || t.personId !== x.recipientId)
        return null;
    const completed = [x.recipientId, x.performerId].every(id => {
        const a = s.scheduler.agents[id];
        return a && a.locationId === x.locationId && !a.transit && !a.duty &&
            !['WORK', 'SLEEP', 'TRAVEL'].includes(a.activity) &&
            !hasCalendarConflict(s, id, x.startedAt, x.endsAt, `help:${x.requestId}`) &&
            !(s.intelligence?.config.identities.some(y => y.personId === id) && isSleepingTime(s, id, x.endsAt - 1));
    });
    const c = s.supportImpacts.cases[x.caseId];
    return { contractVersion: 1, caseId: x.caseId, taskId: t.id, at: t.at, completed,
        reason: completed ? 'COLOCATED' : 'INTERRUPTED', startEventId: c.startEventId };
}
export function supportCompleteChange(s, proof) {
    const session = s.supportImpacts.sessions[proof.caseId];
    return { type: 'SupportInteractionCompletedV1', actorId: session.performerId,
        affectedIds: [session.performerId, session.recipientId], visibility: 'PRIVATE',
        payload: { ...proof, sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } };
}
export function prepareHelpImpact(s, caseId) {
    const c = s.supportImpacts?.cases[caseId], x = s.supportImpacts?.sessions[caseId];
    if (!c || !x || x.outcomeModel || x.status !== 'COMPLETED' || c.impactEventId ||
        x.completionEventId !== `${s.worldId}:${s.version}`)
        return null;
    const a = s.scheduler.agents[x.recipientId];
    const before = a.needs.stress;
    const delta = -Math.min(6, Math.floor(before / 10));
    const after = Math.max(0, before + delta);
    return { type: 'HelpImpactAppliedV1', actorId: x.recipientId, affectedIds: [x.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, model: 'TimedEmotionalSupportV1', caseId, needKey: 'stress',
            sourceCompletionEventId: x.completionEventId, before, delta, after } };
}
/** The performed action and its costs are one atomic, replayable effect.
 * Nothing is written if the verified ten-minute interaction was interrupted. */
export function prepareSupportOutcome(s, caseId) {
    const c = s.supportImpacts?.cases[caseId], x = s.supportImpacts?.sessions[caseId];
    if (!c || !x || x.outcomeModel !== 'ResourceSensitiveSupportV1' || !s.supportImpacts?.outcomeEnabledByEventId ||
        x.status !== 'COMPLETED' || c.impactEventId || x.completionEventId !== `${s.worldId}:${s.version}`)
        return null;
    const recipient = s.scheduler.agents[x.recipientId], performer = s.scheduler.agents[x.performerId];
    if (!recipient || !performer || recipient.personId === performer.personId)
        return null;
    const rs = recipient.needs.stress, pe = performer.needs.energy, ps = performer.needs.stress;
    const assessment = evaluateSupportOutcome(rs, pe, ps);
    return { type: 'SupportOutcomeAppliedV1', actorId: x.performerId,
        affectedIds: [x.performerId, x.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, model: 'ResourceSensitiveSupportV1', caseId,
            sourceCompletionEventId: x.completionEventId, sessionStartEventId: c.startEventId,
            durationMinutes: SUPPORT_MINUTES, ...assessment,
            recipientStressBefore: rs, recipientStressAfter: rs + assessment.recipientStressDelta,
            performerEnergyBefore: pe, performerEnergyAfter: pe + assessment.performerEnergyDelta,
            performerStressObserved: ps } };
}
export function validateHelpImpactEvent(s, e) {
    valid(e.authorizationRef === null, 'Support cannot be delegated or player-authored');
    if (e.type === 'SocialSupportImpactsEnabledV1') {
        const p = prepareSupportImpactsEnable(s);
        valid(e.actorId === null && e.visibility === 'INTERNAL' && e.causationId === 'support-impacts-enable-v1' &&
            same(e.affectedIds, p.affectedIds) && same(e.payload, p.payload), 'Invalid host opt-in');
        return;
    }
    if (e.type === 'SocialSupportOutcomesEnabledV1') {
        const p = prepareSupportOutcomesEnable(s);
        valid(e.actorId === null && e.visibility === 'INTERNAL' && e.causationId === 'support-outcomes-enable-v1' &&
            same(e.affectedIds, p.affectedIds) && same(e.payload, p.payload), 'Invalid support outcomes opt-in');
        return;
    }
    if (e.type === 'HelpCaseOpenedV1') {
        const caseId = e.payload.entry?.caseId;
        const expected = typeof caseId === 'string' && caseId.startsWith('case:') ? prepareHelpCaseOpen(s, caseId.slice(5)) : null;
        valid(!!expected && e.causationId === `scheduler-task-${caseId.slice('case:help-auto-'.length)}` && e.actorId === expected.actorId &&
            e.visibility === expected.visibility && same(e.affectedIds, expected.affectedIds) && same(e.payload, expected.payload), 'Case must directly follow a verified autonomous request');
        return;
    }
    if (e.type === 'SupportInteractionStartedV1') {
        const session = e.payload.session;
        const expected = prepareSupportStart(s, session?.requestId);
        valid(!!expected && e.causationId.startsWith('scheduler-task-') && e.actorId === expected.actorId &&
            e.visibility === expected.visibility && same(e.affectedIds, expected.affectedIds) && same(e.payload, expected.payload), 'Support must start immediately after same-bundle proven E1 fulfillment');
        return;
    }
    if (e.type === 'SupportInteractionCompletedV1') {
        const proof = s.scheduler.pendingSupportFinish;
        const x = proof && s.supportImpacts?.sessions[proof.caseId];
        valid(!!proof && !!x && e.simMinute === proof.at && s.scheduler.lastSupportFinishStepEventId === `${s.worldId}:${s.version}` &&
            e.causationId === `scheduler-task-${proof.taskId}` &&
            e.actorId === x.performerId && e.visibility === 'PRIVATE' &&
            same(e.affectedIds, [x.performerId, x.recipientId]) &&
            same(e.payload, { ...proof, sourceSchedulerStepEventId: `${s.worldId}:${s.version}` }) &&
            same(expectedSupportFinish(s, { id: proof.taskId, at: proof.at, personId: x.recipientId,
                kind: 'SUPPORT_FINISH', priority: 4, requestId: x.requestId }), proof), 'Support completion requires a matching scheduler proof');
        return;
    }
    if (e.type === 'SupportOutcomeAppliedV1') {
        const c = prepareSupportOutcome(s, e.payload.caseId);
        valid(!!c && e.causationId.startsWith('scheduler-task-') && e.actorId === c.actorId &&
            e.visibility === c.visibility && same(e.affectedIds, c.affectedIds) && same(e.payload, c.payload), 'Outcome and helper effort must follow a verified completed session exactly once');
        return;
    }
    if (e.type === 'HelpImpactAppliedV1') {
        const c = prepareHelpImpact(s, e.payload.caseId);
        valid(!!c && e.causationId.startsWith('scheduler-task-') && e.actorId === c.actorId &&
            e.visibility === c.visibility && same(e.affectedIds, c.affectedIds) && same(e.payload, c.payload), 'Stress effect must follow one verified completed support action');
        return;
    }
}
export function applyHelpImpactEvent(s, e) {
    if (e.type === 'SocialSupportImpactsEnabledV1') {
        s.supportImpacts = { contractVersion: 1, enabledByEventId: e.eventId, cases: {}, sessions: {} };
    }
    else if (e.type === 'SocialSupportOutcomesEnabledV1') {
        s.supportImpacts.outcomeEnabledByEventId = e.eventId;
    }
    else if (e.type === 'HelpCaseOpenedV1') {
        const c = clone(e.payload.entry);
        s.supportImpacts.cases[c.caseId] = c;
    }
    else if (e.type === 'SupportInteractionStartedV1') {
        const p = e.payload;
        s.supportImpacts.sessions[p.session.caseId] = clone(p.session);
        s.supportImpacts.cases[p.session.caseId].status = 'IN_SESSION';
        s.supportImpacts.cases[p.session.caseId].startEventId = e.eventId;
        s.queue = clone(p.queue);
        s.scheduler.nextTaskId = p.nextTaskId;
    }
    else if (e.type === 'SupportInteractionCompletedV1') {
        const p = e.payload;
        const x = s.supportImpacts.sessions[p.caseId];
        x.status = p.completed ? 'COMPLETED' : 'INTERRUPTED';
        x.completionEventId = e.eventId;
        const c = s.supportImpacts.cases[p.caseId];
        c.status = 'CLOSED';
        c.completionEventId = e.eventId;
        delete s.scheduler.pendingSupportFinish;
        delete s.scheduler.lastSupportFinishStepEventId;
    }
    else if (e.type === 'SupportOutcomeAppliedV1') {
        const p = e.payload;
        const x = s.supportImpacts.sessions[p.caseId];
        s.scheduler.agents[x.recipientId].needs.stress = p.recipientStressAfter;
        s.scheduler.agents[x.performerId].needs.energy = p.performerEnergyAfter;
        s.supportImpacts.cases[p.caseId].impactEventId = e.eventId;
    }
    else if (e.type === 'HelpImpactAppliedV1') {
        const p = e.payload;
        s.scheduler.agents[s.supportImpacts.sessions[p.caseId].recipientId].needs.stress = p.after;
        s.supportImpacts.cases[p.caseId].impactEventId = e.eventId;
    }
}
export function validateHelpImpactState(s) {
    const imp = s.supportImpacts;
    if (!imp)
        return;
    valid(imp.contractVersion === 1 && imp.enabledByEventId.startsWith(`${s.worldId}:`) &&
        !!s.socialHelpFulfillment && !!s.autonomousHelpRequests && !!s.socialNeedsRouter, 'Invalid support opt-in state');
    if (imp.outcomeEnabledByEventId)
        valid(imp.outcomeEnabledByEventId.startsWith(`${s.worldId}:`) &&
            Number(imp.outcomeEnabledByEventId.slice(s.worldId.length + 1)) <= s.version, 'Invalid outcomes opt-in');
    for (const c of Object.values(imp.cases)) {
        const r = s.social.helpRequests[c.requestId];
        valid(c.contractVersion === 1 && r?.senderId === c.ownerId && c.kind === 'EMOTIONAL_SUPPORT' && c.needKey === 'stress' &&
            c.observedStress >= 43 && c.observedStress <= 100 && c.requestEventId.startsWith(`${s.worldId}:`) &&
            (c.status === 'OPEN' || !!imp.sessions[c.caseId]), 'Invalid support case');
        if (c.impactEventId)
            valid(c.status === 'CLOSED' && imp.sessions[c.caseId]?.status === 'COMPLETED', 'Impact without proven completion');
    }
    for (const x of Object.values(imp.sessions)) {
        valid(!!imp.cases[x.caseId] && x.contractVersion === 1 && x.startedAt < x.endsAt &&
            x.endsAt - x.startedAt === SUPPORT_MINUTES && x.fulfillmentEventId === s.social.helpRequests[x.requestId]?.fulfilledEventId, 'Invalid support session');
        if (x.outcomeModel)
            valid(x.outcomeModel === 'ResourceSensitiveSupportV1' && !!imp.outcomeEnabledByEventId &&
                Number(imp.cases[x.caseId].startEventId?.slice(s.worldId.length + 1)) >
                    Number(imp.outcomeEnabledByEventId.slice(s.worldId.length + 1)), 'Outcome model cannot be backdated');
        if (x.status === 'ACTIVE')
            valid(s.queue.some(t => t.kind === 'SUPPORT_FINISH' && t.id === x.taskId && t.at === x.endsAt) ||
                (s.scheduler.pendingSupportFinish?.taskId === x.taskId &&
                    s.scheduler.lastSupportFinishStepEventId === `${s.worldId}:${s.version + 1}`), 'Active support requires completion task or pending atomic evidence');
    }
}
