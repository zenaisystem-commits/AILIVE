import { hasWorkTasks, hasWorkChoice, hasMeasuredRest, hasWorkFairness, hasSingleFairRelease, hasTemporalConsistencyV8, hasIndividualBehaviorV9 } from './domain-visit-versions.js';
export { hasWorkTasks, hasWorkChoice, hasMeasuredRest, hasWorkFairness, hasSingleFairRelease, hasTemporalConsistencyV8, hasIndividualBehaviorV9 } from './domain-visit-versions.js';
import { queuePendingLocalExit } from './domain-local-space.js';
/** Domain V2 opt-in social visits. Public venue information and the actor's own
 * remembered encounters only: never infer another NPC's current remote position. */
import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { previewRegisteredEffects } from './domain-action-rules.js';
import { recentActionExecutions } from './domain-action-history.js';
import { runningAction } from './domain-action-state.js';
import { contactBusy } from './domain-contact-activity.js';
import { accrueDomainNeeds } from './domain-recovery.js';
import { dailyPhase, clockMinute, untilProtected } from './domain-daily-routine.js';
import { objectOffersAction } from './domain-world-interactions.js';
import { validatePortableTags } from './portable-personality.js';
import { effectiveDomainProfile } from './domain-effective-profile.js';
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const safe = (v, min, max) => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const exact = (o, allowed) => Object.keys(o).every(k => allowed.includes(k));
function check(ok, msg) { if (!ok)
    throw new WorldError('INVALID_SOCIAL_VISITS', msg); }
