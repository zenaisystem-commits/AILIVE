import { clone } from './canonical.js';
import { WorldError } from './types.js';
/** P0.8b: explicitly enabled, replayable, first-hand *passive* expectations and contact habit. */
export const LEARNING_SCHEMA_VERSION = 1;
export const LEARNING_RULE_VERSION = 1;
export const LEARNING_EVIDENCE_LIMIT = 8;
export const LEARNING_COUNTERPART_LIMIT = 16;
export const LEARNING_MIN_OBSERVATIONS = 3;
const WEEK = 7 * 24 * 60;
function valid(condition, message) {
    if (!condition)
        throw new WorldError('INVALID_LEARNING', message);
}
const integer = (n) => Number.isSafeInteger(n);
const minute = (n) => integer(n) && n >= 0;
const bounded = (n) => integer(n) && n >= -100 && n <= 100;
const eventSeq = (worldId, eventId) => {
    valid(typeof eventId === 'string' && eventId.startsWith(`${worldId}:`), 'Invalid learning evidence ID');
    const seq = Number(eventId.slice(worldId.length + 1));
    valid(minute(seq) && seq > 0 && eventId === `${worldId}:${seq}`, 'Invalid learning evidence sequence');
    return seq;
};
const approach = (from, to, divisor) => {
    const diff = to - from;
    if (diff === 0)
        return from;
    const step = Math.trunc(diff / divisor) || Math.sign(diff);
    return Math.max(-100, Math.min(100, from + step));
};
/** Read-time fading: each complete week reduces magnitude by at least one point.
 * Does not generate events, negative experiences, or mutate the world during idle time. */
export function fadedScore(score, lastAt, at) {
    valid(bounded(score) && minute(lastAt) && minute(at) && at >= lastAt, 'Invalid expectation fade inputs');
    let n = score;
    for (let w = 0; w < Math.min(100, Math.floor((at - lastAt) / WEEK)) && n !== 0; w++) {
        n -= Math.sign(n) * Math.max(1, Math.floor(Math.abs(n) / 10));
    }
    return n;
}
const freshHabit = () => ({ observations: 0, tendency: 0, warmupSum: 0,
    lastAt: null, lastEventId: null, evidenceIds: [] });
const addEvidence = (arr, eventId) => {
    arr.push(eventId);
    if (arr.length > LEARNING_EVIDENCE_LIMIT)
        arr.shift();
};
export function prepareLearningEnable(state) {
    valid(state.characters !== undefined && state.appraisals !== undefined, 'Learning requires enabled verified first-hand appraisals');
    valid(state.learning === undefined, 'Learning already enabled');
    return { type: 'ExperienceLearningEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL',
        payload: { schemaVersion: 1, ruleVersion: 1 } };
}
export function initialLearningState(state, eventId) {
    valid(state.characters !== undefined && state.appraisals !== undefined, 'Missing appraisal foundation');
    return { schemaVersion: 1, ruleVersion: 1, enabledByEventId: eventId,
        byNpc: Object.fromEntries(state.characters.profiles.map(p => [p.personId,
            { expectations: {}, contactHabit: freshHabit() }])) };
}
/** Pure transition for one verified, newly committed appraisal.
 * Existing baseline traits, relationship scores, needs, RNG and decisions are never read or changed. */
