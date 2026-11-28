import { TRAVEL_PER_EDGE, route, travelMinutes } from './travel-routing.js';
export { route, travelMinutes } from './travel-routing.js';
import { advanceNeeds } from './activity-policy.js';
import { proposeVenueAction, resolveVenueAction, venueActionChange } from './venue-actions.js';
import { selectSocialVenue, venueSupportsSocial } from './venue-capabilities.js';
import { planWorkCommitment, planWorkCommitmentClosures, workCommitmentChanges } from './work-help-commitments.js';
import { planWorkHelpRequest, planWorkHelpResponse, planWorkHelpExpirations, planWorkHelpLapses, workHelpChanges } from './work-help-requests.js';
import { openWorkOrderV3, interruptWorkV3, decideWorkV3, finishWorkV3, expireWorkV3 } from './work-orders-v3.js';
import { openWorkOrderV2, interruptWorkV2, decideWorkV2, finishWorkV2 } from './work-orders-v2.js';
import { expectedSupportFinish, supportCompleteChange, ongoingSession } from './help-impacts.js';
import { planPracticalHelp, activePracticalHelp, startPracticalHelpChange, expectedPracticalFinish } from './practical-job-help.js';
import { planHelpFollowUp, helpFollowUpChange } from './help-follow-ups.js';
import { planAutonomousHelpRequest, autonomousRequestChange } from './autonomous-help-requests.js';
import { counterOfferChange, planCounterAcceptance, counterAcceptanceChange, expiredCounterChanges } from './help-negotiations.js';
import { assessSocialNeed } from './social-needs.js';
import { expectedMissedHelp, missedHelpChange } from './social-help-consequences.js';
import { advanceLifeNeeds, evaluateLifeActivity } from './daily-life.js';
import { planCommunication } from './communication.js';
import { planAcasSocialSelection, applyAcasSocialSelection } from './acas-social-selection.js';
import { clone } from './canonical.js';
import { initialNeedsV2, INITIAL_NEEDS_VERSION } from './initial-needs.js';
import { portableExpectationAt } from './portable-memory.js';
import { hasCalendarConflict, socialExpirations, prepareSocial, suggestHelpResponse } from './social.js';
import { WorldError } from './types.js';
import { evaluatePersonalityActivity, evaluatePersonalityEncounter, activityProfileFor } from './personality.js';
import { decideJob, finishJob, interruptJob, openGoalAfterShift } from './goals.js';
import { expectedHelpEvidence, fulfillmentChange, imminentHelp, requestForHelp } from './social-help-fulfillment.js';
const DECISION_PERIOD = 180;
const DAY = 1440;
const PRIORITY = { ARRIVE: 0, SHIFT_END: 1, JOB_FINISH: 1, SHIFT_PREP: 2, SHIFT_BEGIN: 3, RETURN_HOME: 4, VENUE_REQUEST: 4, HELP_PREP: 2, HELP_EXECUTE: 4, HELP_REVIEW: 4, SUPPORT_FINISH: 4, JOB_HELP_FINISH: 4, WORK_V2_FINISH: 1, WORK_V3_FINISH: 1, WORK_V3_DEADLINE: 2, WORK_HELP_REPLY: 4, WORK_HELP_CONFIRM: 4, WORK_HELP_CLOSE: 4, VENUE_ACTION_FINISH: 4, DECIDE: 5 };
function safeMinute(n) { return Number.isSafeInteger(n) && n >= 0; }
function sorted(queue) {
    return queue.sort((a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id);
}
function addTask(queue, scheduler, at, personId, kind, obligationId, day) {
    if (!safeMinute(at))
        throw new WorldError('INVALID_SCHEDULE', 'Unsafe task minute');
    if (kind === 'DECIDE' && queue.some(t => t.kind === 'DECIDE' && t.personId === personId && t.at <= at))
        return;
    queue.push({ id: scheduler.nextTaskId++, at, priority: PRIORITY[kind], personId, kind, ...(obligationId ? { obligationId } : {}), ...(day !== undefined ? { day } : {}) });
}
function nextRng(x) { let y = x >>> 0; y ^= (y << 13); y ^= (y >>> 17); y ^= (y << 5); return y >>> 0; }
function shiftSeries(state) {
    return Object.values(state.obligations).filter(x => x.kind === 'SHIFT' && x.origin === 'SEED').sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function slot(shift, day) { return { startsAt: shift.startsAt + day * DAY, endsAt: shift.endsAt + day * DAY }; }
/** Return the exact recurring shift occurrence, not just a boolean work flag. */
function activeShift(state, id, at) {
    for (const shift of shiftSeries(state)) {
        if (shift.ownerId !== id || at < shift.startsAt)
            continue;
        const day = Math.floor((at - shift.startsAt) / DAY);
        const occurrence = slot(shift, day);
        if (at < occurrence.endsAt)
            return { shift, ...occurrence };
    }
    return null;
}
function initialAgent(state, id, rank, needsVersion) {
    const person = state.people[id];
    const current = activeShift(state, id, state.simMinute);
    return { personId: id, locationId: current ? person.workId : person.homeId, activity: current ? 'WORK' : 'HOME', transit: null,
        duty: current ? { obligationId: current.shift.id, startsAt: current.startsAt, endsAt: current.endsAt } : null,
        // Historical V1 used canonical sorted-person rank. Preserve it for exact
        // replay/import of archived scheduler events; new worlds always use V2.
        needs: needsVersion === 1 ? { energy: 66 + 3 * rank, social: 32 + 7 * rank, stress: 18 + 4 * rank } : initialNeedsV2(id),
        updatedAt: state.simMinute, decisions: 0, travels: 0, shifts: 0 };
}
/** Starts a schedule from the current legal world time; no canonical seed changes. */
export function prepareScheduler(state, seed = 173, needsVersion = 2) {
    if (state.scheduler.enabled)
        throw new WorldError('SCHEDULER_ACTIVE', 'Already enabled');
    if (needsVersion !== 1 && needsVersion !== 2)
        throw new WorldError('BAD_NEEDS_VERSION', 'Unsupported scheduler needs version');
    if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
        throw new WorldError('BAD_SEED', 'PRNG seed must be a positive uint32');
    for (const o of Object.values(state.obligations))
        if (o.kind === 'SOCIAL' && o.status === 'CONFIRMED' && hasCalendarConflict(state, o.ownerId, o.startsAt, o.endsAt, o.id))
            throw new WorldError('CALENDAR_CONFLICT', 'Existing commitment conflicts with a confirmed shift or commitment');
    const sch = clone(state.scheduler);
    const queue = [];
    sch.enabled = true;
    sch.nextTaskId = 1;
    sch.processedTasks = 0;
    sch.agents = {};
    sch.decisionLog = [];
    sch.reservations = [];
    if (needsVersion === 2)
        sch.needsInitializationVersion = INITIAL_NEEDS_VERSION;
    else
        delete sch.needsInitializationVersion;
    const ids = Object.keys(state.people).sort();
    for (const [rank, id] of ids.entries()) {
        sch.agents[id] = initialAgent(state, id, rank, needsVersion);
        if (state.people[id].kind === 'NPC')
            addTask(queue, sch, state.simMinute, id, 'DECIDE');
    }
    // Seed shifts repeat daily. Each occurrence has an explicit prep and end task.
    for (const shift of shiftSeries(state)) {
        const day = Math.max(0, Math.floor((state.simMinute - shift.endsAt) / DAY) + 1);
        const { startsAt, endsAt } = slot(shift, day);
        if (startsAt > state.simMinute) {
            addTask(queue, sch, Math.max(state.simMinute, startsAt - 48), shift.ownerId, 'SHIFT_PREP', shift.id, day);
        }
        if (startsAt > state.simMinute)
            addTask(queue, sch, startsAt, shift.ownerId, 'SHIFT_BEGIN', shift.id, day);
        addTask(queue, sch, endsAt, shift.ownerId, 'SHIFT_END', shift.id, day);
    }
    return { type: 'SchedulerInitialized', actorId: null, affectedIds: ids, payload: { scheduler: sch, queue: sorted(queue), rngSocial: seed >>> 0 }, visibility: 'INTERNAL' };
}
/** Explicitly prepared headless research scenario: two or more NPCs want one scarce venue. */
export function prepareVenueScenario(state, request) {
    if (!state.scheduler.enabled)
        throw new WorldError('SCHEDULER_INACTIVE', 'No scheduler');
    const { at, startsAt, endsAt, venueId, npcIds } = request;
    if (![at, startsAt, endsAt].every(safeMinute) || at < state.simMinute || startsAt <= at || startsAt >= endsAt)
        throw new WorldError('INVALID_SCENARIO', 'Invalid event or booking time');
    if (!state.locations[venueId] || npcIds.length < 2 || npcIds.length > 8 || new Set(npcIds).size !== npcIds.length || npcIds.some(id => state.people[id]?.kind !== 'NPC'))
        throw new WorldError('INVALID_SCENARIO', 'Venue requests require 2–8 distinct NPCs');
    const sch = clone(state.scheduler);
    const queue = clone(state.queue);
    for (const id of npcIds)
        addTask(queue, sch, at, id, 'VENUE_REQUEST');
    // Complete booking details are attached only to those newly allocated task IDs.
    const ids = new Set(queue.filter(t => t.kind === 'VENUE_REQUEST' && t.at === at && npcIds.includes(t.personId) && t.venueId === undefined).map(t => t.id));
    for (const task of queue)
        if (ids.has(task.id)) {
            task.venueId = venueId;
            task.startsAt = startsAt;
            task.endsAt = endsAt;
        }
    return { type: 'VenueScenarioQueued', actorId: null, affectedIds: npcIds, payload: { queue: sorted(queue), nextTaskId: sch.nextTaskId }, visibility: 'INTERNAL' };
}
function travel(state, agent, to, at, queue, scheduler) {
    if (agent.transit)
        return false;
    if (agent.locationId === to)
        return false;
    const path = route(state, agent.locationId, to);
    const minutes = (path.length - 1) * TRAVEL_PER_EDGE;
    if (minutes <= 0)
        throw new WorldError('INVALID_SCHEDULE', 'Zero-length trip');
    agent.transit = { fromId: agent.locationId, toId: to, departAt: at, arriveAt: at + minutes, route: path };
    agent.activity = 'TRAVEL';
    agent.travels++;
    addTask(queue, scheduler, at + minutes, agent.personId, 'ARRIVE');
    return true;
}
function choose(agent, rand) {
    // Integer-valued needs and reproducible tie-breaking; no story generation.
    const rest = (100 - agent.needs.energy) * 2 + agent.needs.stress;
    const social = (100 - agent.needs.social) * 2 - agent.needs.stress;
    const wait = 55;
    const max = Math.max(rest, social, wait);
    const options = [];
    if (rest === max)
        options.push('REST');
    if (social === max)
        options.push('SOCIAL');
    if (wait === max)
        options.push('WAIT');
    return options[rand % options.length];
}
function finishedShiftChange(state, agent, task) {
    if (!task.obligationId)
        return null;
    const shift = state.obligations[task.obligationId];
    if (!shift)
        return null;
    const physicallyAttended = agent.transit === null && agent.locationId === shift.locationId;
    if (task.day === 0 && shift.status === 'CONFIRMED') {
        if (physicallyAttended)
            return { type: 'ShiftCompleted', actorId: agent.personId, affectedIds: [agent.personId], payload: { obligationId: shift.id }, visibility: 'INTERNAL' };
        return { type: 'ShiftMissed', actorId: agent.personId, affectedIds: [agent.personId], payload: { obligationId: shift.id }, visibility: 'INTERNAL' };
    }
    if (physicallyAttended)
        return { type: 'RecurringShiftCompleted', actorId: agent.personId, affectedIds: [agent.personId], payload: { personId: agent.personId, obligationId: shift.id, day: task.day }, visibility: 'INTERNAL' };
    return { type: 'RecurringShiftMissed', actorId: agent.personId, affectedIds: [agent.personId], payload: { personId: agent.personId, obligationId: shift.id, day: task.day }, visibility: 'INTERNAL' };
}
/** Opt-in P0.6: a co-located, available NPC may initiate a short, non-romantic encounter.
 * No new world facts, private dialogue or player participation are inferred. */
function availablePartner(state, initiator, at, rng) {
    if (state.social.initiativeEnabled !== true || initiator.duty !== null || !venueSupportsSocial(state, initiator.locationId, at) ||
        (state.cooldowns[`social:person:${initiator.personId}`] ?? 0) > at || activeShift(state, initiator.personId, at))
        return null;
    const options = Object.keys(state.scheduler.agents).sort().filter(id => {
        if (id === initiator.personId || state.people[id]?.kind !== 'NPC' ||
            (state.cooldowns[`social:person:${id}`] ?? 0) > at || activeShift(state, id, at))
            return false;
        const person = state.scheduler.agents[id];
        const pair = [id, initiator.personId].sort().join(':');
        return person.duty === null && person.locationId === initiator.locationId && person.transit === null &&
            ['LEISURE', 'WAIT'].includes(person.activity) &&
            (state.cooldowns[`social:pair:${pair}`] ?? 0) <= at;
    });
    return options.length ? options[rng % options.length] : null;
}
/** Exactly one persistent task. State mutation occurs only in the reducer after the host commits all changes. */
export function nextSchedulerChanges(state) {
    if (!state.scheduler.enabled)
        throw new WorldError('SCHEDULER_INACTIVE', 'Not enabled');
    const task = sorted(clone(state.queue))[0];
    if (!task)
        throw new WorldError('SCHEDULER_EMPTY', 'No scheduled tasks');
    if (task.at < state.simMinute)
        throw new WorldError('SCHEDULER_OVERDUE', 'Scheduler queue cannot run backwards');
    const sch = clone(state.scheduler);
    const queue = sorted(clone(state.queue).filter(x => x.id !== task.id));
    const agent = clone(sch.agents[task.personId]);
    if (!agent)
        throw new WorldError('INVALID_SCHEDULE', 'Task has no agent');
    const at = task.at;
    if (!['WORK_HELP_REPLY', 'WORK_HELP_CONFIRM', 'WORK_HELP_CLOSE'].includes(task.kind)) {
        if (state.intelligence && state.people[agent.personId].kind === 'NPC')
            advanceLifeNeeds(state, agent, at);
        else
            advanceNeeds(agent, at);
    }
    let choice = 'TICK';
    let extra = null;
    let encounter = null;
    const helpProof = task.kind === 'HELP_EXECUTE' ? expectedHelpEvidence(state, task) : null;
    const missedProof = task.kind === 'HELP_REVIEW' ? expectedMissedHelp(state, task) : null;
    const supportProof = task.kind === 'SUPPORT_FINISH' ? expectedSupportFinish(state, task) : null;
    const practicalProof = task.kind === 'JOB_HELP_FINISH' ? expectedPracticalFinish(state, task) : null;
    let practicalOffer = null;
    let personalityDecision;
    let lifeDecision;
    let goalsDecision;
    const goalChanges = [];
    const workV2Changes = [];
    const workV3Changes = [];
    const interruptV3 = (reason) => workV3Changes.push(...interruptWorkV3(state, agent.personId, at, reason));
    const applyV3 = (d) => {
        if (!d)
            return false;
        workV3Changes.push(...d.changes);
        if (!d.handled)
            return false;
        choice = d.choice;
        if (d.destination)
            travel(state, agent, d.destination, at, queue, sch);
        if (d.finishAt !== undefined) {
            agent.activity = 'WORK';
            const id = sch.nextTaskId;
            addTask(queue, sch, d.finishAt, agent.personId, 'WORK_V3_FINISH');
            const timer = queue.find(t => t.id === id);
            timer.jobId = d.orderId;
            timer.runStartedAt = at;
        }
        if (d.choice === 'WORK_V3_CONTINUE')
            agent.activity = 'WORK';
        return true;
    };
    const interruptV2 = (reason) => workV2Changes.push(...interruptWorkV2(state, agent.personId, at, reason));
    const applyV2 = (d) => {
        if (!d)
            return false;
        workV2Changes.push(...d.changes);
        if (!d.handled)
            return false;
        choice = d.choice;
        if (d.destination)
            travel(state, agent, d.destination, at, queue, sch);
        if (d.finishAt !== undefined) {
            agent.activity = 'WORK';
            const id = sch.nextTaskId;
            addTask(queue, sch, d.finishAt, agent.personId, 'WORK_V2_FINISH');
            const timer = queue.find(t => t.id === id);
            timer.jobId = d.orderId;
            timer.runStartedAt = at;
        }
        if (d.choice === 'WORK_V2_CONTINUE')
            agent.activity = 'WORK';
        return true;
    };
    const applyDirective = (d) => {
        goalsDecision = d.debug;
        goalChanges.push(...d.changes);
        if (!d.handled)
            return false;
        choice = d.choice;
        const moving = d.destination ? travel(state, agent, d.destination, at, queue, sch) : false;
        if (!moving && d.activity)
            agent.activity = d.activity;
        if (d.finishAt !== undefined) {
            const id = sch.nextTaskId;
            addTask(queue, sch, d.finishAt, agent.personId, 'JOB_FINISH');
            const timer = queue.find(t => t.id === id);
            timer.jobId = d.jobId;
            timer.runStartedAt = at;
        }
        return true;
    };
    let venueActionProof = null;
    let rng = state.rng.social;
    switch (task.kind) {
        case 'ARRIVE': {
            if (!agent.transit || agent.transit.arriveAt !== at)
                throw new WorldError('INVALID_SCHEDULE', 'Arrival without matching transit');
            agent.locationId = agent.transit.toId;
            agent.transit = null;
            agent.activity = agent.duty && at >= agent.duty.startsAt && at < agent.duty.endsAt && agent.locationId === state.people[agent.personId].workId ? 'WORK' :
                (state.people[agent.personId].kind === 'PLAYER' && agent.locationId === state.people[agent.personId].homeId ? 'REST' : 'WAIT');
            if (agent.duty && agent.locationId !== state.people[agent.personId].workId && at < agent.duty.endsAt)
                addTask(queue, sch, at, agent.personId, 'SHIFT_PREP', agent.duty.obligationId, (agent.duty.startsAt - state.obligations[agent.duty.obligationId].startsAt) / DAY);
            choice = 'ARRIVE';
            const appointment = imminentHelp(state, agent.personId, at);
            if (!appointment) {
                const directive = decideJob(state, agent, at, (from, to) => travelMinutes(state, from, to));
                if (directive)
                    applyDirective(directive);
                else if (state.workOrdersV2)
                    applyV2(decideWorkV2(state, agent, at, (from, to) => travelMinutes(state, from, to)));
                else if (state.workProfilesV3)
                    applyV3(decideWorkV3(state, agent, at, (from, to) => travelMinutes(state, from, to)));
            }
            if (state.people[agent.personId].kind === 'NPC')
                addTask(queue, sch, at + 30, agent.personId, 'DECIDE');
            break;
        }
        case 'SHIFT_PREP': {
            interruptV2('SHIFT_PRIORITY');
            interruptV3('SHIFT_PRIORITY');
            goalChanges.push(...interruptJob(state, agent.personId, at, 'SHIFT_PRIORITY'));
            const shift = state.obligations[task.obligationId];
            if (!shift)
                throw new WorldError('INVALID_SCHEDULE', 'Unknown shift');
            agent.duty = { obligationId: shift.id, startsAt: slot(shift, task.day ?? 0).startsAt, endsAt: slot(shift, task.day ?? 0).endsAt };
            if (agent.transit) {
                addTask(queue, sch, Math.max(at + 1, agent.transit.arriveAt), agent.personId, 'SHIFT_PREP', shift.id, task.day);
                choice = 'WAIT_FOR_ARRIVAL';
            }
            else if (travel(state, agent, shift.locationId, at, queue, sch))
                choice = 'COMMUTE';
            else {
                agent.activity = 'WAIT';
                choice = 'READY_FOR_WORK';
            }
            break;
        }
        case 'SHIFT_BEGIN': {
            interruptV2('SHIFT_PRIORITY');
            interruptV3('SHIFT_PRIORITY');
            goalChanges.push(...interruptJob(state, agent.personId, at, 'SHIFT_PRIORITY'));
            if (agent.transit) {
                choice = 'LATE_COMMUTE';
                break;
            }
            const shift = state.obligations[task.obligationId];
            if (!shift)
                throw new WorldError('INVALID_SCHEDULE', 'Unknown start shift');
            if (agent.locationId === shift.locationId) {
                agent.activity = 'WORK';
                choice = 'WORK';
            }
            else if (travel(state, agent, shift.locationId, at, queue, sch))
                choice = 'LATE_COMMUTE';
            break;
        }
        case 'HELP_PREP': {
            const req = task.requestId && requestForHelp(state, task.requestId);
            if (!req || at >= req.endsAt) {
                choice = 'HELP_NO_LONGER_DUE';
                break;
            }
            if (agent.duty || activeShift(state, agent.personId, at)) {
                choice = 'HELP_BLOCKED_BY_WORK';
                break;
            }
            if (agent.transit) {
                const again = Math.max(at + 1, agent.transit.arriveAt);
                if (again < req.endsAt)
                    addTask(queue, sch, again, agent.personId, 'HELP_PREP', undefined, undefined);
                // Preserve the request reference of a deferred preparation task.
                const deferred = queue.find(t => t.kind === 'HELP_PREP' && t.personId === agent.personId && t.at === again && t.requestId === undefined);
                if (deferred)
                    deferred.requestId = req.id;
                choice = 'HELP_WAIT_FOR_ARRIVAL';
                break;
            }
            goalChanges.push(...interruptJob(state, agent.personId, at, 'CALENDAR_PRIORITY'));
            interruptV2('HELP_PRIORITY');
            interruptV3('HELP_PRIORITY');
            if (travel(state, agent, req.locationId, at, queue, sch))
                choice = 'HELP_COMMUTE';
            else {
                agent.activity = 'WAIT';
                choice = 'HELP_READY';
            }
            break;
        }
        case 'HELP_EXECUTE': {
            const req = task.requestId && requestForHelp(state, task.requestId);
            if (!req) {
                choice = 'HELP_NOT_ACTIVE';
                break;
            }
            if (helpProof) {
                agent.activity = 'WAIT';
                choice = 'HELP_FULFILLED';
            }
            else {
                choice = 'HELP_OPPORTUNITY_MISSED';
                if (at + 5 < req.endsAt) {
                    const nextId = sch.nextTaskId;
                    addTask(queue, sch, at + 5, agent.personId, 'HELP_EXECUTE');
                    queue.find(t => t.id === nextId).requestId = req.id;
                }
            }
            break;
        }
        case 'SUPPORT_FINISH': {
            choice = supportProof?.completed ? 'SUPPORT_COMPLETED' : 'SUPPORT_INTERRUPTED';
            agent.activity = 'WAIT';
            addTask(queue, sch, at + 1, agent.personId, 'DECIDE');
            break;
        }
        case 'HELP_REVIEW': {
            choice = missedProof ? 'HELP_REVIEWED_MISSED' : 'HELP_REVIEWED_FULFILLED_OR_INACTIVE';
            break;
        }
        case 'VENUE_ACTION_FINISH': {
            venueActionProof = resolveVenueAction(state, agent, at, task.id);
            choice = venueActionProof.result === 'COMPLETED' ? 'VENUE_ACTION_COMPLETED' : 'VENUE_ACTION_INTERRUPTED';
            break;
        }
        case 'VENUE_REQUEST': {
            const venue = task.venueId;
            if (!venue || !safeMinute(task.startsAt) || !safeMinute(task.endsAt))
                throw new WorldError('INVALID_SCHEDULE', 'Invalid venue request');
            const reserved = (place) => sch.reservations.some(r => r.locationId === place && r.startsAt < task.endsAt && task.startsAt < r.endsAt);
            const selected = !reserved(venue) ? venue : (!reserved('cowork') ? 'cowork' : null);
            if (selected) {
                sch.reservations.push({ id: `booking-${task.id}`, personId: task.personId, locationId: selected, startsAt: task.startsAt, endsAt: task.endsAt });
                choice = selected === venue ? 'VENUE_BOOKED' : 'VENUE_FALLBACK';
            }
            else
                choice = 'VENUE_BUSY';
            break;
        }
        case 'RETURN_HOME': {
            if (state.people[agent.personId].kind !== 'PLAYER')
                throw new WorldError('POLICY_DENIED', 'Only trusted avatar routine can return home');
            if (agent.transit) {
                addTask(queue, sch, agent.transit.arriveAt, agent.personId, 'RETURN_HOME');
                choice = 'WAIT_FOR_ARRIVAL';
                break;
            }
            choice = travel(state, agent, state.people[agent.personId].homeId, at, queue, sch) ? 'ROUTINE_HOME' : 'REST';
            if (choice === 'REST')
                agent.activity = 'REST';
            break;
        }
        case 'SHIFT_END': {
            const shift = state.obligations[task.obligationId];
            if (!shift)
                throw new WorldError('INVALID_SCHEDULE', 'Unknown shift');
            extra = finishedShiftChange(state, agent, task);
            goalChanges.push(...openGoalAfterShift(state, task, at, extra?.type === 'ShiftCompleted' || extra?.type === 'RecurringShiftCompleted'));
            workV2Changes.push(...openWorkOrderV2(state, task, at, extra?.type === 'ShiftCompleted' || extra?.type === 'RecurringShiftCompleted'));
            workV3Changes.push(...openWorkOrderV3(state, task, at, extra?.type === 'ShiftCompleted' || extra?.type === 'RecurringShiftCompleted'));
            for (const c of workV3Changes.filter(x => x.type === 'WorkOrderOpenedV3')) {
                const order = c.payload.order;
                const id = sch.nextTaskId;
                addTask(queue, sch, order.expiresAt, agent.personId, 'WORK_V3_DEADLINE');
                queue.find(t => t.id === id).jobId = order.id;
            }
            agent.duty = null;
            if (agent.locationId === shift.locationId && !agent.transit)
                agent.activity = 'WAIT';
            // Recur daily without producing unbounded future queue entries.
            const nextDay = (task.day ?? 0) + 1;
            const next = slot(shift, nextDay);
            addTask(queue, sch, Math.max(at, next.startsAt - 48), agent.personId, 'SHIFT_PREP', shift.id, nextDay);
            addTask(queue, sch, next.startsAt, agent.personId, 'SHIFT_BEGIN', shift.id, nextDay);
            addTask(queue, sch, next.endsAt, agent.personId, 'SHIFT_END', shift.id, nextDay);
            if (state.people[agent.personId].kind === 'PLAYER')
                addTask(queue, sch, at + 1, agent.personId, 'RETURN_HOME');
            choice = extra?.type === 'ShiftMissed' || extra?.type === 'RecurringShiftMissed' ? 'MISSED_WORK' : 'FINISHED_WORK';
            if (state.people[agent.personId].kind === 'NPC')
                addTask(queue, sch, at + 1, agent.personId, 'DECIDE');
            break;
        }
        case 'JOB_HELP_FINISH': {
            choice = practicalProof?.completed ? 'JOB_HELP_DONE' : 'JOB_HELP_INTERRUPTED';
            agent.activity = 'WAIT';
            break;
        }
        case 'WORK_V3_DEADLINE': {
            workV3Changes.push(...expireWorkV3(state, agent.personId, task));
            choice = workV3Changes.length ? 'WORK_V3_EXPIRED' : 'STALE_WORK_V3_DEADLINE';
            if (workV3Changes.length) {
                // A deadline is a bookkeeping event, not a teleport or transit cancel.
                // Preserve TRAVEL (and an unrelated active duty) until its own event.
                if (!agent.transit && !agent.duty)
                    agent.activity = 'WAIT';
                addTask(queue, sch, Math.max(at + 1, agent.transit?.arriveAt ?? at + 1), agent.personId, 'DECIDE');
            }
            break;
        }
        case 'WORK_V3_FINISH': {
            workV3Changes.push(...finishWorkV3(state, agent, task));
            choice = workV3Changes.length ? 'WORK_V3_FINISHED_CHUNK' : 'STALE_WORK_V3_FINISH';
            if (workV3Changes.length) {
                agent.activity = 'WAIT';
                addTask(queue, sch, at + 1, agent.personId, 'DECIDE');
            }
            break;
        }
        case 'WORK_V2_FINISH': {
            workV2Changes.push(...finishWorkV2(state, agent, task));
            choice = workV2Changes.length ? 'WORK_V2_COMPLETED' : 'STALE_WORK_V2_FINISH';
            if (workV2Changes.length) {
                agent.activity = 'WAIT';
                addTask(queue, sch, at + 1, agent.personId, 'DECIDE');
            }
            break;
        }
        case 'JOB_FINISH': {
            goalChanges.push(...finishJob(state, agent, task));
            choice = goalChanges.length ? 'JOB_COMPLETED' : 'STALE_JOB_FINISH';
            if (goalChanges.length) {
                agent.activity = 'WAIT';
                addTask(queue, sch, at + 1, agent.personId, 'DECIDE');
            }
            break;
        }
        case 'WORK_HELP_REPLY': {
            // Message-only: no agent activity switch, RNG draw, or time-needs consumption.
            choice = 'WORK_HELP_REPLY_CHECK';
            break;
        }
        case 'WORK_HELP_CONFIRM': {
            // Independent owner's reservation decision. Never change activity or work progress.
            choice = 'WORK_HELP_RESERVATION_CHECK';
            break;
        }
        case 'WORK_HELP_CLOSE': {
            // Terminal signal: still no attendance or work credit; only slot release.
            choice = 'WORK_HELP_RESERVATION_CLOSE';
            break;
        }
        case 'DECIDE': {
            if (state.people[agent.personId].kind !== 'NPC')
                throw new WorldError('POLICY_DENIED', 'Avatar cannot make autonomous social choices');
            if (agent.transit) {
                choice = 'WAIT_FOR_ARRIVAL';
                break;
            }
            agent.decisions++;
            rng = nextRng(rng);
            const support = ongoingSession(state, agent.personId, at);
            const practical = activePracticalHelp(state, agent.personId, at);
            if (support) {
                agent.activity = 'WAIT';
                choice = 'SUPPORT_IN_PROGRESS';
                addTask(queue, sch, support.endsAt + 1, agent.personId, 'DECIDE');
                break;
            }
            if (practical) {
                agent.activity = agent.personId === practical.ownerId ? 'WORK' : 'PROJECT';
                choice = 'JOB_HELP_IN_PROGRESS';
                addTask(queue, sch, practical.endsAt + 1, agent.personId, 'DECIDE');
                break;
            }
            const candidate = planPracticalHelp(state, agent, at, task.id);
            const appointment = imminentHelp(state, agent.personId, at);
            if (candidate && !appointment) {
                const finishTaskId = sch.nextTaskId;
                addTask(queue, sch, candidate.endsAt, agent.personId, 'JOB_HELP_FINISH');
                queue[queue.length - 1].jobId = candidate.jobId;
                practicalOffer = { ...candidate, finishTaskId };
                agent.activity = 'PROJECT';
                choice = 'JOB_ASSIST_START';
                addTask(queue, sch, candidate.endsAt + 1, agent.personId, 'DECIDE');
                break;
            }
            if (appointment && !agent.duty && !activeShift(state, agent.personId, at)) {
                goalChanges.push(...interruptJob(state, agent.personId, at, 'CALENDAR_PRIORITY'));
                interruptV2('HELP_PRIORITY');
                interruptV3('HELP_PRIORITY');
                choice = travel(state, agent, appointment.locationId, at, queue, sch) ? 'HELP_COMMUTE' : 'HELP_WAIT';
                if (choice === 'HELP_WAIT')
                    agent.activity = 'WAIT';
            }
            else {
                const directive = decideJob(state, agent, at, (from, to) => travelMinutes(state, from, to));
                if (directive && applyDirective(directive)) {
                    // A genuine operational job or its explicit rest override owns this time slot.
                }
                else if (state.workOrdersV2 && applyV2(decideWorkV2(state, agent, at, (from, to) => travelMinutes(state, from, to)))) {
                    // V2 uses the same confirmed scheduler and local workplace permissions.
                }
                else if (state.workProfilesV3 && applyV3(decideWorkV3(state, agent, at, (from, to) => travelMinutes(state, from, to)))) {
                    // Chunked, versioned work profile; V1/V2 remain frozen.
                }
                else if (agent.duty && at < agent.duty.endsAt) {
                    if (travel(state, agent, state.people[agent.personId].workId, at, queue, sch))
                        choice = 'COMMUTE';
                    else {
                        agent.activity = at >= agent.duty.startsAt ? 'WORK' : 'WAIT';
                        choice = at >= agent.duty.startsAt ? 'WORK' : 'WAIT_FOR_WORK';
                    }
                }
                else {
                    // Operational jobs and real duties above have priority. For voluntary
                    // choices, stale ARRIVE/shift DECIDE tasks must not prompt another
                    // activity change within 30 minutes of the last actual utility choice.
                    // A newly experienced social event still warrants immediate reassessment.
                    // Mood.updatedAt alone is not proof: ordinary SchedulerStep updates it.
                    const lastChoice = state.intelligence?.decisions[agent.personId]?.at(-1);
                    const socialInterruption = state.intelligence && Object.values(state.intelligence.memories).some(m => m.ownerId === agent.personId && m.kind === 'episodic' && m.source === 'experienced' && m.timestamp === at &&
                        ['CONVERSATION', 'SUPPORT', 'CONFLICT', 'PROMISE_BROKEN', 'MEETING', 'LIGHT_CONVERSATION', 'LIGHT_SHARED_ACTIVITY', 'LIGHT_SUPPORT', 'LIGHT_CONFLICT'].includes(m.topic));
                    if (lastChoice && at - lastChoice.at < 30 && !socialInterruption) {
                        choice = 'CONTINUE_ACTIVITY';
                        addTask(queue, sch, lastChoice.at + 30, agent.personId, 'DECIDE');
                        break;
                    }
                    const profile = activityProfileFor(state, agent.personId);
                    const evaluation = profile ? evaluatePersonalityActivity(profile, agent.needs, rng) : undefined;
                    if (evaluation)
                        personalityDecision = { profileSourceEventId: state.characters?.initializedEventId ?? `${state.worldId}:1`, behaviorVersion: 1, activity: evaluation };
                    const life = state.intelligence ? evaluateLifeActivity(state, agent, at, rng) : undefined;
                    if (life)
                        lifeDecision = { ...life };
                    const need = assessSocialNeed(state, agent);
                    const picked = need?.route === 'SELF_CARE_FIRST'
                        ? ((agent.needs.hunger ?? 0) >= 85 ? 'EAT' : 'REST')
                        : life?.choice ?? evaluation?.choice ?? choose(agent, rng);
                    if (picked === 'REST') {
                        choice = travel(state, agent, state.people[agent.personId].homeId, at, queue, sch) ? 'TRAVEL_HOME' : 'REST';
                        if (choice === 'REST')
                            agent.activity = 'REST';
                    }
                    else if (picked === 'SOCIAL' || picked === 'LEISURE') {
                        const destination = selectSocialVenue(state, agent.personId, agent.locationId, at, rng, (from, to) => travelMinutes(state, from, to), life?.socialVenue?.locationId);
                        if (destination === null) {
                            choice = 'NO_OPEN_SOCIAL_VENUE';
                            agent.activity = 'WAIT';
                        }
                        else {
                            choice = travel(state, agent, destination, at, queue, sch) ? 'TRAVEL_LEISURE' : 'LEISURE';
                        }
                        if (choice === 'LEISURE' && destination !== null && venueSupportsSocial(state, agent.locationId, at)) {
                            agent.activity = 'LEISURE';
                            const partner = availablePartner(state, agent, at, rng);
                            const willingness = profile && partner ? evaluatePersonalityEncounter(profile, agent.needs, state.relationships.find(r => r.fromId === agent.personId && r.toId === partner), rng, state.portableMemory ? portableExpectationAt(state, agent.personId, partner, 'CONTACT', at) : undefined) : undefined;
                            if (willingness)
                                personalityDecision.encounter = { partnerId: partner, ...willingness };
                            if (partner && (!willingness || willingness.choice === 'INITIATE'))
                                encounter = { type: 'SocialEncountered', actorId: agent.personId,
                                    affectedIds: [agent.personId, partner], payload: { initiatorId: agent.personId, partnerId: partner,
                                        locationId: agent.locationId, at, kind: 'SMALL_TALK' }, visibility: 'PRIVATE' };
                        }
                    }
                    else if (['SLEEP', 'EAT', 'EXERCISE', 'ENTERTAINMENT', 'PROJECT'].includes(picked)) {
                        if (picked === 'SLEEP' && travel(state, agent, state.people[agent.personId].homeId, at, queue, sch))
                            choice = 'TRAVEL_HOME';
                        else {
                            agent.activity = picked;
                            choice = picked;
                        }
                    }
                    else {
                        agent.activity = 'WAIT';
                        choice = 'WAIT';
                    }
                }
            } // end voluntary/appointment choice
            if (task.kind === 'DECIDE' && choice === 'LEISURE' && state.venueActions) {
                const finishTaskId = sch.nextTaskId;
                venueActionProof = proposeVenueAction(state, agent, at, task.id, finishTaskId);
                if (venueActionProof)
                    addTask(queue, sch, venueActionProof.session.endsAt, agent.personId, 'VENUE_ACTION_FINISH');
            }
            if (!agent.transit)
                addTask(queue, sch, at + (state.intelligence ? (agent.activity === 'EAT' ? 30 : 60) : DECISION_PERIOD), agent.personId, 'DECIDE');
            break;
        }
    }
    // A freshly started operational job gives already-present NPCs an early
    // *decision opportunity*, not implied consent or guaranteed cooperation.
    if (state.practicalJobHelp && goalChanges.some(c => c.type === 'JobStarted')) {
        for (const other of Object.values(sch.agents).sort((a, b) => a.personId.localeCompare(b.personId, 'en'))) {
            if (other.personId !== agent.personId && state.people[other.personId]?.kind === 'NPC' &&
                other.locationId === agent.locationId && !other.transit && !other.duty &&
                !['WORK', 'SLEEP', 'TRAVEL'].includes(other.activity))
                addTask(queue, sch, at + 1, other.personId, 'DECIDE');
        }
    }
    const socialNeedAssessment = task.kind === 'DECIDE' ? assessSocialNeed(state, agent) : null;
    const followUpProposal = task.kind === 'DECIDE' && goalChanges.length === 0
        ? planHelpFollowUp(state, agent, at, task.id) : null;
    const autonomousHelpProposal = task.kind === 'DECIDE' && goalChanges.length === 0 && !followUpProposal
        ? planAutonomousHelpRequest(state, agent, at, task.id) : null;
    const acasSocialSelection = task.kind === 'DECIDE' && state.acasSocialSelection
        ? planAcasSocialSelection(state, agent, at) : null;
    const communicationChanges = applyAcasSocialSelection(state.people[agent.personId].kind === 'NPC' ? planCommunication(state, agent, at) : [], acasSocialSelection, !!state.acasSocialSelection);
    const contactPolicyDecision = communicationChanges.find(c => c.type === 'MessageScheduled')?.payload.contactPolicyDecision;
    const acceptance = task.kind === 'DECIDE' ? planCounterAcceptance(state, agent.personId, at) : null;
    const counterExpiries = task.kind === 'DECIDE' && !acceptance ? expiredCounterChanges(state, agent.personId, at, task.id).slice(0, 1) : [];
    const workHelpRequest = task.kind === 'DECIDE' && state.workHelpRequests
        ? planWorkHelpRequest(state, agent, at, task.id) : null;
    const workHelpResponse = task.kind === 'WORK_HELP_REPLY' && state.workHelpRequests
        ? planWorkHelpResponse(state, agent, at, task.id, task.requestId) : null;
    const workHelpExpirations = state.workHelpRequests ? planWorkHelpExpirations(state, at, task.id) : [];
    const workHelpLapses = state.workHelpRequests ? planWorkHelpLapses(state, at, task.id) : [];
    const commitment = task.kind === 'WORK_HELP_CONFIRM' && state.workHelpCommitments
        ? planWorkCommitment(state, agent, at, task.id, task.requestId) : null;
    const commitmentClosures = state.workHelpCommitments ? planWorkCommitmentClosures(state, at, task.id) : [];
    // Release future reminder tasks once a reservation is cancelled early.
    for (const x of commitmentClosures.filter(x => x.result === 'CANCELLED')) {
        const index = queue.findIndex(t => t.kind === 'WORK_HELP_CLOSE' && t.requestId === x.requestId);
        if (index >= 0)
            queue.splice(index, 1);
    }
    if (workHelpRequest) {
        const helperId = workHelpRequest.request.helperId;
        const replyId = sch.nextTaskId;
        addTask(queue, sch, at + 1, helperId, 'WORK_HELP_REPLY');
        queue.find(t => t.id === replyId).requestId = workHelpRequest.request.id;
    }
    if (workHelpResponse?.response === 'WILLING' && state.workHelpCommitments) {
        const ownerId = state.workHelpRequests.byOrder[Object.keys(state.workHelpRequests.byOrder).find(k => state.workHelpRequests.byOrder[k].id === workHelpResponse.requestId)].ownerId;
        const confirmationId = sch.nextTaskId;
        addTask(queue, sch, at + 1, ownerId, 'WORK_HELP_CONFIRM');
        queue.find(t => t.id === confirmationId).requestId = workHelpResponse.requestId;
    }
    if (commitment?.result === 'CONFIRMED') {
        const closeId = sch.nextTaskId;
        addTask(queue, sch, commitment.reservation.endsAt, commitment.reservation.ownerId, 'WORK_HELP_CLOSE');
        queue.find(t => t.id === closeId).requestId = commitment.requestId;
    }
    const workHelpEvents = [...workHelpChanges(state, at, workHelpRequest, workHelpResponse, workHelpExpirations, workHelpLapses),
        ...workCommitmentChanges(state, commitment, commitmentClosures)];
    const main = { type: 'SchedulerStep', actorId: null, affectedIds: [agent.personId], payload: { at, personId: agent.personId, taskId: task.id, kind: task.kind, choice, agent, queue: sorted(queue), nextTaskId: sch.nextTaskId, rngSocial: rng, reservations: sch.reservations, ...(venueActionProof ? { venueActionProof } : {}), ...(helpProof ? { helpEvidence: helpProof } : {}), ...(supportProof ? { supportFinishProof: supportProof } : {}), ...(practicalOffer ? { practicalAssistOffer: practicalOffer } : {}), ...(practicalProof ? { practicalAssistFinishProof: practicalProof } : {}), ...(missedProof ? { helpMissedEvidence: missedProof } : {}), ...(workV2Changes.length ? { workV2Proof: workV2Changes.map(c => ({ type: c.type, personId: agent.personId, payload: c.payload })) } : {}), ...(workHelpEvents.length ? { workHelpProof: workHelpEvents.map(c => ({ type: c.type, actorId: c.actorId, affectedIds: c.affectedIds, visibility: c.visibility, payload: c.payload })) } : {}), ...(workV3Changes.length ? { workV3Proof: workV3Changes.map(c => ({ type: c.type, personId: agent.personId, payload: c.payload })) } : {}), ...(autonomousHelpProposal ? { autonomousHelpProposal } : {}), ...(followUpProposal ? { followUpProposal } : {}), ...(acceptance ? { counterAcceptanceId: acceptance.originalRequestId } : {}), ...(counterExpiries.length ? { counterExpiryIds: counterExpiries.map(c => c.payload.originalRequestId) } : {}), ...(socialNeedAssessment ? { socialNeedAssessment } : {}), ...(acasSocialSelection ? { acasSocialSelection } : {}), ...(contactPolicyDecision ? { contactPolicyDecision } : {}), ...(personalityDecision ? { personalityDecision } : {}), ...(goalsDecision ? { goalsDecision } : {}), ...(lifeDecision ? { lifeDecision } : {}) }, visibility: 'INTERNAL' };
    const changes = [main];
    if (venueActionProof)
        changes.push(venueActionChange(state, venueActionProof));
    if (followUpProposal)
        changes.push(helpFollowUpChange(state, followUpProposal));
    if (autonomousHelpProposal)
        changes.push(autonomousRequestChange(state, autonomousHelpProposal));
    if (helpProof)
        changes.push(fulfillmentChange(state, helpProof));
    if (supportProof)
        changes.push(supportCompleteChange(state, supportProof));
    if (practicalOffer)
        changes.push(startPracticalHelpChange(state, practicalOffer));
    if (missedProof)
        changes.push(missedHelpChange(state, missedProof));
    if (extra)
        changes.push(extra);
    if (encounter)
        changes.push(encounter);
    changes.push(...goalChanges);
    changes.push(...workV2Changes);
    changes.push(...workV3Changes);
    changes.push(...workHelpEvents);
    if (acceptance)
        changes.push(counterAcceptanceChange(state, acceptance, task.id));
    changes.push(...counterExpiries);
    changes.push(...communicationChanges);
    // Sparse, event-triggered local social choice. The avatar is never eligible.
    // Requests must still be open at the scheduled decision time.
    if (task.kind === 'DECIDE' && state.people[agent.personId].kind === 'NPC') {
        const pending = Object.values(state.social.helpRequests)
            .filter(r => r.recipientId === agent.personId && r.status === 'PENDING' && r.expiresAt > at)
            .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)[0];
        if (pending) {
            const response = suggestHelpResponse(state, agent.personId, pending.id);
            changes.push(...prepareSocial(state, { type: 'RESPOND_HELP', actorId: agent.personId, requestId: pending.id, response }));
            if (response === 'COUNTER' && state.helpNegotiations) {
                const simulated = { ...state, simMinute: at, social: { ...state.social, helpRequests: { ...state.social.helpRequests,
                            [pending.id]: { ...pending, status: 'COUNTER', counterResponseEventId: `${state.worldId}:${state.version + changes.findIndex(c => c.type === 'HelpResponded' && c.payload.requestId === pending.id) + 1}` } } } };
                const proposed = counterOfferChange(simulated, pending.id, at);
                if (proposed)
                    changes.push(proposed);
            }
        }
    }
    // Advance time first; expiry is not equivalent to an avatar response.
    for (const inv of Object.values(state.invitations).filter(x => x.status === 'PENDING' && x.expiresAt <= at).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
        changes.push({ type: 'InvitationExpired', actorId: null, affectedIds: [inv.recipientId], payload: { invitationId: inv.id }, visibility: 'PRIVATE' });
    }
    changes.push(...socialExpirations(state, at));
    return changes;
}
