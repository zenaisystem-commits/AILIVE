import { clone, canonical } from './canonical.js';
import { hasCalendarConflict } from './social.js';
import { WorldError } from './types.js';
/** Version 1 is frozen. Descriptive Person.goals are deliberately never read. */
export const GOALS_FOCUS = ['mara', 'jonas', 'sophie'];
export const JOB_TEMPLATES = {
    mara: { id: 'cafe-check-v1', placeId: 'cafe', label: 'Café-Arbeitsplatz prüfen' },
    jonas: { id: 'workshop-check-v1', placeId: 'workshop', label: 'Werkstatt-Arbeitsplatz prüfen' },
    sophie: { id: 'bookstore-check-v1', placeId: 'bookstore', label: 'Buchladen-Arbeitsplatz prüfen' }
};
export const GOAL_EVENT_TYPES = new Set(['GoalsJobsEnabled', 'GoalOpened', 'JobTravelStarted', 'JobStarted',
    'JobInterrupted', 'JobCompleted', 'GoalCompleted', 'GoalExpired']);
function valid(yes, why) { if (!yes)
    throw new WorldError('INVALID_GOALS', why); }
const minute = (x) => Number.isSafeInteger(x) && Number(x) >= 0;
export function prepareGoalsEnable(state) {
    valid(state.scheduler.enabled && state.characters && !state.goalsJobs, 'Goals require scheduler and character foundation; explicit opt-in once');
    for (const id of GOALS_FOCUS)
        valid(state.people[id]?.kind === 'NPC' && state.people[id].workId === JOB_TEMPLATES[id].placeId &&
            state.locations[JOB_TEMPLATES[id].placeId] && Object.values(state.obligations).some(o => o.ownerId === id && o.kind === 'SHIFT' && o.origin === 'SEED' && o.locationId === JOB_TEMPLATES[id].placeId), 'The three version-1 fixture workplaces are required');
    return { type: 'GoalsJobsEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: { schemaVersion: 1, ruleVersion: 1, focusIds: [...GOALS_FOCUS] } };
}
export function initialGoalsState(eventId) {
    const fresh = () => ({ active: null, recent: [] });
    return { schemaVersion: 1, ruleVersion: 1, enabledByEventId: eventId,
        byNpc: { mara: fresh(), jonas: fresh(), sophie: fresh() } };
}
function newGoal(personId, o, day, at) {
    const id = `goal:${personId}:${o.id}:${day}`, t = JOB_TEMPLATES[personId];
    return { id, personId, templateId: t.id, locationId: o.locationId, obligationId: o.id, day, openedAt: at,
        expiresAt: at + 480, status: 'OPEN', job: { id: `${id}:job`, status: 'READY', durationMinutes: 20,
            completedMinutes: 0, startedAt: null, finishAt: null, attempts: 0, lastReason: null } };
}
function eventChange(state, type, goal, at, extra = {}) {
    return { type, actorId: goal.personId, affectedIds: [goal.personId], visibility: 'PUBLIC', payload: {
            schemaVersion: 1, ruleVersion: 1, sourceStepEventId: `${state.worldId}:${state.version + 1}`,
            personId: goal.personId, goalId: goal.id, at, ...extra
        } };
}
export function openGoalAfterShift(state, task, at, attended) {
    const ledger = state.goalsJobs?.byNpc[task.personId];
    if (!ledger || !attended)
        return [];
    const o = state.obligations[task.obligationId], goal = newGoal(task.personId, o, task.day ?? 0, at), changes = [];
    if (ledger.active)
        changes.push(eventChange(state, 'GoalExpired', ledger.active, at));
    changes.push(eventChange(state, 'GoalOpened', goal, at, { goal }));
    return changes;
}
const progress = (g, at) => Math.min(g.job.durationMinutes, g.job.completedMinutes + (g.job.startedAt === null ? 0 : at - g.job.startedAt));
export function interruptJob(state, personId, at, reason) {
    const g = state.goalsJobs?.byNpc[personId]?.active;
    return g && ['RUNNING', 'TRAVELLING'].includes(g.job.status) ?
        [eventChange(state, 'JobInterrupted', g, at, { reason, completedMinutes: progress(g, at) })] : [];
}
/** Bounded integer utility, one job per person. No interests, memory, learning or LLM inputs. */
export function decideJob(state, agent, at, travelTime) {
    const g = state.goalsJobs?.byNpc[agent.personId]?.active;
    if (!g)
        return null;
    const restScore = 2 * (100 - agent.needs.energy) + agent.needs.stress, jobScore = 180;
    const debug = { ruleVersion: 1, goalId: g.id, jobScore, restScore };
    if (at >= g.expiresAt)
        return { handled: false, choice: 'GOAL_EXPIRED', changes: [eventChange(state, 'GoalExpired', g, at)], debug: { ...debug, eligible: false, reason: 'WINDOW_CLOSED' } };
    if (agent.duty && at < agent.duty.endsAt)
        return { handled: false, choice: 'SHIFT_PRIORITY', changes: interruptJob(state, agent.personId, at, 'SHIFT_PRIORITY'), debug: { ...debug, eligible: false, reason: 'SHIFT_PRIORITY' } };
    if (agent.needs.energy <= 30 || agent.needs.stress >= 85 || restScore > jobScore)
        return {
            handled: true, choice: 'JOB_REST_PRIORITY', destination: state.people[agent.personId].homeId, activity: 'REST',
            changes: interruptJob(state, agent.personId, at, 'REST_PRIORITY'), debug: { ...debug, eligible: false, reason: 'REST_PRIORITY' }
        };
    if (agent.transit)
        return { handled: false, choice: 'WAIT_FOR_ARRIVAL', changes: [], debug: { ...debug, eligible: false, reason: 'TRANSIT' } };
    if (g.job.status === 'RUNNING')
        return { handled: true, choice: 'JOB_CONTINUE', activity: 'WORK', changes: [], debug: { ...debug, eligible: true } };
    const trip = travelTime(agent.locationId, g.locationId), finishAt = at + trip + g.job.durationMinutes - g.job.completedMinutes;
    const shiftPrep = state.queue.some(t => t.personId === agent.personId && t.kind === 'SHIFT_PREP' && t.at >= at && t.at < finishAt);
    if (finishAt > g.expiresAt || shiftPrep || hasCalendarConflict(state, agent.personId, at, finishAt, g.job.id))
        return {
            handled: false, choice: 'JOB_WINDOW_BLOCKED', changes: [], debug: { ...debug, eligible: false, reason: 'CALENDAR_PRIORITY', travelMinutes: trip, finishAt }
        };
    if (trip > 0)
        return { handled: true, choice: 'JOB_TRAVEL', destination: g.locationId,
            changes: [eventChange(state, 'JobTravelStarted', g, at)], debug: { ...debug, eligible: true, travelMinutes: trip } };
    return { handled: true, choice: 'JOB_START', activity: 'WORK', finishAt, jobId: g.job.id,
        changes: [eventChange(state, 'JobStarted', g, at, { finishAt })], debug: { ...debug, eligible: true, finishAt } };
}
export function finishJob(state, agent, task) {
    const g = state.goalsJobs?.byNpc[agent.personId]?.active;
    if (!g || g.job.id !== task.jobId || g.job.status !== 'RUNNING' || g.job.startedAt !== task.runStartedAt || g.job.finishAt !== task.at)
        return [];
    valid(!agent.transit && agent.locationId === g.locationId && !agent.duty, 'Cannot finish work without physical presence and availability');
    return [eventChange(state, 'JobCompleted', g, task.at), eventChange(state, 'GoalCompleted', g, task.at)];
}
export function applyGoalEvent(state, e) {
    if (e.type === 'GoalsJobsEnabled') {
        state.goalsJobs = initialGoalsState(e.eventId);
        return;
    }
    const p = e.payload, ledger = state.goalsJobs.byNpc[String(p.personId)];
    if (e.type === 'GoalOpened') {
        ledger.active = clone(p.goal);
        return;
    }
    const g = ledger.active;
    switch (e.type) {
        case 'JobTravelStarted':
            g.job.status = 'TRAVELLING';
            g.job.lastReason = 'FREE_WINDOW';
            break;
        case 'JobStarted':
            g.job.status = 'RUNNING';
            g.job.startedAt = Number(p.at);
            g.job.finishAt = Number(p.finishAt);
            g.job.attempts++;
            g.job.lastReason = 'FREE_WINDOW';
            break;
        case 'JobInterrupted':
            g.job.status = 'READY';
            g.job.completedMinutes = Number(p.completedMinutes);
            g.job.startedAt = null;
            g.job.finishAt = null;
            g.job.lastReason = p.reason;
            break;
        case 'JobCompleted':
            g.job.status = 'COMPLETED';
            g.job.completedMinutes = 20;
            g.job.startedAt = null;
            g.job.finishAt = null;
            break;
        case 'GoalCompleted':
        case 'GoalExpired':
            g.status = e.type === 'GoalCompleted' ? 'COMPLETED' : 'EXPIRED';
            g.job.startedAt = null;
            g.job.finishAt = null;
            if (e.type === 'GoalExpired')
                g.job.status = 'READY';
            ledger.recent.push(g);
            if (ledger.recent.length > 4)
                ledger.recent.shift();
            ledger.active = null;
            break;
    }
}
export function validateGoalEvent(state, e) {
    if (e.type === 'GoalsJobsEnabled') {
        const planned = prepareGoalsEnable(state);
        valid(e.actorId === null && e.authorizationRef === null && e.visibility === 'INTERNAL' &&
            canonical(e.payload) === canonical(planned.payload) && canonical(e.affectedIds) === '[]', 'Invalid goals host opt-in');
        return;
    }
    const p = e.payload, id = String(p.personId), ledger = state.goalsJobs?.byNpc[id], g = ledger?.active, a = state.scheduler.agents[id];
    valid(ledger && a && e.actorId === id && e.visibility === 'PUBLIC' && e.authorizationRef === null &&
        canonical(e.affectedIds) === canonical([id]) && p.schemaVersion === 1 && p.ruleVersion === 1 && p.at === state.simMinute &&
        typeof p.sourceStepEventId === 'string' && p.sourceStepEventId.startsWith(`${state.worldId}:`), 'Invalid job event provenance');
    const sourceSeq = Number(p.sourceStepEventId.slice(state.worldId.length + 1));
    valid(minute(sourceSeq) && sourceSeq > Number(state.goalsJobs.enabledByEventId.slice(state.worldId.length + 1)) && sourceSeq <= state.version, 'Invalid source step sequence');
    const base = ['schemaVersion', 'ruleVersion', 'sourceStepEventId', 'personId', 'goalId', 'at'];
    const extras = { GoalOpened: ['goal'], JobTravelStarted: [], JobStarted: ['finishAt'], JobInterrupted: ['reason', 'completedMinutes'], JobCompleted: [], GoalCompleted: [], GoalExpired: [] };
    valid(canonical(Object.keys(p).sort()) === canonical([...base, ...extras[e.type]].sort()), 'Unknown goal event fields');
    if (e.type === 'GoalOpened') {
        const incoming = p.goal, o = state.obligations[incoming?.obligationId];
        valid(!g && o && o.ownerId === id && o.kind === 'SHIFT' && o.origin === 'SEED' && minute(incoming.day) &&
            o.endsAt + incoming.day * 1440 === state.simMinute && a.transit === null && a.locationId === o.locationId &&
            canonical(incoming) === canonical(newGoal(id, o, incoming.day, state.simMinute)) && p.goalId === incoming.id, 'Unfounded operational goal');
        return;
    }
    valid(g && g.id === p.goalId, 'Unknown active goal');
    switch (e.type) {
        case 'JobTravelStarted':
            valid(['READY', 'TRAVELLING'].includes(g.job.status) && a.transit?.toId === g.locationId && a.transit.departAt === state.simMinute, 'Job travel must use committed transit');
            break;
        case 'JobStarted':
            valid(['READY', 'TRAVELLING'].includes(g.job.status) && a.transit === null && a.locationId === g.locationId && a.activity === 'WORK' && !a.duty &&
                p.finishAt === state.simMinute + 20 - g.job.completedMinutes && Number(p.finishAt) <= g.expiresAt &&
                !hasCalendarConflict(state, id, state.simMinute, Number(p.finishAt), g.job.id), 'Job must start at actual available workplace');
            break;
        case 'JobInterrupted':
            valid(['RUNNING', 'TRAVELLING'].includes(g.job.status) && ['SHIFT_PRIORITY', 'REST_PRIORITY', 'CALENDAR_PRIORITY'].includes(String(p.reason)) && p.completedMinutes === progress(g, state.simMinute), 'Invalid interruption/progress');
            break;
        case 'JobCompleted':
            valid(g.job.status === 'RUNNING' && g.job.finishAt === state.simMinute && !a.transit && a.locationId === g.locationId && !a.duty, 'Unperformed job cannot complete');
            break;
        case 'GoalCompleted':
            valid(g.job.status === 'COMPLETED' && g.job.completedMinutes === 20, 'Goal requires completed job');
            break;
        case 'GoalExpired':
            valid(state.simMinute >= g.expiresAt, 'Cannot expire a goal early');
            break;
    }
}
export function validateGoalsState(state) {
    const s = state.goalsJobs;
    if (s === undefined)
        return;
    valid(s?.schemaVersion === 1 && s.ruleVersion === 1 && state.scheduler.enabled && state.characters &&
        canonical(Object.keys(s.byNpc).sort()) === canonical([...GOALS_FOCUS].sort()), 'Invalid goals component/population');
    const seq = Number(s.enabledByEventId.slice(state.worldId.length + 1));
    valid(s.enabledByEventId === `${state.worldId}:${seq}` && minute(seq) && seq > 1 && seq <= state.version, 'Invalid goals activation reference');
    for (const id of GOALS_FOCUS) {
        const l = s.byNpc[id];
        valid(l && Array.isArray(l.recent) && l.recent.length <= 4, 'Unbounded goal ledger');
        const goals = [...(l.active ? [l.active] : []), ...l.recent];
        valid(new Set(goals.map(g => g.id)).size === goals.length, 'Duplicate goal instance');
        for (const g of goals) {
            const o = state.obligations[g.obligationId], j = g.job;
            valid(g.personId === id && g.templateId === JOB_TEMPLATES[id].id && g.locationId === JOB_TEMPLATES[id].placeId && o?.ownerId === id &&
                minute(g.day) && g.id === `goal:${id}:${o.id}:${g.day}` && g.openedAt === o.endsAt + g.day * 1440 &&
                g.expiresAt === g.openedAt + 480 && g.openedAt <= state.simMinute && ['OPEN', 'COMPLETED', 'EXPIRED'].includes(g.status) &&
                j?.id === `${g.id}:job` && j.durationMinutes === 20 && minute(j.completedMinutes) && j.completedMinutes <= 20 && minute(j.attempts) &&
                ['READY', 'TRAVELLING', 'RUNNING', 'COMPLETED'].includes(j.status), 'Invalid operational goal/job');
            valid((j.status === 'RUNNING') === (j.startedAt !== null && j.finishAt !== null), 'Invalid job run interval');
            if (j.status === 'RUNNING')
                valid(minute(j.startedAt) && j.startedAt <= state.simMinute && j.finishAt === j.startedAt + 20 - j.completedMinutes && j.finishAt <= g.expiresAt, 'Invalid job duration');
            if (g.status === 'COMPLETED')
                valid(j.status === 'COMPLETED' && j.completedMinutes === 20, 'Uncompleted job in completed goal');
        }
        valid(!l.active || l.active.status === 'OPEN', 'Closed goal cannot be active');
        valid(l.recent.every(g => g.status !== 'OPEN'), 'Open goal in closed history');
    }
}
