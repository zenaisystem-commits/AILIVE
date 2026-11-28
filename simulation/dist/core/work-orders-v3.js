/** ACAS-4b: general, time-bounded, chunked solo work orders.
 * New contract deliberately DOES NOT reinterpret V1 or V2 events/state.
 */
import { canonical, clone } from './canonical.js';
import { proposeWorkOrdersV3, WORKPLACE_PROFILE_V3, WORK_PROFILES_V3 } from './work-role-catalog.js';
import { hasCalendarConflict } from './social.js';
import { WorldError } from './types.js';
export const WORK_V3_EVENTS = new Set(['WorkProfilesEnabledV3', 'WorkOrderOpenedV3', 'WorkOrderStartedV3',
    'WorkOrderInterruptedV3', 'WorkOrderProgressedV3', 'WorkOrderCompletedV3', 'WorkOrderExpiredV3']);
const minute = (x) => Number.isSafeInteger(x) && Number(x) >= 0;
function check(ok, msg) { if (!ok)
    throw new WorldError('INVALID_WORK_V3', msg); }
function change(state, type, id, at, extra = {}) {
    return { type, actorId: id, affectedIds: [id], visibility: 'INTERNAL', payload: { contractVersion: 3,
            sourceStepEventId: `${state.worldId}:${state.version + 1}`, personId: id, at, ...extra } };
}
export function prepareWorkProfilesV3Enable(state) {
    check(state.scheduler.enabled && !state.workProfilesV3 && !state.workOrdersV2 && !state.goalsJobs, 'V3 requires scheduler and must not coexist with V1/V2 jobs');
    return { type: 'WorkProfilesEnabledV3', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 3, model: 'SHIFT_BACKED_CHUNKED_PROFILES_V3' } };
}
export function activeWorkOrderV3(state, personId) {
    return state.workProfilesV3?.byNpc[personId]?.active ?? null;
}
export function openWorkOrderV3(state, task, at, attended) {
    if (!state.workProfilesV3 || !attended || task.day === undefined || !task.obligationId ||
        state.people[task.personId]?.kind !== 'NPC')
        return [];
    const proposal = proposeWorkOrdersV3(state, task.personId, task.day).find(p => p.sourceShiftId === task.obligationId && p.earliestAt === at);
    if (!proposal)
        return [];
    const previous = activeWorkOrderV3(state, task.personId), changes = [];
    if (previous) {
        if (previous.expiresAt > at)
            return [];
        changes.push(change(state, 'WorkOrderExpiredV3', task.personId, at, { orderId: previous.id }));
    }
    const order = { contractVersion: 3, id: proposal.proposalId, templateId: proposal.templateId,
        personId: proposal.personId, workplaceId: proposal.workplaceId, sourceShiftId: proposal.sourceShiftId,
        shiftDay: proposal.shiftDay, openedAt: proposal.earliestAt, expiresAt: proposal.expiresAt,
        requiredWorkMinutes: proposal.requiredWorkMinutes, maxChunkMinutes: 30, completedMinutes: 0,
        status: 'OPEN', runStartedAt: null, finishAt: null, attempts: 0 };
    changes.push(change(state, 'WorkOrderOpenedV3', task.personId, at, { order }));
    return changes;
}
export function interruptWorkV3(state, personId, at, reason) {
    const o = activeWorkOrderV3(state, personId);
    if (!o || o.runStartedAt === null || o.finishAt === null)
        return [];
    const delta = Math.min(Math.max(0, at - o.runStartedAt), o.finishAt - o.runStartedAt);
    return [change(state, 'WorkOrderInterruptedV3', personId, at, { orderId: o.id,
            completedMinutes: Math.min(o.requiredWorkMinutes, o.completedMinutes + delta), reason })];
}
export function decideWorkV3(state, agent, at, travelTime) {
    const o = activeWorkOrderV3(state, agent.personId);
    if (!o || state.people[agent.personId]?.kind !== 'NPC')
        return null;
    if (at >= o.expiresAt)
        return { handled: false, choice: 'WORK_V3_EXPIRED', changes: [
                change(state, 'WorkOrderExpiredV3', agent.personId, at, { orderId: o.id })
            ] };
    if (agent.duty || agent.transit)
        return null;
    if (agent.needs.energy <= 30 || agent.needs.stress >= 85 || 2 * (100 - agent.needs.energy) + agent.needs.stress > 180)
        return null;
    if (o.runStartedAt !== null)
        return { handled: true, choice: 'WORK_V3_CONTINUE', changes: [] };
    const chunk = Math.min(o.maxChunkMinutes, o.requiredWorkMinutes - o.completedMinutes);
    const trip = travelTime(agent.locationId, o.workplaceId), finishAt = at + trip + chunk;
    if (!minute(finishAt) || finishAt > o.expiresAt ||
        state.queue.some(t => t.personId === agent.personId && t.kind === 'SHIFT_PREP' && t.at >= at && t.at < finishAt) ||
        hasCalendarConflict(state, agent.personId, at, finishAt, o.id))
        return null;
    if (trip > 0)
        return { handled: true, choice: 'WORK_V3_TRAVEL', destination: o.workplaceId, changes: [] };
    return { handled: true, choice: 'WORK_V3_START', finishAt, orderId: o.id, changes: [
            change(state, 'WorkOrderStartedV3', agent.personId, at, { orderId: o.id, finishAt })
        ] };
}
export function expireWorkV3(state, personId, task) {
    const o = activeWorkOrderV3(state, personId);
    if (!o || o.id !== task.jobId || task.at < o.expiresAt)
        return [];
    return [change(state, 'WorkOrderExpiredV3', personId, task.at, { orderId: o.id })];
}
export function finishWorkV3(state, agent, task) {
    const o = activeWorkOrderV3(state, agent.personId);
    if (!o || o.id !== task.jobId || o.runStartedAt !== task.runStartedAt || o.finishAt !== task.at ||
        agent.transit || agent.duty || agent.activity !== 'WORK' || agent.locationId !== o.workplaceId)
        return [];
    const completedMinutes = o.completedMinutes + (task.at - o.runStartedAt);
    if (completedMinutes > o.requiredWorkMinutes || task.at > o.expiresAt)
        return [];
    const type = completedMinutes === o.requiredWorkMinutes ? 'WorkOrderCompletedV3' : 'WorkOrderProgressedV3';
    return [change(state, type, agent.personId, task.at, { orderId: o.id, completedMinutes })];
}
function ledger(s, id) {
    return s.workProfilesV3.byNpc[id] ?? (s.workProfilesV3.byNpc[id] = { active: null, recent: [] });
}
export function applyWorkV3Event(s, event) {
    if (event.type === 'WorkProfilesEnabledV3') {
        s.workProfilesV3 = { contractVersion: 3, enabledByEventId: event.eventId, byNpc: {} };
        return;
    }
    const p = event.payload, id = String(p.personId), l = ledger(s, id);
    if (event.type === 'WorkOrderOpenedV3') {
        l.active = clone(p.order);
        return;
    }
    const o = l.active;
    switch (event.type) {
        case 'WorkOrderStartedV3':
            o.runStartedAt = Number(p.at);
            o.finishAt = Number(p.finishAt);
            o.attempts++;
            break;
        case 'WorkOrderInterruptedV3':
        case 'WorkOrderProgressedV3':
            o.completedMinutes = Number(p.completedMinutes);
            o.runStartedAt = null;
            o.finishAt = null;
            break;
        case 'WorkOrderCompletedV3':
            o.completedMinutes = Number(p.completedMinutes);
            o.runStartedAt = null;
            o.finishAt = null;
            o.status = 'COMPLETED';
            l.recent.push(o);
            l.active = null;
            break;
        case 'WorkOrderExpiredV3':
            o.runStartedAt = null;
            o.finishAt = null;
            o.status = 'EXPIRED';
            l.recent.push(o);
            l.active = null;
            break;
    }
    if (l.recent.length > 4)
        l.recent.shift();
}
export function validateWorkV3Event(s, e) {
    if (e.type === 'WorkProfilesEnabledV3') {
        const planned = prepareWorkProfilesV3Enable(s);
        check(e.actorId === null && e.authorizationRef === null && e.visibility === 'INTERNAL' &&
            canonical(e.affectedIds) === '[]' && canonical(e.payload) === canonical(planned.payload), 'Invalid V3 opt-in');
        return;
    }
    const p = e.payload, id = String(p.personId), a = s.scheduler.agents[id], o = activeWorkOrderV3(s, id);
    check(!!s.workProfilesV3 && !!a && s.people[id]?.kind === 'NPC' && e.actorId === id &&
        e.authorizationRef === null && e.visibility === 'INTERNAL' && canonical(e.affectedIds) === canonical([id]) &&
        p.contractVersion === 3 && p.at === s.simMinute &&
        typeof p.sourceStepEventId === 'string' && p.sourceStepEventId.startsWith(`${s.worldId}:`) &&
        Number.isSafeInteger(Number(p.sourceStepEventId.slice(s.worldId.length + 1))) &&
        Number(p.sourceStepEventId.slice(s.worldId.length + 1)) <= s.version, 'Unfounded V3 event');
    const pending = s.scheduler.pendingWorkV3Proof?.[0];
    check(pending?.type === e.type && pending.personId === id &&
        canonical(pending.payload) === canonical(p), 'V3 transition must match atomic scheduler proof');
    if (e.type === 'WorkOrderOpenedV3') {
        const order = p.order;
        check(!!order && (!o || o.id !== order.id) && !o, 'Live V3 work order already exists');
        const proposal = proposeWorkOrdersV3(s, id, order.shiftDay).find(x => x.proposalId === order.id && x.sourceShiftId === order.sourceShiftId && x.earliestAt === s.simMinute);
        check(!!proposal && canonical(order) === canonical({ contractVersion: 3, id: proposal.proposalId,
            templateId: proposal.templateId, personId: id, workplaceId: proposal.workplaceId,
            sourceShiftId: proposal.sourceShiftId, shiftDay: proposal.shiftDay,
            openedAt: proposal.earliestAt, expiresAt: proposal.expiresAt,
            requiredWorkMinutes: proposal.requiredWorkMinutes, maxChunkMinutes: 30,
            completedMinutes: 0, status: 'OPEN', runStartedAt: null, finishAt: null, attempts: 0 }), 'Unfounded V3 order');
        return;
    }
    check(!!o && o.id === p.orderId && o.status === 'OPEN', 'No active V3 order');
    if (e.type === 'WorkOrderStartedV3') {
        const duration = Math.min(30, o.requiredWorkMinutes - o.completedMinutes);
        check(o.runStartedAt === null && p.finishAt === s.simMinute + duration && p.finishAt <= o.expiresAt &&
            a.transit === null && a.duty === null && a.locationId === o.workplaceId && a.activity === 'WORK' &&
            s.queue.some(t => t.kind === 'WORK_V3_FINISH' && t.personId === id && t.jobId === o.id &&
                t.runStartedAt === s.simMinute && t.at === p.finishAt), 'Unfounded V3 work start');
    }
    else if (e.type === 'WorkOrderInterruptedV3') {
        check(o.runStartedAt !== null && o.finishAt !== null &&
            ['SHIFT_PRIORITY', 'HELP_PRIORITY', 'CALENDAR_PRIORITY'].includes(String(p.reason)) &&
            p.completedMinutes === Math.min(o.requiredWorkMinutes, o.completedMinutes +
                Math.min(Math.max(0, s.simMinute - o.runStartedAt), o.finishAt - o.runStartedAt)), 'Invalid V3 interruption');
    }
    else if (e.type === 'WorkOrderProgressedV3' || e.type === 'WorkOrderCompletedV3') {
        check(o.runStartedAt !== null && o.finishAt === s.simMinute && a.transit === null && a.duty === null &&
            a.locationId === o.workplaceId && a.activity === 'WAIT' && p.completedMinutes === o.completedMinutes + s.simMinute - o.runStartedAt &&
            (e.type === 'WorkOrderCompletedV3' ? p.completedMinutes === o.requiredWorkMinutes : p.completedMinutes < o.requiredWorkMinutes), 'Unfounded V3 completion');
    }
    else if (e.type === 'WorkOrderExpiredV3')
        check(s.simMinute >= o.expiresAt, 'Premature V3 expiry');
}
export function validateWorkV3State(s) {
    const ws = s.workProfilesV3;
    if (!ws)
        return;
    check(ws.contractVersion === 3 && s.scheduler.enabled && !s.goalsJobs && !s.workOrdersV2 &&
        typeof ws.enabledByEventId === 'string' && ws.enabledByEventId.startsWith(`${s.worldId}:`) &&
        Number(ws.enabledByEventId.slice(s.worldId.length + 1)) <= s.version, 'Invalid V3 ledger');
    for (const [id, l] of Object.entries(ws.byNpc)) {
        check(s.people[id]?.kind === 'NPC' && Array.isArray(l.recent) && l.recent.length <= 4, 'Invalid V3 owner');
        const all = [...(l.active ? [l.active] : []), ...l.recent];
        check(new Set(all.map(o => o.id)).size === all.length, 'Duplicate V3 orders');
        for (const o of all) {
            const sh = s.obligations[o.sourceShiftId], profileKey = WORKPLACE_PROFILE_V3[o.workplaceId];
            const profile = profileKey ? WORK_PROFILES_V3[profileKey] : undefined;
            check(o.contractVersion === 3 && o.personId === id && sh?.kind === 'SHIFT' &&
                sh.ownerId === id && sh.origin === 'SEED' && sh.locationId === o.workplaceId &&
                s.people[id].workId === o.workplaceId && !!profile && o.templateId === profile.id &&
                minute(o.shiftDay) && minute(o.openedAt) && minute(o.expiresAt) &&
                o.id === `work-order:v3:${id}:${sh.id}:${o.shiftDay}` &&
                o.openedAt === sh.endsAt + o.shiftDay * 1440 && o.openedAt <= s.simMinute &&
                o.expiresAt === o.openedAt + profile.deadlineMinutes &&
                o.requiredWorkMinutes === profile.requiredWorkMinutes && o.maxChunkMinutes === 30 &&
                minute(o.completedMinutes) && o.completedMinutes <= o.requiredWorkMinutes && minute(o.attempts), 'Invalid V3 order fields');
            check((o.runStartedAt === null) === (o.finishAt === null), 'Incomplete V3 work interval');
            if (o.runStartedAt !== null) {
                check(o.status === 'OPEN' && minute(o.runStartedAt) && o.runStartedAt <= s.simMinute &&
                    o.finishAt === o.runStartedAt + Math.min(30, o.requiredWorkMinutes - o.completedMinutes) &&
                    o.finishAt <= o.expiresAt, 'Invalid V3 in-flight interval');
            }
            if (o.status === 'COMPLETED')
                check(o.completedMinutes === o.requiredWorkMinutes && o.runStartedAt === null, 'Incomplete V3 order marked complete');
            if (o.status !== 'OPEN')
                check(o.runStartedAt === null, 'Closed V3 order still active');
        }
        check(!l.active || l.active.status === 'OPEN', 'Closed V3 order active');
        check(l.recent.every(o => o.status !== 'OPEN'), 'Open V3 history');
    }
}