export function validateSocialVisitConfig(c, contexts, people, actionPack) {
    check(isObj(c) && exact(c, ['schemaVersion', 'ruleVersion', 'enabled', 'intervalMinutes', 'needThreshold',
        'maxRouteMinutes', 'dwellMinutes', 'venues',
        ...([2, 3, 4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion) ? ['routines', 'minimumSocialMinutes', 'commuteBufferMinutes'] : []),
        ...([3, 4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion) ? ['workTasks', 'minimumWorkEnergy', 'workBufferMinutes'] : []),
        ...([4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion) ? ['workChoice'] : []),
        ...([5, 6, 7, 8, 9, 10].includes(c.ruleVersion) ? ['restRecovery'] : []),
        ...([6, 7, 8, 9, 10].includes(c.ruleVersion) ? ['workFairness'] : []),
        ...(c.ruleVersion >= 9 ? ['workBreakMinutes'] : [])]) &&
        c.schemaVersion === 1 && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion) && c.enabled === true &&
        safe(c.intervalMinutes, 30, 1440) && safe(c.needThreshold, 0, 100) && safe(c.maxRouteMinutes, 1, 1440) &&
        safe(c.dwellMinutes, 30, 43200) && Array.isArray(c.venues) && c.venues.length >= 1 && c.venues.length <= 128 &&
        (c.ruleVersion < 9 || c.workBreakMinutes === undefined || safe(c.workBreakMinutes, 0, 120)), 'Invalid visit policy');
    const ids = new Set();
    for (const v of c.venues) {
        check(isObj(v) && exact(v, c.ruleVersion >= 9 ? ['contextId', 'appeal', 'tags'] : ['contextId', 'appeal']) && typeof v.contextId === 'string' &&
            contexts.some(x => x.id === v.contextId && x.kind === 'SPATIAL') && safe(v.appeal, 0, 100) &&
            !ids.has(v.contextId), 'Invalid or duplicate public venue');
        if (c.ruleVersion >= 9 && v.tags !== undefined) {
            let normalized;
            try {
                normalized = validatePortableTags(v.tags, 'venue tags');
            }
            catch {
                throw new WorldError('INVALID_SOCIAL_VISITS', 'Invalid venue tags');
            }
            check(canonical(normalized) === canonical(v.tags), 'Venue tags must be normalized');
        }
        ids.add(v.contextId);
    }
    check(contexts.some(c => c.kind === 'SPATIAL'), 'Visits require a spatial graph');
    if ([2, 3, 4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion)) {
        check(Array.isArray(c.routines) && Array.isArray(people) && c.routines.length === people.length &&
            safe(c.minimumSocialMinutes, 10, 240) && safe(c.commuteBufferMinutes, 0, 120), 'Invalid personal routine policy');
        const seen = new Set();
        for (const x of c.routines) {
            check(isObj(x) && exact(x, ['personId', 'homeContextId', 'workContextId', 'workDays',
                'workStartMinute', 'workEndMinute', 'restStartMinute', 'restEndMinute']) &&
                typeof x.personId === 'string' && people.includes(x.personId) && !seen.has(x.personId) &&
                contexts.some(y => y.id === x.homeContextId && y.kind === 'SPATIAL') &&
                safe(x.restStartMinute, 0, 1439) && safe(x.restEndMinute, 0, 1439) &&
                x.restStartMinute !== x.restEndMinute, 'Invalid individual routine');
            seen.add(x.personId);
            if (x.workContextId !== undefined) {
                check(contexts.some(y => y.id === x.workContextId && y.kind === 'SPATIAL') &&
                    Array.isArray(x.workDays) && x.workDays.length > 0 && x.workDays.length <= 7 &&
                    x.workDays.every((d) => safe(d, 0, 6)) && new Set(x.workDays).size === x.workDays.length &&
                    safe(x.workStartMinute, 0, 1438) && safe(x.workEndMinute, 1, 1439) &&
                    x.workEndMinute > x.workStartMinute &&
                    (x.restStartMinute < x.restEndMinute ?
                        (x.workEndMinute <= x.restStartMinute || x.workStartMinute >= x.restEndMinute) :
                        (x.workStartMinute >= x.restEndMinute && x.workEndMinute <= x.restStartMinute)), 'Shift overlaps rest or invalid workplace');
            }
            else
                check(x.workDays === undefined && x.workStartMinute === undefined && x.workEndMinute === undefined, 'Incomplete optional work assignment');
        }
        if ([3, 4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion)) {
            check(Array.isArray(c.workTasks) && c.workTasks.length <= people.length * ([4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion) ? 8 : 1) &&
                safe(c.minimumWorkEnergy, 0, 100) && safe(c.workBufferMinutes, 0, 120), 'Invalid work activity policy');
            const workerIds = c.routines.filter(x => x.workContextId !== undefined).map(x => x.personId).sort();
            check(c.workTasks.every((x) => isObj(x)) &&
                (c.ruleVersion === 3 ? c.workTasks.length === workerIds.length &&
                    c.workTasks.map((x) => x.personId).sort().join('|') === workerIds.join('|') :
                    workerIds.every((id) => c.workTasks.some((x) => x.personId === id)) &&
                        c.workTasks.every(x => workerIds.includes(x.personId)) &&
                        new Set(c.workTasks.map(x => `${x.personId}/${x.actionId}/${x.targetId ?? ''}`)).size === c.workTasks.length) &&
                (workerIds.length === 0 || !!actionPack), 'Work requires a registered action pack and an exact worker roster');
            if ([4, 5, 6, 7, 8, 9, 10].includes(c.ruleVersion)) {
                const p = c.workChoice;
                check(isObj(p) && exact(p, ['schemaVersion', 'minUtility', 'goalWeight', 'durationPenalty',
                    'energyPenalty', 'fatiguePenalty', 'promiseBonus']) && p.schemaVersion === 1 &&
                    safe(p.minUtility, -100000, 100000) && safe(p.goalWeight, 1, 100) &&
                    safe(p.durationPenalty, 0, 100) && safe(p.energyPenalty, 0, 100) &&
                    safe(p.fatiguePenalty, 0, 100) && safe(p.promiseBonus, 0, 100000) &&
                    workerIds.every((id) => c.workTasks.filter((x) => x.personId === id).length <= 8), 'Invalid goal-oriented work choice rules');
            }
            if ([5, 6, 7, 8, 9, 10].includes(c.ruleVersion)) {
                const recovery = c.restRecovery;
                check(isObj(recovery) && exact(recovery, ['schemaVersion', 'energyPer30Minutes', 'stressReliefPer30Minutes']) &&
                    recovery.schemaVersion === 1 && safe(recovery.energyPer30Minutes, 1, 10) &&
                    safe(recovery.stressReliefPer30Minutes, 0, 5), 'Invalid measured rest recovery policy');
            }
            if ([6, 7, 8, 9, 10].includes(c.ruleVersion))
                check(isObj(c.workFairness) && exact(c.workFairness, ['schemaVersion', 'retryDelayMinutes']) &&
                    c.workFairness.schemaVersion === 1 && safe(c.workFairness.retryDelayMinutes, 1, 30), 'Invalid opt-in work fairness policy');
            for (const x of c.workTasks) {
                const routine = c.routines.find((r) => r.personId === x.personId);
                const action = actionPack.actions.find(a => a.id === x.actionId);
                check(isObj(x) && exact(x, ['personId', 'actionId', 'targetId']) &&
                    typeof x.personId === 'string' && typeof x.actionId === 'string' && action !== undefined &&
                    (x.targetId === undefined || typeof x.targetId === 'string') &&
                    action.requiresTarget === (x.targetId !== undefined) &&
                    (!action.contextIds || action.contextIds.includes(routine.workContextId)) &&
                    (x.targetId === undefined || actionPack.resources.some(r => r.id === x.targetId && r.contextId === routine.workContextId)) &&
                    actionPack.grants.some(g => g.personId === x.personId && g.capabilityId === action.capabilityId &&
                        (g.contextId === undefined || g.contextId === routine.workContextId)) &&
                    action.durationMinutes + c.workBufferMinutes <= routine.workEndMinute - routine.workStartMinute, 'Work task must be a granted, workplace-bound registered action');
            }
        }
    }
}
export function initialSocialVisits(c) {
    return { schemaVersion: 1, config: clone(c), lastDecisions: {}, lastDepartures: {},
        ...(c.ruleVersion === 10 ? { lastArrivals: {} } : {}),
        ...(hasWorkFairness(c) ? { workFairness: { schemaVersion: 1,
                starts: Object.fromEntries(c.routines.filter(r => r.workContextId).map(r => [r.personId, 0])),
                lastStartedAt: Object.fromEntries(c.routines.filter(r => r.workContextId).map(r => [r.personId, null])) } } : {}) };
}
/** Bounded deterministic shortest path with lexical ties, one legal edge per step. */
function route(s, from, to, maxMinutes) {
    if (from === to)
        return { path: [], minutes: 0 };
    const entries = [[from, 0, []]];
    const seen = new Set();
    while (entries.length) {
        entries.sort((a, b) => a[1] - b[1] || a[2].join('/').localeCompare(b[2].join('/')) || a[0].localeCompare(b[0]));
        const [here, minutes, path] = entries.shift();
        if (seen.has(here))
            continue;
        seen.add(here);
        if (here === to)
            return { path, minutes };
        if (path.length >= 128)
            continue;
        for (const edge of s.contexts[here]?.connections ?? []) {
            const sum = minutes + edge.minutes;
            if (!seen.has(edge.contextId) && sum <= maxMinutes)
                entries.push([edge.contextId, sum, [...path, edge.contextId]]);
        }
    }
    return null;
}
export function evaluateSocialVisit(s, actorId) {
    const ledger = s.socialVisits;
    check(!!ledger && Object.hasOwn(s.people, actorId), 'Visit module or actor not found');
    const cfg = ledger.config, person = s.people[actorId], agent = s.scheduler.agents[actorId];
    const routine = cfg.ruleVersion !== 1 ? cfg.routines.find(x => x.personId === actorId) : undefined;
    const phase = routine ? dailyPhase(routine, s.simMinute) : null;
    const social = agent?.needs.social ?? 100;
    const energy = agent?.needs.energy ?? 100, stress = agent?.needs.stress ?? 0;
    const v9 = hasIndividualBehaviorV9(cfg);
    const profile = v9 ? effectiveDomainProfile(s, actorId) : undefined;
    const currentVenue = cfg.venues.find(v => v.contextId === person.contextId);
    const current = currentVenue?.appeal ?? 0;
    const currentInterestBonus = cfg.ruleVersion === 10 && profile && currentVenue ?
        Math.min(24, (currentVenue.tags ?? [])
            .filter(t => profile.interests.includes(t)).length * 12) : 0;
    const stayUtility = current + currentInterestBonus + 8 +
        (profile ? profile.traits.quietPreference * 3 - profile.traits.initiative * 2 : 0);
    const trace = { actorId, at: s.simMinute, fromContextId: person.contextId,
        socialNeed: social, choice: 'STAY', destinationId: null, firstHopId: null, stayUtility, options: [],
        ...(routine ? { routinePhase: phase, protectedDestinationId: null } : {}) };
    if (!agent || !s.scheduler.enabled || agent.transit || s.localSpace?.pending?.[actorId] || agent.activity !== 'WAIT' || runningAction(s, actorId) ||
        contactBusy(s, actorId) || s.contexts[person.contextId]?.kind !== 'SPATIAL') {
        trace.choice = 'UNAVAILABLE';
        return trace;
    }
    if (routine && cfg.ruleVersion !== 1) {
        const minute = clockMinute(s.simMinute);
        let target = null;
        if (phase === 'REST')
            target = routine.homeContextId;
        if (phase === 'WORK')
            target = routine.workContextId;
        if (phase === 'FREE') {
            const home = route(s, person.contextId, routine.homeContextId, cfg.maxRouteMinutes);
            const untilRest = (routine.restStartMinute - minute + 1440) % 1440 || 1440;
            if (home && untilRest <= home.minutes + cfg.intervalMinutes + cfg.commuteBufferMinutes) {
                target = routine.homeContextId;
                trace.routinePhase = 'COMMUTE_HOME';
            }
            if (routine.workContextId !== undefined) {
                const day = Math.floor(s.simMinute / 1440);
                const untilShift = (routine.workStartMinute - minute + 1440) % 1440 || 1440;
                const shiftDay = (day + (minute >= routine.workStartMinute ? 1 : 0)) % 7;
                const work = route(s, person.contextId, routine.workContextId, cfg.maxRouteMinutes);
                if (routine.workDays.includes(shiftDay) && work &&
                    untilShift <= work.minutes + cfg.intervalMinutes + cfg.commuteBufferMinutes) {
                    target = routine.workContextId;
                    trace.routinePhase = 'COMMUTE_WORK';
                }
            }
            if (target === null && v9) {
                // V9 Cross-Context Commitment Commute: only the promisor's own accepted bilateral
                // obligation is used; never infer another NPC's live location.
                const openCommitments = Object.values(s.socialCommitments?.records ?? {})
                    .filter(r => r.status === 'ACCEPTED' && r.promisorId === actorId && r.dueAt > s.simMinute && r.contextId !== person.contextId)
                    .sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id));
                const budget = untilProtected(routine, s.simMinute) - cfg.commuteBufferMinutes;
                for (const c of openCommitments) {
                    const actionDef = s.actions?.pack.actions.find(a => a.id === c.actionId);
                    const dur = actionDef?.durationMinutes ?? 0;
                    const pathToCommitment = route(s, person.contextId, c.contextId, cfg.maxRouteMinutes);
                    const backHome = route(s, c.contextId, routine.homeContextId, cfg.maxRouteMinutes);
                    if (!pathToCommitment || !pathToCommitment.path.length)
                        continue;
                    const timeUntilDue = c.dueAt - s.simMinute;
                    const neededWindow = pathToCommitment.minutes + dur + cfg.commuteBufferMinutes + cfg.intervalMinutes;
                    const fitsBeforeDue = s.simMinute + pathToCommitment.minutes + dur <= c.dueAt;
                    const fitsProtected = backHome !== null && pathToCommitment.minutes + dur + backHome.minutes <= budget;
                    if (fitsBeforeDue && timeUntilDue <= neededWindow && fitsProtected) {
                        target = c.contextId;
                        trace.routinePhase = 'COMMUTE_COMMITMENT';
                        break;
                    }
                }
                // V9 Self-Care Home Return when exhausted or overwhelmed away from home.
                if (target === null && person.contextId !== routine.homeContextId &&
                    (energy < 30 || (stress > 75 && (profile?.traits.quietPreference ?? 5) >= 5))) {
                    const homePath = route(s, person.contextId, routine.homeContextId, cfg.maxRouteMinutes);
                    if (homePath?.path.length) {
                        target = routine.homeContextId;
                        trace.routinePhase = 'SELF_CARE_HOME';
                    }
                }
            }
        }
        if (target !== null) {
            trace.protectedDestinationId = target;
            if (target !== person.contextId) {
                const path = route(s, person.contextId, target, cfg.maxRouteMinutes);
                if (path?.path.length) {
                    trace.choice = 'TRAVEL';
                    trace.destinationId = target;
                    trace.firstHopId = path.path[0];
                }
                else
                    trace.choice = 'UNAVAILABLE';
            }
            return trace;
        }
        if (phase === 'WORK' || phase === 'REST')
            return trace;
    }
    // V7 accepted appointments are an explicit voluntary destination, not an
    // invisible teleport. Work, rest, commitments and self-care above always win.
    if (cfg.ruleVersion === 10 && s.socialContacts?.schemaVersion === 7 &&
        s.socialContacts.config.meetingPolicy.schemaVersion >= 2 && phase === 'FREE') {
        const meetings = Object.values(s.socialContacts.meetings)
            .filter(m => m.status === 'ACCEPTED' && (m.initiatorId === actorId || m.recipientId === actorId))
            .sort((a, b) => a.startsAt - b.startsAt || a.id.localeCompare(b.id));
        for (const m of meetings) {
            if (s.simMinute >= m.endsAt - s.socialContacts.config.durationMinutes - 1)
                continue;
            const path = route(s, person.contextId, m.venueContextId, cfg.maxRouteMinutes);
            if (!path)
                continue;
            // Keep enough time for an actual bilateral contact and a protected return.
            const back = route(s, m.venueContextId, routine.homeContextId, cfg.maxRouteMinutes);
            const needed = path.minutes + s.socialContacts.config.durationMinutes + 1;
            const budget = untilProtected(routine, s.simMinute) - cfg.commuteBufferMinutes;
            if (!back || needed + back.minutes > budget || s.simMinute + needed > m.endsAt)
                continue;
            if (s.simMinute + path.minutes + cfg.intervalMinutes + cfg.commuteBufferMinutes < m.startsAt)
                continue;
            if (path.path.length) {
                trace.choice = 'TRAVEL';
                trace.destinationId = m.venueContextId;
                trace.firstHopId = path.path[0];
            }
            trace.routinePhase = 'COMMUTE_MEETING';
            return trace;
        }
    }
    // A V10 visitor must have a fair opportunity for local objects/contacts to
    // fire before another discretionary trip. Never block protected commutes.
    const arrival = cfg.ruleVersion === 10 ? ledger.lastArrivals?.[actorId] : undefined;
    if (cfg.ruleVersion === 10 && arrival && phase === 'FREE' && currentVenue && arrival.contextId === person.contextId &&
        s.simMinute - arrival.at < cfg.minimumSocialMinutes)
        return trace;
    const effectiveThreshold = v9 && profile
        ? Math.max(10, Math.min(100, cfg.needThreshold + (profile.traits.initiative - profile.traits.quietPreference) * 3))
        : cfg.needThreshold;
    if (social > effectiveThreshold) {
        trace.choice = 'UNAVAILABLE';
        return trace;
    }
    const ownMem = s.memory?.byNpc[actorId]?.records ?? [];
    // This is the actor's private, still active first-hand record. Historic contact
    // rows only locate a remembered venue, never the partner's remote live presence.
    const remembered = Object.values(s.socialContacts?.records ?? {}).filter(r => (r.initiatorId === actorId || r.recipientId === actorId) && r.terminalEventId !== null &&
        (r.status === 'COMPLETED' || r.status === 'DECLINED') && r.endedAt !== null &&
        s.simMinute - r.endedAt <= 43200).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0) || a.id.localeCompare(b.id));
    for (const venue of cfg.venues) {
        if (venue.contextId === person.contextId)
            continue;
        const path = route(s, person.contextId, venue.contextId, cfg.maxRouteMinutes);
        if (!path || !path.path.length)
            continue;
        let positive = 0, risk = 0;
        const evidence = [];
        const counted = new Set();
        for (const r of remembered) {
            if (r.contextId !== venue.contextId)
                continue;
            const partner = r.initiatorId === actorId ? r.recipientId : r.initiatorId;
            if (counted.has(partner))
                continue;
            const proof = ownMem.find(m => m.sourceEventId === r.terminalEventId && m.subjectId === partner &&
                m.kind === 'EPISODE' && m.knowledgeType === 'EXPERIENCED' && m.status === 'CONFIRMED');
            if (!proof)
                continue;
            counted.add(partner);
            evidence.push(r.terminalEventId);
            const boundary = s.socialContacts && 'boundaries' in s.socialContacts && Object.hasOwn(s.socialContacts.boundaries, actorId) &&
                Object.hasOwn(s.socialContacts.boundaries[actorId], partner) ? s.socialContacts.boundaries[actorId][partner] : undefined;
            if (boundary?.stance === 'WITHDRAWN') {
                risk += v9 && profile ? 40 + (10 - profile.traits.uncertaintyTolerance) * 3 + profile.traits.quietPreference * 2 : 65;
            }
            else if (r.status === 'COMPLETED')
                positive += Math.max(1, 25 - Math.floor((s.simMinute - r.endedAt) / 1440));
        }
        const last = Object.hasOwn(ledger.lastDepartures, actorId) &&
            Object.hasOwn(ledger.lastDepartures[actorId], venue.contextId) ? ledger.lastDepartures[actorId][venue.contextId] : undefined;
        const recent = last !== undefined && s.simMinute - last < cfg.dwellMinutes ?
            Math.ceil(35 * (cfg.dwellMinutes - (s.simMinute - last)) / cfg.dwellMinutes) : 0;
        const v9Venue = v9 ? venue : null;
        const interestBonus = v9 && profile ? Math.min(24, (v9Venue?.tags ?? []).filter(t => profile.interests.includes(t)).length * 12) : 0;
        const noveltyBonus = v9 && profile && (last === undefined || s.simMinute - last >= cfg.dwellMinutes) ? profile.traits.curiosity * 2 : 0;
        const lowEnergyExtra = v9 && profile && energy < 50 ? Math.max(0, 5 - profile.traits.persistence) * 2 : 0;
        const effortCost = Math.ceil(path.minutes / 5) + Math.max(0, 40 - energy) + Math.floor(stress / 10) + lowEnergyExtra;
        const utility = venue.appeal + interestBonus + noveltyBonus + Math.floor((100 - social) / 5) + positive - risk - recent - effortCost;
        trace.options.push({ destinationId: venue.contextId, path: path.path, travelMinutes: path.minutes,
            venueAppeal: venue.appeal, rememberedPositive: positive, rememberedRisk: risk, recentVisitCost: recent, effortCost,
            utility, supportingEventIds: evidence, ...(v9 ? { interestBonus, noveltyBonus } : {}) });
    }
    trace.options.sort((a, b) => b.utility - a.utility || a.travelMinutes - b.travelMinutes ||
        a.destinationId.localeCompare(b.destinationId));
    const top = trace.options[0];
    if (top && top.utility > stayUtility) {
        if (routine && cfg.ruleVersion !== 1) {
            const home = route(s, top.destinationId, routine.homeContextId, cfg.maxRouteMinutes);
            const budget = untilProtected(routine, s.simMinute) - cfg.commuteBufferMinutes;
            if (!home || top.travelMinutes + cfg.minimumSocialMinutes + home.minutes > budget)
                return trace;
        }
        // A live accepted commitment near its due date is a hard scheduling guard,
        // independent of our softer venue utility. No implicit abandonment.
        const conflict = Object.values(s.socialCommitments?.records ?? {}).some(r => r.status === 'ACCEPTED' &&
            r.promisorId === actorId && r.dueAt <= s.simMinute + top.travelMinutes + cfg.intervalMinutes);
        if (!conflict) {
            trace.choice = 'TRAVEL';
            trace.destinationId = top.destinationId;
            trace.firstHopId = top.path[0];
        }
    }
    return trace;
}
export function ownSocialVisitDecision(s, actorId) {
    check(!!s.socialVisits && Object.hasOwn(s.people, actorId), 'Social visits not enabled');
    return clone(Object.hasOwn(s.socialVisits.lastDecisions, actorId) ? s.socialVisits.lastDecisions[actorId] : null);
}
export function nextSocialVisitChange(s, task) {
    // The visit decision reads all world structures but only advances this actor's
    // needs in its speculative time projection. Never copy the whole world here.
    const projected = { ...s, simMinute: task.at };
    if (hasMeasuredRest(projected.socialVisits?.config)) {
        projected.scheduler = { ...s.scheduler, agents: { ...s.scheduler.agents,
                [task.personId]: clone(s.scheduler.agents[task.personId]) } };
        accrueDomainNeeds(projected, task.personId, projected.scheduler.agents[task.personId], task.at);
    }
    const trace = evaluateSocialVisit(projected, task.personId);
    const hop = trace.firstHopId;
    const travel = hop ? s.contexts[s.people[task.personId].contextId]?.connections?.find(e => e.contextId === hop) : undefined;
    check(!hop || !!travel, 'No valid next physical link');
    return { type: 'SocialVisitConsideredV2', actorId: null, affectedIds: [task.personId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, taskId: task.id, at: task.at, personId: task.personId,
            nextHopContextId: hop, arriveAt: travel ? task.at + travel.minutes : null, trace } };
}
export function applySocialVisitChange(s, e) {
    const p = e.payload;
    const ledger = s.socialVisits;
    check(s.queue[0]?.id === p.taskId && s.queue[0]?.kind === 'VISIT_PLAN', 'Visit event has no queued cause');
    s.simMinute = p.at;
    s.queue.shift();
    s.scheduler.processedTasks++;
    if (hasMeasuredRest(ledger.config)) {
        const agent = s.scheduler.agents[p.personId];
        accrueDomainNeeds(s, p.personId, agent, p.at);
    }
    ledger.lastDecisions[p.personId] = clone(p.trace);
    if (ledger.config.ruleVersion !== 1 && !hasMeasuredRest(ledger.config) && p.trace.routinePhase === 'REST' &&
        s.people[p.personId].contextId === p.trace.protectedDestinationId && p.nextHopContextId === null &&
        (ledger.config.ruleVersion === 2 || (p.trace.choice === 'STAY' && s.scheduler.agents[p.personId].activity === 'WAIT' && !contactBusy(s, p.personId)))) {
        const needs = s.scheduler.agents[p.personId].needs;
        needs.energy = Math.min(100, needs.energy + 6);
        needs.stress = Math.max(0, needs.stress - 2);
    }
    const v10 = ledger.config.ruleVersion === 10;
    // V10 owns exactly one future planning timer per NPC. Legacy events and
    // queues replay unchanged; the timer cancellation is part of the reducer.
    if (v10)
        s.queue = s.queue.filter(t => t.kind !== 'VISIT_PLAN' || t.personId !== p.personId);
    let next = p.at + ledger.config.intervalMinutes;
    if (ledger.config.ruleVersion === 10 && p.trace.routinePhase === 'REST' && p.nextHopContextId === null) {
        const routine = ledger.config.routines.find((r) => r.personId === p.personId);
        if (routine) {
            const endIn = (routine.restEndMinute - clockMinute(p.at) + 1440) % 1440;
            if (endIn > 0)
                next = p.at + endIn;
        }
    }
    if (Number.isSafeInteger(next))
        s.queue.push({ id: s.scheduler.nextTaskId++, at: next, priority: 4,
            personId: p.personId, kind: 'VISIT_PLAN' });
    if (hasWorkTasks(ledger.config) && p.trace.routinePhase === 'WORK' && p.nextHopContextId === null &&
        s.people[p.personId].contextId === ledger.config.routines.find((x) => x.personId === p.personId)?.workContextId &&
        s.scheduler.agents[p.personId].activity === 'WAIT' && !contactBusy(s, p.personId) && !runningAction(s, p.personId)) {
        s.queue.push({ id: s.scheduler.nextTaskId++, at: p.at, priority: 5, personId: p.personId, kind: 'WORK_ACTION' });
    }
    if (p.nextHopContextId !== null && s.localSpace?.config.schemaVersion === 3) {
        queuePendingLocalExit(s, p.personId, p.nextHopContextId, 'SOCIAL', p.trace.destinationId);
    }
    else if (p.nextHopContextId !== null) {
        const agent = s.scheduler.agents[p.personId];
        agent.activity = 'TRAVEL';
        if (hasMeasuredRest(ledger.config))
            agent.updatedAt = p.at; // no cross-activity rest accrual
        agent.transit = { fromContextId: agent.contextId, toContextId: p.nextHopContextId,
            departAt: p.at, arriveAt: p.arriveAt };
        if (!Object.hasOwn(ledger.lastDepartures, p.personId))
            ledger.lastDepartures[p.personId] = {};
        // Only a final-hop arrival counts as a visit; intermediate steps do not
        // consume the destination's repeat-visit budget.
        if (p.trace.destinationId === p.nextHopContextId && ledger.config.venues.some(v => v.contextId === p.trace.destinationId))
            ledger.lastDepartures[p.personId][p.trace.destinationId] = p.at;
        s.queue.push({ id: s.scheduler.nextTaskId++, at: p.arriveAt, priority: 0,
            personId: p.personId, kind: 'ARRIVE' });
    }
    s.queue.sort((a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id);
}
export function validateSocialVisitState(s, configurationAlreadyChecked = false) {
    if (!s.socialVisits)
        return;
    const l = s.socialVisits;
    if (!configurationAlreadyChecked)
        validateSocialVisitConfig(l.config, Object.values(s.contexts), Object.keys(s.people), s.actions?.pack);
    check(l.schemaVersion === 1 && exact(l, ['schemaVersion', 'config', 'lastDecisions', 'lastDepartures', ...(hasWorkFairness(l.config) ? ['workFairness'] : []), ...(l.config.ruleVersion === 10 ? ['lastArrivals'] : [])]) &&
        isObj(l.lastDecisions) && isObj(l.lastDepartures), 'Invalid visit ledger');
    if (hasWorkFairness(l.config)) {
        const fairness = l.workFairness;
        const workers = l.config.routines.filter(r => r.workContextId).map(r => r.personId).sort();
        check(isObj(fairness) && exact(fairness, ['schemaVersion', 'starts', 'lastStartedAt']) &&
            fairness.schemaVersion === 1 && isObj(fairness.starts) && isObj(fairness.lastStartedAt) &&
            JSON.stringify(Object.keys(fairness.starts).sort()) === JSON.stringify(workers) &&
            JSON.stringify(Object.keys(fairness.lastStartedAt).sort()) === JSON.stringify(workers) &&
            workers.every(id => safe(fairness.starts[id], 0, s.version) &&
                (fairness.lastStartedAt[id] === null || safe(fairness.lastStartedAt[id], 0, s.simMinute)) &&
                (fairness.starts[id] === 0) === (fairness.lastStartedAt[id] === null)), 'Invalid fair work ledger');
    }
    else
        check(l.workFairness === undefined, 'Unexpected fairness state in legacy world');
    if (l.config.ruleVersion === 10) {
        check(isObj(l.lastArrivals), 'Missing V10 arrival ledger');
        for (const [actor, arrival] of Object.entries(l.lastArrivals))
            check(Object.hasOwn(s.people, actor) && isObj(arrival) && exact(arrival, ['contextId', 'at']) &&
                typeof arrival.contextId === 'string' && l.config.venues.some(v => v.contextId === arrival.contextId) &&
                safe(arrival.at, 0, s.simMinute), 'Invalid V10 arrival evidence');
        if (s.scheduler.enabled) {
            const count = new Map();
            for (const t of s.queue)
                if (t.kind === 'VISIT_PLAN')
                    count.set(t.personId, (count.get(t.personId) ?? 0) + 1);
            check([...count.values()].every(n => n <= 1), 'V10 has duplicate VISIT_PLAN timers');
        }
    }
    for (const [actor, trace] of Object.entries(l.lastDecisions)) {
        check(Object.hasOwn(s.people, actor) && isObj(trace) && trace.actorId === actor && safe(trace.at, 0, s.simMinute) &&
            ['TRAVEL', 'STAY', 'UNAVAILABLE'].includes(trace.choice) && Array.isArray(trace.options), 'Invalid visit trace');
    }
    for (const [actor, venues] of Object.entries(l.lastDepartures)) {
        check(Object.hasOwn(s.people, actor) && isObj(venues) && Object.keys(venues).length <= l.config.venues.length, 'Invalid visit history');
        for (const [venue, at] of Object.entries(venues))
            check(l.config.venues.some(v => v.contextId === venue) &&
                safe(at, 0, s.simMinute), 'Invalid visit origin');
    }
}
/** Called by the WORK_ACTION scheduler branch, never by the host or a provider. */
export function selectScheduledWork(s, personId, at) {
    const c = s.socialVisits?.config;
    if (c && c.ruleVersion >= 4) {
        const trace = evaluateWorkChoice(s, personId, at);
        return trace.selectedActionId ? { personId, actionId: trace.selectedActionId,
            ...(trace.selectedTargetId ? { targetId: trace.selectedTargetId } : {}) } : null;
    }
    if (c?.ruleVersion !== 3)
        return null;
    const r = c.routines.find(x => x.personId === personId);
    const x = c.workTasks.find(x => x.personId === personId);
    if (!r || !x || dailyPhase(r, at) !== 'WORK' || s.people[personId]?.contextId !== r.workContextId)
        return null;
    if (s.worldInteractions && !objectOffersAction(s, personId, x.actionId, x.targetId ?? null))
        return null;
    const agent = s.scheduler.agents[personId];
    if (!agent || agent.transit || agent.activity !== 'WAIT' || agent.needs.energy < c.minimumWorkEnergy ||
        contactBusy(s, personId) || runningAction(s, personId))
        return null;
    const definition = s.actions?.pack.actions.find(a => a.id === x.actionId);
    if (!definition || clockMinute(at) + definition.durationMinutes + c.workBufferMinutes > r.workEndMinute)
        return null;
    const projected = clone(s);
    projected.simMinute = at;
    try {
        previewRegisteredEffects(projected, personId, x.actionId, x.targetId ?? null);
    }
    catch {
        return null;
    }
    // Accepted obligations near their due time must not be displaced by optional work.
    const buffer = c.workBufferMinutes;
    if (Object.values(s.socialCommitments?.records ?? {}).some(agreement => {
        if (agreement.status !== 'ACCEPTED' || agreement.promisorId !== personId)
            return false;
        // The same verified task may honor this promise on time; do not block it.
        if (agreement.actionId === x.actionId && agreement.targetId === (x.targetId ?? null) &&
            agreement.contextId === r.workContextId && at + definition.durationMinutes <= agreement.dueAt)
            return false;
        return agreement.dueAt <= at + definition.durationMinutes + buffer;
    }))
        return null;
    return clone(x);
}
/** Candidate eligibility excludes fairness itself so arbitration never recurses.
 * Only same-target, co-located, awake, capable workers can claim the next turn. */
function fairnessCompetitorReady(s, personId, assignment, at) {
    const cfg = s.socialVisits?.config;
    if (!hasWorkFairness(cfg) || !assignment.targetId)
        return false;
    const routine = cfg.routines.find(r => r.personId === personId);
    const agent = s.scheduler.agents[personId];
    const definition = s.actions?.pack.actions.find(a => a.id === assignment.actionId);
    if (!routine || !agent || !definition || dailyPhase(routine, at) !== 'WORK' ||
        s.people[personId]?.contextId !== routine.workContextId || agent.activity !== 'WAIT' ||
        agent.transit || runningAction(s, personId) || contactBusy(s, personId) ||
        agent.needs.energy < cfg.minimumWorkEnergy ||
        clockMinute(at) + definition.durationMinutes + cfg.workBufferMinutes > routine.workEndMinute ||
        (s.worldInteractions && !objectOffersAction(s, personId, assignment.actionId, assignment.targetId)))
        return false;
    const blocked = Object.values(s.socialCommitments?.records ?? {}).some(c => {
        if (c.status !== 'ACCEPTED' || c.promisorId !== personId)
            return false;
        if (c.actionId === assignment.actionId && c.targetId === assignment.targetId &&
            c.contextId === routine.workContextId && at + definition.durationMinutes <= c.dueAt)
            return false;
        return c.dueAt <= at + definition.durationMinutes + cfg.workBufferMinutes;
    });
    if (blocked)
        return false;
    // Work must also clear the actor's *own* utility threshold. Someone who
    // would never choose this target must not block a motivated coworker.
    const choice = evaluateWorkChoice(s, personId, at, true, true);
    return choice.selectedTargetId === assignment.targetId;
}
function fairnessWinner(s, assignment, at) {
    const cfg = s.socialVisits?.config;
    if (!hasWorkFairness(cfg) || !assignment.targetId)
        return null;
    const ledger = s.socialVisits.workFairness;
    const ids = new Set();
    for (const candidate of cfg.workTasks) {
        if (candidate.targetId !== assignment.targetId || ids.has(candidate.personId))
            continue;
        if (fairnessCompetitorReady(s, candidate.personId, candidate, at))
            ids.add(candidate.personId);
    }
    return [...ids].sort((a, b) => ledger.starts[a] - ledger.starts[b] ||
        (ledger.lastStartedAt[a] ?? -1) - (ledger.lastStartedAt[b] ?? -1) || a.localeCompare(b))[0] ?? null;
}
/** V7+ only: choose at most one willing recipient when a shared work target
 * becomes free. This is a read-only advisory decision, NOT a reservation:
 * the queued WORK_ACTION must still pass every gate at execution time. */
export function selectWorkReleaseRecipient(s, targetId, at) {
    if (!hasSingleFairRelease(s.socialVisits?.config))
        return null;
    const config = s.socialVisits.config;
    if (!hasWorkTasks(config))
        return null;
    const assignment = config.workTasks.find(x => x.targetId === targetId);
    if (!assignment)
        return null;
    // The event reducer has not advanced to the future retry timestamp yet.
    // Keep projections local: never mutate the journal-derived source state.
    // Arbitration only reads the projection. Sharing its immutable subtrees is
    // safe; fairnessWinner is responsible for local copies when accruing needs.
    const projected = { ...s, simMinute: at };
    return fairnessWinner(projected, assignment, at);
}
/** Private, read-only V4+ work planner. Re-run at each WORK_ACTION task to replan
 * against canonical resources, fatigue, shift boundaries and new commitments.
 * A valid action is never a proof of a future completion. */
export function evaluateWorkChoice(s, personId, at = s.simMinute, ignoreFairness = false, alreadyProjected = false) {
    const cfg = s.socialVisits?.config;
    check(hasWorkChoice(cfg) && Object.hasOwn(s.people, personId), 'Goal-oriented work rule is not enabled');
    // The internal arbitration pass already owns a read-only projected state.
    // Reusing it avoids cloning the entire journal projection for every contender.
    // A fairness arbitration may share its read-only projected state between contenders.
    // V8+ needs accrue on a private agent copy, never on the shared competitor state.
    // Work choice is a read-only trace. Only V8+'s projected needs need a
    // private copy of the actor; shared world maps are never mutated.
    const v8Plus = hasTemporalConsistencyV8(cfg);
    const v9 = hasIndividualBehaviorV9(cfg);
    const state = v8Plus ? {
        ...s, ...(!alreadyProjected ? { simMinute: at } : {}),
        scheduler: { ...s.scheduler, agents: { ...s.scheduler.agents, [personId]: clone(s.scheduler.agents[personId]) } }
    } : alreadyProjected ? s : { ...s, simMinute: at };
    if (!alreadyProjected || v8Plus)
        state.simMinute = at;
    if (v8Plus && state.scheduler.agents[personId])
        accrueDomainNeeds(state, personId, state.scheduler.agents[personId], at);
    const r = cfg.routines.find(x => x.personId === personId);
    const agent = state.scheduler.agents[personId];
    const energy = agent?.needs.energy ?? 0;
    const phase = r ? dailyPhase(r, at) : null;
    const result = { actorId: personId, at, contextId: state.people[personId].contextId,
        energy, phase, selectedActionId: null, selectedTargetId: null, reason: 'NO_ELIGIBLE_TASK', options: [] };
    if (!r || !agent || !state.scheduler.enabled || phase !== 'WORK' || state.people[personId].contextId !== r.workContextId ||
        agent.transit || agent.activity !== 'WAIT' || energy < cfg.minimumWorkEnergy ||
        runningAction(state, personId) || contactBusy(state, personId)) {
        result.reason = 'WORK_UNAVAILABLE';
        return result;
    }
    const policy = cfg.workChoice;
    const workerProfile = v9 ? effectiveDomainProfile(state, personId) : undefined;
    const lastWorkAction = v9 ? recentActionExecutions(state)
        .filter(e => e.actorId === personId && e.id.startsWith('work-') && e.status === 'COMPLETED')
        .sort((a, b) => b.finishesAt - a.finishesAt || b.id.localeCompare(a.id))[0]?.actionId ?? null : null;
    const effectiveEnergyPenalty = policy.energyPenalty + (workerProfile ? Math.floor((10 - workerProfile.traits.persistence) / 3) : 0);
    const effectiveDurationPenalty = policy.durationPenalty + (workerProfile ? Math.floor(workerProfile.traits.curiosity / 4) : 0);
    const goals = state.planning?.goals.filter(g => !g.personIds || g.personIds.includes(personId)) ?? [];
    const priorities = (state.planning && 'goalPriorities' in state.planning) ? state.planning.goalPriorities : [];
    const winnerForTarget = new Map();
    for (const assignment of cfg.workTasks.filter(x => x.personId === personId)) {
        const definition = state.actions?.pack.actions.find(x => x.id === assignment.actionId);
        const opt = { actionId: assignment.actionId, targetId: assignment.targetId ?? null,
            eligible: false, whyNot: null, goalProgress: 0, promiseValue: 0, energyCost: 0, fatigueCost: 0,
            timeCost: 0, utility: null, supportingCommitmentIds: [] };
        result.options.push(opt);
        if (state.worldInteractions && !objectOffersAction(state, personId, assignment.actionId, assignment.targetId ?? null)) {
            opt.whyNot = 'WORK_OBJECT_UNAVAILABLE';
            continue;
        }
        if (!definition || clockMinute(at) + definition.durationMinutes + cfg.workBufferMinutes > r.workEndMinute) {
            opt.whyNot = 'SHIFT_WINDOW';
            continue;
        }
        let projected;
        try {
            projected = previewRegisteredEffects(state, personId, assignment.actionId, assignment.targetId ?? null);
        }
        catch (e) {
            opt.whyNot = (e instanceof WorldError) ? e.code : 'INVALID_ACTION';
            continue;
        }
        const promises = Object.values(state.socialCommitments?.records ?? {}).filter(x => x.status === 'ACCEPTED' && x.promisorId === personId);
        const matching = promises.filter(x => x.actionId === assignment.actionId &&
            x.targetId === (assignment.targetId ?? null) && x.contextId === r.workContextId &&
            at + definition.durationMinutes <= x.dueAt);
        const competing = promises.some(x => !matching.some(y => y.id === x.id) &&
            x.dueAt <= at + definition.durationMinutes + cfg.workBufferMinutes);
        if (competing) {
            opt.whyNot = 'PROMISE_CONFLICT';
            continue;
        }
        opt.supportingCommitmentIds = matching.map(x => x.id).sort();
        // A distant promise is not automatically more urgent than today's personal goals.
        const urgent = matching.filter(x => x.dueAt <= at + definition.durationMinutes + cfg.intervalMinutes + cfg.workBufferMinutes);
        opt.promiseValue = Math.min(3, urgent.length) * policy.promiseBonus;
        let progress = 0;
        for (const g of goals) {
            const weight = (priorities.find(x => x.personId === personId && x.goalId === g.id)?.multiplier ?? 1) * g.weight;
            for (const e of projected) {
                if (e.scope !== g.scope || e.key !== g.key)
                    continue;
                // Each term is grounded in the *actual* actor/target preview; never other NPCs.
                const gain = Math.abs(e.before - g.desired) - Math.abs(e.after - g.desired);
                progress += gain * weight * policy.goalWeight;
            }
        }
        opt.goalProgress = progress;
        const energyEffects = projected.filter(x => x.scope === 'NEED' && x.key === 'energy');
        opt.energyCost = energyEffects.reduce((n, e) => n + Math.max(0, e.before - e.after), 0) * effectiveEnergyPenalty;
        opt.fatigueCost = Math.ceil(Math.max(0, 40 - energy) * Math.max(1, energyEffects.reduce((n, e) => n + Math.max(0, e.before - e.after), 0)) * policy.fatiguePenalty / 10);
        opt.timeCost = Math.ceil(definition.durationMinutes / 10) * effectiveDurationPenalty;
        const varietyBonus = v9 && workerProfile && lastWorkAction && lastWorkAction !== assignment.actionId
            ? (workerProfile.traits.curiosity - workerProfile.traits.persistence) * 3 : 0;
        if (v9)
            opt.varietyBonus = varietyBonus;
        opt.utility = opt.goalProgress + opt.promiseValue + varietyBonus - opt.energyCost - opt.fatigueCost - opt.timeCost;
        if (hasWorkFairness(cfg) && !ignoreFairness && assignment.targetId) {
            if (!winnerForTarget.has(assignment.targetId))
                winnerForTarget.set(assignment.targetId, fairnessWinner(state, assignment, at));
            if (winnerForTarget.get(assignment.targetId) !== personId) {
                opt.whyNot = 'FAIR_TURN_WAIT';
                opt.utility = null;
                continue;
            }
        }
        opt.eligible = true;
    }
    result.options.sort((a, b) => (b.utility ?? -Infinity) - (a.utility ?? -Infinity) ||
        a.actionId.localeCompare(b.actionId) || String(a.targetId ?? '').localeCompare(String(b.targetId ?? '')));
    const best = result.options.find(x => x.eligible && x.utility !== null && x.utility >= policy.minUtility);
    if (best) {
        result.selectedActionId = best.actionId;
        result.selectedTargetId = best.targetId;
        result.reason = 'SELECTED';
    }
    else if (result.options.some(x => x.eligible))
        result.reason = 'UTILITY_BELOW_MINIMUM';
    return result;
}
