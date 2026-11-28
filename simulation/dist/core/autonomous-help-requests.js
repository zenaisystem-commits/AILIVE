/** A2-02i – bounded, deterministic NPC help initiative.
 * A modeled stress need may justify ASKING. Only E1 proves fulfillment.
 * This module neither credits trust nor invents experiences or player actions.
 */
import { canonical, clone } from './canonical.js';
import { assessSocialNeed } from './social-needs.js';
import { isSleepingTime } from './daily-life.js';
import { hasCalendarConflict } from './social.js';
import { travelMinutes } from './travel-routing.js';
import { WorldError } from './types.js';
export const AUTONOMOUS_REQUEST_EVENTS = new Set(['AutonomousHelpRequestsEnabledV1', 'AutonomousHelpRequestedV1']);
const COOLDOWN = 1440;
const same = (a, b) => canonical(a) === canonical(b);
function valid(v, msg) { if (!v)
    throw new WorldError('INVALID_HELP_INITIATIVE', msg); }
export function prepareAutonomousHelpRequestsEnable(s) {
    valid(s.scheduler.enabled && !!s.intelligence && !!s.socialHelpFulfillment && !s.autonomousHelpRequests, 'Host enable requires scheduler, modeled needs and E1; cannot enable twice');
    return { type: 'AutonomousHelpRequestsEnabledV1', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { contractVersion: 1, enabled: true, scope: 'NPC_STRESS_OVERLOAD_ONLY', cooldownMinutes: COOLDOWN } };
}
const busy = (s, id, at) => {
    const a = s.scheduler.agents[id];
    if (!a || a.duty || a.transit || ['WORK', 'TRAVEL', 'SLEEP'].includes(a.activity))
        return true;
    const j = s.goalsJobs?.byNpc[id]?.active?.job;
    return (j?.status === 'RUNNING' || j?.status === 'TRAVELLING') ||
        !!(s.intelligence?.config.identities.some(p => p.personId === id) && isSleepingTime(s, id, at));
};
const activeRequest = (s, id, at) => Object.values(s.social.helpRequests).some(r => r.senderId === id && ((r.status === 'PENDING' && r.expiresAt > at) || (r.status === 'ACCEPTED' && r.endsAt > at)));
/** Read-only. Uses one real need, eligible directed ties and future calendar/route checks.
 * Its results are re-derived in replay validation, never accepted from an NPC prompt.
 */