export function learnFromAppraisal(npc, a) {
    valid(bounded(a.valence) && minute(a.at) && typeof a.sourceEventId === 'string', 'Invalid observed appraisal');
    valid(typeof a.counterpartId === 'string' && a.counterpartId.length > 0 &&
        !['__proto__', 'constructor', 'prototype'].includes(a.counterpartId), 'Unsafe counterpart identifier');
    let exp = Object.hasOwn(npc.expectations, a.counterpartId) ? npc.expectations[a.counterpartId] : undefined;
    if (!exp) {
        // Deterministic bounded LRU by actual encounter time, then counterpart ID.
        if (Object.keys(npc.expectations).length >= LEARNING_COUNTERPART_LIMIT) {
            const oldest = Object.values(npc.expectations).sort((x, y) => x.lastAt - y.lastAt || (x.counterpartId < y.counterpartId ? -1 : x.counterpartId > y.counterpartId ? 1 : 0))[0];
            delete npc.expectations[oldest.counterpartId];
        }
        exp = { counterpartId: a.counterpartId, observations: 0, score: 0, lastAt: a.at,
            lastEventId: a.sourceEventId, evidenceIds: [] };
        npc.expectations[a.counterpartId] = exp;
    }
    valid(a.at >= exp.lastAt && exp.observations < Number.MAX_SAFE_INTEGER &&
        (exp.observations === 0 || exp.lastEventId !== a.sourceEventId), 'Duplicate/out-of-order/overflow expectation');
    const oldScore = fadedScore(exp.score, exp.lastAt, a.at);
    exp.score = approach(oldScore, a.valence, 8);
    exp.observations++;
    exp.lastAt = a.at;
    exp.lastEventId = a.sourceEventId;
    addEvidence(exp.evidenceIds, a.sourceEventId);
    const h = npc.contactHabit;
    valid(h.observations < Number.MAX_SAFE_INTEGER && (h.lastAt === null || a.at >= h.lastAt), 'Out-of-order/overflow contact habit');
    if (h.observations < LEARNING_MIN_OBSERVATIONS - 1) {
        h.warmupSum += a.valence;
    }
    else if (h.observations === LEARNING_MIN_OBSERVATIONS - 1) {
        // Three observed meetings are required before a general tendency can emerge.
        h.tendency = Math.trunc((h.warmupSum + a.valence) / 12);
        h.warmupSum = 0;
    }
    else
        h.tendency = approach(fadedScore(h.tendency, h.lastAt, a.at), a.valence, 12);
    h.observations++;
    h.lastAt = a.at;
    h.lastEventId = a.sourceEventId;
    addEvidence(h.evidenceIds, a.sourceEventId);
}
/** Reducer-only. Called *after* P0.8a recorded both participants of a verified encounter. */
export function recordEncounterLearning(state, event) {
    if (!state.learning)
        return;
    valid(event.type === 'SocialEncountered' && event.visibility === 'PRIVATE', 'Only real NPC meetings teach');
    for (const personId of [String(event.payload.initiatorId), String(event.payload.partnerId)]) {
        const latest = state.appraisals?.byNpc[personId]?.recent.at(-1);
        const npc = state.learning.byNpc[personId];
        valid(npc && latest?.sourceEventId === event.eventId && latest.personId === personId, 'Learning requires new first-hand appraisal from this committed encounter');
        learnFromAppraisal(npc, latest);
    }
}
/** Developer-only projection. Current scores fade at the requested simulation time, without persisting a new experience. */
export function learningDebugView(state, personId) {
    valid(state.people[personId]?.kind === 'NPC' && !!state.learning?.byNpc[personId], 'No enabled NPC learning model');
    const npc = state.learning.byNpc[personId];
    const now = state.simMinute;
    return clone({ schemaVersion: 1, ruleVersion: 1, personId, at: now,
        expectations: Object.fromEntries(Object.entries(npc.expectations).map(([id, e]) => [id,
            { ...e, effectiveScore: fadedScore(e.score, e.lastAt, now), established: e.observations >= LEARNING_MIN_OBSERVATIONS }])),
        contactHabit: { ...npc.contactHabit, effectiveTendency: npc.contactHabit.lastAt === null ? 0 :
                fadedScore(npc.contactHabit.tendency, npc.contactHabit.lastAt, now),
            established: npc.contactHabit.observations >= LEARNING_MIN_OBSERVATIONS } });
}
export function validateLearningState(state) {
    const learning = state.learning;
    if (learning === undefined)
        return;
    valid(learning && learning.schemaVersion === 1 && learning.ruleVersion === 1 &&
        state.characters !== undefined && state.appraisals !== undefined &&
        typeof learning.enabledByEventId === 'string' && learning.byNpc &&
        typeof learning.byNpc === 'object' && !Array.isArray(learning.byNpc), 'Invalid learning state');
    const enabledSeq = eventSeq(state.worldId, learning.enabledByEventId);
    const appraisalSeq = eventSeq(state.worldId, state.appraisals.enabledByEventId);
    valid(enabledSeq > appraisalSeq && enabledSeq <= state.version, 'Learning opt-in must follow appraisal opt-in');
    const npcIds = state.characters.profiles.map(p => p.personId).sort();
    valid(Object.keys(learning.byNpc).sort().join('|') === npcIds.join('|'), 'Unknown, missing or avatar learning ledger');
    const validateRefs = (ids, count, lastEventId) => {
        valid(Array.isArray(ids) && ids.length > 0 && ids.length <= LEARNING_EVIDENCE_LIMIT && ids.length <= count, 'Invalid bounded learning evidence');
        let prior = enabledSeq;
        for (const id of ids) {
            const seq = eventSeq(state.worldId, id);
            valid(seq > prior && seq <= state.version, 'Learning evidence out of order');
            prior = seq;
        }
        valid(ids.at(-1) === lastEventId, 'Learning source/head mismatch');
    };
    for (const [personId, npc] of Object.entries(learning.byNpc)) {
        valid(npc && npc.expectations && typeof npc.expectations === 'object' && !Array.isArray(npc.expectations) &&
            Object.keys(npc.expectations).length <= LEARNING_COUNTERPART_LIMIT && npc.contactHabit, 'Invalid NPC learning model');
        const appraisalCount = state.appraisals.byNpc[personId].count;
        const h = npc.contactHabit;
        valid(minute(h.observations) && h.observations <= appraisalCount && bounded(h.tendency) &&
            integer(h.warmupSum) && h.warmupSum >= -200 && h.warmupSum <= 200, 'Invalid learned contact habit');
        if (h.observations === 0) {
            valid(h.tendency === 0 && h.warmupSum === 0 && h.lastAt === null && h.lastEventId === null &&
                Array.isArray(h.evidenceIds) && h.evidenceIds.length === 0, 'Invented zero-experience habit');
        }
        else {
            valid(minute(h.lastAt) && h.lastAt <= state.simMinute && typeof h.lastEventId === 'string', 'Invalid habit time/source');
            validateRefs(h.evidenceIds, h.observations, h.lastEventId);
            valid(h.observations >= LEARNING_MIN_OBSERVATIONS || h.tendency === 0, 'Habit formed from fewer than three experiences');
            if (h.observations >= LEARNING_MIN_OBSERVATIONS)
                valid(h.warmupSum === 0, 'Invalid habit warmup phase');
        }
        let tracked = 0;
        for (const [id, e] of Object.entries(npc.expectations)) {
            valid(state.people[id]?.kind === 'NPC' && id !== personId && e && e.counterpartId === id &&
                minute(e.observations) && e.observations > 0 && e.observations <= h.observations &&
                bounded(e.score) && minute(e.lastAt) && e.lastAt <= state.simMinute &&
                typeof e.lastEventId === 'string', 'Invalid counterpart expectation');
            validateRefs(e.evidenceIds, e.observations, e.lastEventId);
            tracked += e.observations;
        }
        valid(tracked <= h.observations, 'Expectations exceed witnessed events');
        if (h.observations > 0)
            valid(Object.keys(npc.expectations).length > 0, 'Missing counterpart after learning');
    }
}
