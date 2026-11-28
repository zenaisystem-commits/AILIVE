/** ACAS-4a: additive, shift-authorized solo work orders, independent from the frozen V1 goals.
 * Deterministic rules, no new occupation skills and no player-driven work.
 */
import { canonical, clone } from './canonical.js';
import { proposeWorkOrdersV2 } from './work-role-catalog.js';
import { hasCalendarConflict } from './social.js';
import { WorldError } from './types.js';
export const WORK_V2_EVENTS = new Set(['WorkOrdersEnabledV2', 'WorkOrderOpenedV2', 'WorkOrderStartedV2',
    'WorkOrderInterruptedV2', 'WorkOrderCompletedV2', 'WorkOrderExpiredV2']);
export const WORK_V2_MINUTES = 40;
const minute = (x) => Number.isSafeInteger(x) && Number(x) >= 0;
function check(ok, message) { if (!ok)
    throw new WorldError('INVALID_WORK_V2', message); }
function change(state, type, personId, at, extra = {}) {
    return { type, actorId: personId, affectedIds: [personId], visibility: 'INTERNAL', payload: { contractVersion: 2,
            sourceStepEventId: `${state.worldId}:${state.version + 1}`, personId, at, ...extra } };
}
export function prepareWorkOrdersV2Enable(state) {
    check(state.scheduler.enabled && !state.workOrdersV2 && !state.workProfilesV3 && !state.goalsJobs, 'V2 needs a running scheduler without the exclusive V1 goals ledger');
    return { type: 'WorkOrdersEnabledV2', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 2, model: 'SHIFT_BACKED_SOLO_V2' } };
}
export function activeWorkOrderV2(state, personId) {
    return state.workOrdersV2?.byNpc[personId]?.active ?? null;
}
export function openWorkOrderV2(state, task, at, attended) {
    if (!state.workOrdersV2 || !attended || task.day === undefined || task.day > 365 || !task.obligationId ||
        state.people[task.personId]?.kind !== 'NPC')
        return [];
    const candidate = proposeWorkOrdersV2(state, task.personId, task.day).find(x => x.sourceShiftId === task.obligationId && x.earliestAt === at);
    if (!candidate)
        return [];
    const previous = activeWorkOrderV2(state, task.personId), changes = [];
    if (previous) {
        if (previous.expiresAt > at)
            return []; // Never replace an unfinished, still valid order.
        changes.push(change(state, 'WorkOrderExpiredV2', task.personId, at, { orderId: previous.id }));
    }
    const order = { contractVersion: 2, id: candidate.proposalId, personId: candidate.personId,
        workplaceId: candidate.workplaceId, sourceShiftId: candidate.sourceShiftId, shiftDay: candidate.shiftDay,
        openedAt: candidate.earliestAt, expiresAt: candidate.expiresAt, requiredWorkMinutes: 40,
        completedMinutes: 0, status: 'OPEN', runStartedAt: null, finishAt: null, attempts: 0 };
    changes.push(change(state, 'WorkOrderOpenedV2', task.personId, at, { order }));
    return changes;
}
export function interruptWorkV2(state, personId, at, reason) {
    const order = activeWorkOrderV2(state, personId);
    if (!order || order.runStartedAt === null)
        return [];
    const completedMinutes = Math.min(WORK_V2_MINUTES, order.completedMinutes + Math.max(0, at - order.runStartedAt));
    return [change(state, 'WorkOrderInterruptedV2', personId, at, { orderId: order.id, completedMinutes, reason })];
}
/** Optional V2 scheduler policy. A skillless, confirmed-shift worker can use any workplace template. */
export function decideWorkV2(state, agent, at, travelTime) {
    const order = activeWorkOrderV2(state, agent.personId);
    if (!order || state.people[agent.personId]?.kind !== 'NPC')
        return null;
    if (at >= order.expiresAt)
        return { handled: false, choice: 'WORK_V2_EXPIRED', changes: [change(state, 'WorkOrderExpiredV2', agent.personId, at, { orderId: order.id })] };
    if (agent.duty || agent.transit)
        return null;
    if (agent.needs.energy <= 30 || agent.needs.stress >= 85 || 2 * (100 - agent.needs.energy) + agent.needs.stress > 180)
        return null;
    if (order.runStartedAt !== null)
        return { handled: true, choice: 'WORK_V2_CONTINUE', changes: [] };
    const duration = order.requiredWorkMinutes - order.completedMinutes;
    const trip = travelTime(agent.locationId, order.workplaceId), finishAt = at + trip + duration;
    if (finishAt > order.expiresAt || state.queue.some(t => t.personId === agent.personId && t.kind === 'SHIFT_PREP' && t.at >= at && t.at < finishAt) ||
        hasCalendarConflict(state, agent.personId, at, finishAt, order.id))
        return null;
    if (trip > 0)
        return { handled: true, choice: 'WORK_V2_TRAVEL', destination: order.workplaceId, changes: [] };
    return { handled: true, choice: 'WORK_V2_START', finishAt, orderId: order.id, changes: [
            change(state, 'WorkOrderStartedV2', agent.personId, at, { orderId: order.id, finishAt })
        ] };
}
export function finishWorkV2(state, agent, task) {
    const order = activeWorkOrderV2(state, agent.personId);
    if (!order || order.id !== task.jobId || order.runStartedAt !== task.runStartedAt ||
        order.finishAt !== task.at || agent.transit || agent.duty || agent.locationId !== order.workplaceId)
        return [];
    return [change(state, 'WorkOrderCompletedV2', agent.personId, task.at, { orderId: order.id })];
}
function ledger(state, id) {
    const l = state.workOrdersV2.byNpc[id];
    if (l)
        return l;
    return state.workOrdersV2.byNpc[id] = { active: null, recent: [] };
}
export function applyWorkV2Event(state, event) {
    if (event.type === 'WorkOrdersEnabledV2') {
        state.workOrdersV2 = { contractVersion: 2, enabledByEventId: event.eventId, byNpc: {} };
        return;
    }
    const p = event.payload, id = String(p.personId), l = ledger(state, id);
    if (event.type === 'WorkOrderOpenedV2') {
        l.active = clone(p.order);
        return;
    }
    const order = l.active;
    switch (event.type) {
        case 'WorkOrderStartedV2':
            order.runStartedAt = Number(p.at);
            order.finishAt = Number(p.finishAt);
            order.attempts++;
            break;
        case 'WorkOrderInterruptedV2':
            order.completedMinutes = Number(p.completedMinutes);
            order.runStartedAt = null;
            order.finishAt = null;
            break;
        case 'WorkOrderCompletedV2':
            order.completedMinutes = 40;
            order.runStartedAt = null;
            order.finishAt = null;
            order.status = 'COMPLETED';
            l.recent.push(order);
            l.active = null;
            break;
        case 'WorkOrderExpiredV2':
            order.runStartedAt = null;
            order.finishAt = null;
            order.status = 'EXPIRED';
            l.recent.push(order);
            l.active = null;
            break;
    }
    if (l.recent.length > 4)
        l.recent.shift();
}
export function validateWorkV2Event(state, event) {
    if (event.type === 'WorkOrdersEnabledV2') {
        const planned = prepareWorkOrdersV2Enable(state);
        check(event.actorId === null && event.authorizationRef === null && event.visibility === 'INTERNAL' &&
            canonical(event.affectedIds) === '[]' && canonical(event.payload) === canonical(planned.payload), 'Invalid V2 opt-in');
        return;
    }
    const p = event.payload, actor = String(p.personId), a = state.scheduler.agents[actor], o = activeWorkOrderV2(state, actor);
    check(!!state.workOrdersV2 && a && state.people[actor]?.kind === 'NPC' && event.actorId === actor &&
        event.authorizationRef === null && event.visibility === 'INTERNAL' && canonical(event.affectedIds) === canonical([actor]) &&
        p.contractVersion === 2 && p.at === state.simMinute && typeof p.sourceStepEventId === 'string' &&
        /^.+:[0-9]+$/.test(p.sourceStepEventId) &&
        Number(p.sourceStepEventId.slice(state.worldId.length + 1)) <= state.version &&
        p.sourceStepEventId.startsWith(`${state.worldId}:`), 'Invalid V2 event source');
    const pending = state.scheduler.pendingWorkV2Proof?.[0];
    check(pending?.type === event.type && pending.personId === actor &&
        canonical(pending.payload) === canonical(p), 'V2 work event must match its atomic scheduler proof');
    if (event.type === 'WorkOrderOpenedV2') {
        const order = p.order, proposal = proposeWorkOrdersV2(state, actor, order?.shiftDay).find(x => x.proposalId === order.id && x.sourceShiftId === order.sourceShiftId && x.earliestAt === state.simMinute);
        check(!o && proposal && canonical(order) === canonical({ contractVersion: 2, id: proposal.proposalId, personId: actor,
            workplaceId: proposal.workplaceId, sourceShiftId: proposal.sourceShiftId, shiftDay: proposal.shiftDay,
            openedAt: proposal.earliestAt, expiresAt: proposal.expiresAt, requiredWorkMinutes: 40, completedMinutes: 0,
            status: 'OPEN', runStartedAt: null, finishAt: null, attempts: 0 }), 'Unfounded work order');
        return;
    }
    check(!!o && o.id === p.orderId && o.status === 'OPEN', 'Missing live V2 work order');
    if (event.type === 'WorkOrderStartedV2') {
        check(o.runStartedAt === null && p.finishAt === state.simMinute + 40 - o.completedMinutes &&
            p.finishAt <= o.expiresAt && a.transit === null && a.duty === null && a.locationId === o.workplaceId &&
            a.activity === 'WORK' && state.queue.some(t => t.kind === 'WORK_V2_FINISH' && t.personId === actor &&
            t.jobId === o.id && t.runStartedAt === state.simMinute && t.at === p.finishAt), 'Unfounded work start');
    }
    else if (event.type === 'WorkOrderInterruptedV2') {
        check(o.runStartedAt !== null && ['SHIFT_PRIORITY', 'HELP_PRIORITY', 'CALENDAR_PRIORITY'].includes(String(p.reason)) &&
            p.completedMinutes === Math.min(40, o.completedMinutes + Math.max(0, state.simMinute - o.runStartedAt)), 'Invalid work interruption');
    }
    else if (event.type === 'WorkOrderCompletedV2') {
        check(o.runStartedAt !== null && o.finishAt === state.simMinute && a.transit === null && a.duty === null &&
            a.locationId === o.workplaceId, 'Work not actually completed');
    }
    else if (event.type === 'WorkOrderExpiredV2')
        check(state.simMinute >= o.expiresAt, 'Work order expired too early');
}
export function validateWorkV2State(state) {
    const ws = state.workOrdersV2;
    if (!ws)
        return;
    check(ws.contractVersion === 2 && state.scheduler.enabled && !state.goalsJobs &&
        typeof ws.enabledByEventId === 'string' && ws.enabledByEventId.startsWith(`${state.worldId}:`) &&
        Number(ws.enabledByEventId.slice(state.worldId.length + 1)) <= state.version, 'Invalid V2 ledger');
    for (const [id, l] of Object.entries(ws.byNpc)) {
        check(state.people[id]?.kind === 'NPC' && Array.isArray(l.recent) && l.recent.length <= 4, 'Invalid V2 work owner');
        const orders = [...(l.active ? [l.active] : []), ...l.recent];
        check(new Set(orders.map(x => x.id)).size === orders.length, 'Duplicate V2 work orders');
        for (const o of orders) {
            const shift = state.obligations[o.sourceShiftId];
            check(o.contractVersion === 2 && o.personId === id && o.workplaceId === shift?.locationId &&
                shift.ownerId === id && shift.kind === 'SHIFT' && shift.origin === 'SEED' &&
                state.people[id].workId === shift.locationId && minute(o.shiftDay) && o.shiftDay <= 365 &&
                o.id === `work-order:v2:${id}:${shift.id}:${o.shiftDay}` &&
                o.openedAt === shift.endsAt + o.shiftDay * 1440 && o.expiresAt === o.openedAt + 480 &&
                o.requiredWorkMinutes === 40 && minute(o.completedMinutes) && o.completedMinutes <= 40 &&
                minute(o.attempts) && o.openedAt <= state.simMinute, 'Invalid V2 work order fields');
            check((o.runStartedAt === null) === (o.finishAt === null), 'Broken V2 work interval');
            if (o.runStartedAt !== null)
                check(o.status === 'OPEN' && minute(o.runStartedAt) &&
                    o.runStartedAt <= state.simMinute && o.finishAt === o.runStartedAt + 40 - o.completedMinutes && o.finishAt <= o.expiresAt, 'Invalid V2 ongoing work');
            if (o.status === 'COMPLETED')
                check(o.completedMinutes === 40 && o.runStartedAt === null, 'Incomplete work marked completed');
            if (o.status !== 'OPEN')
                check(o.runStartedAt === null, 'Closed V2 order still running');
        }
        check(!l.active || l.active.status === 'OPEN', 'Closed order kept active');
        check(l.recent.every(o => o.status !== 'OPEN'), 'Open order in history');
    }
}