export function planAutonomousHelpRequest(s, agent, at, taskId) {
    if ((s.socialNeedsRouter && assessSocialNeed(s, agent)?.route !== 'EMOTIONAL_SUPPORT') ||
        !s.autonomousHelpRequests || !s.socialHelpFulfillment || !s.intelligence ||
        s.people[agent.personId]?.kind !== 'NPC' || !Number.isSafeInteger(taskId) || taskId < 1 ||
        !Number.isSafeInteger(at) || at < 0 || agent.decisions < 2 || agent.needs.stress < 43 || agent.needs.energy < 30 ||
        busy({ ...s, scheduler: { ...s.scheduler, agents: { ...s.scheduler.agents, [agent.personId]: agent } } }, agent.personId, at) ||
        activeRequest(s, agent.personId, at))
        return null;
    const last = s.autonomousHelpRequests.lastRequestedAtByNpc[agent.personId];
    if (last !== undefined && at - last < COOLDOWN)
        return null;
    const sender = agent.personId, recipientOptions = s.relationships
        .filter(r => r.fromId === sender && s.people[r.toId]?.kind === 'NPC' && r.sympathy >= 0 && r.trust >= 0 && r.familiarity >= 15)
        // Prefer contacts who also know the requester. An asymmetric acquaintance is
        // still eligible, but it should not displace a mutually established contact.
        .sort((a, b) => {
        const reciprocal = (id) => s.relationships.some(r => r.fromId === id && r.toId === sender && r.familiarity >= 15) ? 1 : 0;
        return reciprocal(b.toId) - reciprocal(a.toId) ||
            (b.trust + b.sympathy + b.familiarity) - (a.trust + a.sympathy + a.familiarity) ||
            a.toId.localeCompare(b.toId, 'en');
    });
    if (!recipientOptions.length)
        return null;
    // Distinct future windows rather than an invented immediate rendezvous; the
    // recipient still has to independently accept on its own scheduler step.
    const locationId = s.people[sender].homeId;
    for (const delta of [30, 45, 60, 90, 120, 150, 210, 270, 330, 390, 450, 510, 570, 630, 690, 750]) {
        const startsAt = at + delta, endsAt = startsAt + 45, expiresAt = Math.min(at + 90, startsAt);
        if (!Number.isSafeInteger(endsAt) || !Number.isSafeInteger(expiresAt) ||
            hasCalendarConflict(s, sender, startsAt, endsAt) ||
            (s.intelligence.config.identities.some(x => x.personId === sender) && isSleepingTime(s, sender, startsAt)))
            continue;
        for (const rel of recipientOptions) {
            const receiver = rel.toId, other = s.scheduler.agents[receiver];
            if (!other || hasCalendarConflict(s, receiver, startsAt, endsAt) ||
                (s.intelligence.config.identities.some(x => x.personId === receiver) && isSleepingTime(s, receiver, startsAt)))
                continue;
            // Trip can start after acceptance; reject impossible short travel windows.
            try {
                if (travelMinutes(s, agent.locationId, locationId) + 24 >= delta ||
                    travelMinutes(s, other.locationId, locationId) + 24 >= delta)
                    continue;
            }
            catch {
                continue;
            }
            const request = { id: `help-auto-${taskId}`, senderId: sender, recipientId: receiver,
                locationId, startsAt, endsAt, expiresAt, status: 'PENDING' };
            if (s.social.helpRequests[request.id])
                return null;
            return { contractVersion: 1, model: 'StressOverloadHelpRequestV1', taskId, at,
                observedStress: agent.needs.stress, request };
        }
    }
    return null;
}
export function autonomousRequestChange(s, proposal) {
    return { type: 'AutonomousHelpRequestedV1', actorId: proposal.request.senderId,
        affectedIds: [proposal.request.senderId, proposal.request.recipientId], visibility: 'PRIVATE',
        payload: { ...clone(proposal), sourceSchedulerStepEventId: `${s.worldId}:${s.version + 1}` } };
}
export function validateAutonomousRequestEvent(s, e) {
    valid(e.authorizationRef === null, 'NPC initiative must never use delegated player permission');
    if (e.type === 'AutonomousHelpRequestsEnabledV1') {
        const p = prepareAutonomousHelpRequestsEnable(s);
        valid(e.actorId === null && e.visibility === 'INTERNAL' && same(e.affectedIds, p.affectedIds) && same(e.payload, p.payload), 'Invalid host-only initiative enable');
        return;
    }
    const pending = s.scheduler.pendingAutonomousHelpRequest;
    valid(!!pending && s.scheduler.lastAutonomousHelpStepEventId === `${s.worldId}:${s.version}` &&
        e.causationId === `scheduler-task-${pending.taskId}` && e.simMinute === pending.at &&
        e.actorId === pending.request.senderId && e.visibility === 'PRIVATE' &&
        same(e.affectedIds, [pending.request.senderId, pending.request.recipientId]) &&
        same(e.payload, { ...pending, sourceSchedulerStepEventId: `${s.worldId}:${s.version}` }) &&
        !s.social.helpRequests[pending.request.id], 'Unsolicited help must immediately follow its own deterministic scheduler decision');
    valid(!!s.autonomousHelpRequests &&
        same(planAutonomousHelpRequest(s, s.scheduler.agents[pending.request.senderId], pending.at, pending.taskId), pending), 'Initiative is not justified by modeled need and availability');
}
export function applyAutonomousRequestEvent(s, e) {
    if (e.type === 'AutonomousHelpRequestsEnabledV1') {
        s.autonomousHelpRequests = { contractVersion: 1, enabledByEventId: e.eventId, lastRequestedAtByNpc: {} };
    }
    else {
        const p = e.payload;
        s.social.helpRequests[p.request.id] = clone(p.request);
        if (s.supportImpacts)
            s.social.helpRequests[p.request.id].needEvidence = { sourceEventId: e.eventId, model: p.model, observedAt: p.at, observedStress: p.observedStress };
        s.autonomousHelpRequests.lastRequestedAtByNpc[p.request.senderId] = p.at;
        delete s.scheduler.pendingAutonomousHelpRequest;
        delete s.scheduler.lastAutonomousHelpStepEventId;
    }
}
export function validateAutonomousRequestState(s) {
    const c = s.autonomousHelpRequests;
    if (!c)
        return;
    valid(c.contractVersion === 1 && typeof c.enabledByEventId === 'string' &&
        !!s.socialHelpFulfillment && !!s.intelligence &&
        Object.entries(c.lastRequestedAtByNpc).every(([id, at]) => s.people[id]?.kind === 'NPC' && Number.isSafeInteger(at) && at >= 0 && at <= s.simMinute), 'Invalid autonomous help configuration or cooldown state');
    if (s.scheduler.pendingAutonomousHelpRequest)
        valid(s.scheduler.lastAutonomousHelpStepEventId === `${s.worldId}:${s.version + 1}`, 'Detached NPC initiative evidence');
}
