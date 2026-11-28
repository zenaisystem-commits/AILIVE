import { sameExperiencedEpisode, validateSocialExperiences } from './social-experience.js';
import { GRAPH_EVENTS, prepareGraphEvent, applyGraphEvent, recognizeGraphContact, validateGraph } from './social-graph.js';
import { prepareLifecycleEnable, prepareTierChange, applyLifecycleEvent, validateContactLifecycle } from './contact-lifecycle.js';
import { prepareLightPresenceEnable, prepareLightPresenceTick, applyLightPresenceEvent, validateLightPresence } from './light-presence.js';
import { prepareGuestWitness, applyGuestWitness, validateWitnesses } from './observed-presence.js';
import { clone } from './canonical.js';
import { applySocialNetwork, prepareSocialNetwork, prepareCharacterSketch, prepareContactDeparture, applySocialNetworkLifecycle, markActualContact } from './social-network.js';
import { WorldError } from './types.js';
import { profileFor } from './personality.js';
import { prepareGuestIntroduction, prepareGuestMeeting, prepareGuestRelocation, applyGuestEvent, maybeDiscoverGuest, validatePopulation } from './population.js';
import { prepareOriginsEnable, prepareOpportunity, prepareContactRecognition, applySocialOrigin, validateOrigins } from './social-opportunity.js';
import { NEEDS, localTime, moodAt, validateTimezone } from './daily-life.js';
import { recordDevelopment, validateAdaptation } from './adaptation.js';
import { addMemory, memoryFromEvent, consolidateMemory, biographyClaim } from './memory.js';
import { applyCommunication, localMessage, quiet, same } from './communication.js';
export const INTELLIGENCE_EVENTS = new Set([...GRAPH_EVENTS, 'ContactLifecycleEnabled', 'ContactTierChanged', 'LightPresenceEnabled', 'LightPresenceTicked', 'GuestPresenceWitnessed', 'SocialNetworkConfigured', 'CharacterSketchRegistered', 'ContactDeparted', 'GuestIntroduced', 'GuestMetAgain', 'GuestRelocated', 'SocialOriginsEnabled', 'SocialOpportunityOpened', 'SocialContactRecognized', 'SocialIntelligenceEnabled', 'SocialInteractionRecorded', 'MemoryClaimRecorded',
    'MessageScheduled', 'MessageDelivered', 'MessageExpired', 'AICallReserved', 'AIGenerationRecorded']);
export function ensure(ok, message) { if (!ok)
    throw new WorldError('INVALID_INTELLIGENCE', message); }
const integer = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const text = (s, max = 2000) => typeof s === 'string' && s.length > 0 && s.length <= max;
const strings = (v, max = 20) => Array.isArray(v) && v.length <= max && v.every(x => text(x, 1000));
function exact(value, keys) { ensure(value && typeof value === 'object' && !Array.isArray(value) && same(Object.keys(value).sort(), keys.sort()), 'Unknown or missing fields'); }
export function validateIntelligenceConfig(state, c) {
    exact(c, ['epochMs', 'identities', 'initiativeLimit', 'initiativeGap', 'quietStart', 'quietEnd', 'responseScale', 'maxPending', 'moodDecayMinutes', 'weights']);
    ensure(integer(c.epochMs, 0, 8000000000000000) && Array.isArray(c.identities), 'Invalid epoch/identities');
    ensure(same(c.identities.map(i => i.personId).sort(), Object.values(state.people).filter(p => p.kind === 'NPC').map(p => p.id).sort()), 'Identity population must match NPCs');
    for (const i of c.identities) {
        const keys = ['personId', 'age', 'biography', 'past', 'values', 'interests', 'dislikes', 'boundaries', 'communication', 'timezone', 'sleepAt', 'wakeAt', 'habits'];
        if (i.nickname !== undefined)
            keys.push('nickname');
        exact(i, keys);
        ensure(integer(i.age, 18, 120) && text(i.biography) && [i.past, i.values, i.interests, i.dislikes, i.boundaries, i.habits].every(v => strings(v)), 'Invalid identity');
        ensure(i.nickname === undefined || text(i.nickname, 80), 'Invalid nickname');
        ensure(integer(i.sleepAt, 0, 1439) && integer(i.wakeAt, 0, 1439) && i.sleepAt !== i.wakeAt && text(i.timezone, 100), 'Invalid daily rhythm');
        try {
            validateTimezone(i.timezone);
        }
        catch {
            ensure(false, 'Unknown timezone');
        }
        exact(i.communication, ['brevity', 'delayMinutes']);
        ensure(integer(i.communication.brevity, 0, 100) && integer(i.communication.delayMinutes, 1, 240), 'Invalid communication style');
    }
    ensure(integer(c.initiativeLimit, 0, 8) && integer(c.initiativeGap, 60, 10080) && integer(c.quietStart, 0, 1439) && integer(c.quietEnd, 0, 1439) &&
        Number.isFinite(c.responseScale) && c.responseScale >= 0 && c.responseScale <= 10 && integer(c.maxPending, 1, 64) && integer(c.moodDecayMinutes, 30, 10080), 'Invalid limits');
    exact(c.weights, ['needs', 'goals', 'personality', 'social', 'context', 'switchCost']);
    ensure(Object.values(c.weights).every(x => Number.isFinite(x) && x >= 0 && x <= 100), 'Invalid utility weights');
}
export function prepareIntelligenceEnable(state, config) {
    ensure(state.scheduler.enabled && state.characters && !state.intelligence, 'Requires scheduler, profiles and explicit first opt-in');
    validateIntelligenceConfig(state, config);
    return { type: 'SocialIntelligenceEnabled', actorId: null, affectedIds: [], visibility: 'INTERNAL', payload: { schemaVersion: 1, ruleVersion: 1, config: clone(config) } };
}
export function initialIntelligence(state, config, event) {
    const s = { schemaVersion: 1, ruleVersion: 1, enabledByEventId: event.eventId, config: clone(config), mood: {}, memories: {}, dimensions: {}, decisions: {},
        goals: {}, lastActivity: {}, initiative: {}, conversations: [], pending: [], lastConsolidatedDay: {}, generations: {},
        ai: { attempts: 0, successes: 0, fallbacks: 0, errors: 0, reservedTokens: 0, reservations: {} } };
    state.intelligence = s;
    for (const i of config.identities) {
        const id = i.personId, a = state.scheduler.agents[id];
        Object.assign(a.needs, { hunger: 70, rest: a.needs.energy, entertainment: 60, comfort: 65, autonomy: 70 });
        s.mood[id] = { pleasure: 0, arousal: 0, dominance: 0, updatedAt: state.simMinute };
        s.decisions[id] = [];
        s.lastActivity[id] = { activity: a.activity, since: state.simMinute };
        s.goals[id] = state.people[id].goals.map((label, index) => ({ id: `personal:${id}:${index}`, label, minutes: 0, targetMinutes: 600 }));
        s.initiative[id] = { day: '', count: 0, lastAt: state.simMinute - config.initiativeGap, usedMemoryIds: [] };
        for (const [topic, summary] of [['biography', i.biography], ['occupation', state.people[id].job], ...i.past.map((x, n) => [`past:${n}`, x])]) {
            const m = memoryFromEvent(state, event, id, summary, [id], 'confirmed', 80, 0, topic === 'occupation' ? 'semantic' : 'autobiographical', topic);
            m.id = `identity:${id}:${topic}`;
            addMemory(state, m);
        }
    }
    return s;
}
export function prepareInteraction(state, actorId, partnerId, kind) {
    ensure(state.intelligence && actorId !== partnerId && state.people[actorId]?.kind === 'NPC' && state.people[partnerId]?.kind === 'NPC' &&
        ['CONVERSATION', 'SUPPORT', 'CONFLICT', 'PROMISE_BROKEN', 'MEETING'].includes(kind), 'Only supported NPC-NPC interactions');
    return { type: 'SocialInteractionRecorded', actorId, affectedIds: [actorId, partnerId], visibility: 'PRIVATE', payload: { actorId, partnerId, kind } };
}
function socialExperience(state, event, a, b, kind, adjustBase = true) {
    const s = state.intelligence, negative = kind === 'CONFLICT' || kind === 'PROMISE_BROKEN';
    markActualContact(state, a, b);
    if (negative || kind === 'SUPPORT')
        for (const who of [a, b])
            recordDevelopment(state, who, event.eventId, negative ? 'NEGATIVE' : 'SUPPORT');
    for (const [owner, other] of [[a, b], [b, a]]) {
        const p = profileFor(state, owner), n = state.scheduler.agents[owner].needs;
        const valence = negative ? -(30 + p.traits.quietPreference * 3 + (owner === b ? 8 : 0)) :
            Math.max(5, 20 + p.traits.initiative * 3 + Math.floor((100 - n.social) / 4) - Math.floor(n.stress / 4));
        const mood = moodAt(s.mood[owner], state.simMinute, s.config.moodDecayMinutes);
        const bounded = (x) => Math.max(-100, Math.min(100, Math.round(x)));
        mood.pleasure = bounded(mood.pleasure + valence * .5);
        mood.arousal = bounded(mood.arousal + (negative ? 25 : 8));
        mood.dominance = bounded(mood.dominance + (negative ? -10 : 5));
        s.mood[owner] = mood;
        n.social = Math.min(100, n.social + (negative ? 0 : 15));
        n.stress = Math.max(0, Math.min(100, n.stress + (negative ? 15 : -8)));
        let r = state.relationships.find(r => r.fromId === owner && r.toId === other);
        if (!r) {
            r = { fromId: owner, toId: other, familiarity: 0, sympathy: 0, trust: 0 };
            state.relationships.push(r);
        }
        if (adjustBase) {
            r.familiarity = Math.min(100, r.familiarity + 2);
            r.sympathy = bounded(r.sympathy + Math.round(valence / 12));
            r.trust = bounded(r.trust + (negative ? -4 : 2));
        }
        const key = `${owner}:${other}`, d = s.dimensions[key] ?? { respect: 0, attraction: 0, tension: 0, reciprocity: 0 };
        d.respect = bounded(d.respect + (negative ? -2 : 2));
        d.tension = Math.max(0, Math.min(100, d.tension + (negative ? 20 : -8)));
        d.reciprocity = bounded(d.reciprocity + (kind === 'SUPPORT' ? (owner === a ? -2 : 5) : 1));
        s.dimensions[key] = d;
        const summaries = { CONVERSATION: 'Wir haben uns unterhalten.', SUPPORT: 'Wir haben eine Unterstützung erlebt.', CONFLICT: 'Wir haben einen Konflikt erlebt.', PROMISE_BROKEN: 'Ein Versprechen zwischen uns wurde gebrochen.', MEETING: 'Wir haben uns wieder getroffen.' };
        addMemory(state, memoryFromEvent(state, event, owner, summaries[kind], [owner, other], 'experienced', negative ? 85 : 65, valence, 'episodic', kind));
    }
}
/** All extensions are derived from their committed cause; replay never calls providers or a clock. */
export function applyIntelligenceEvent(state, e, before) {
    const p = e.payload;
    if (GRAPH_EVENTS.has(e.type)) {
        applyGraphEvent(state, e);
        return;
    }
    if (['ContactLifecycleEnabled', 'ContactTierChanged'].includes(e.type)) {
        applyLifecycleEvent(state, e);
        return;
    }
    if (['LightPresenceEnabled', 'LightPresenceTicked'].includes(e.type)) {
        applyLightPresenceEvent(state, e);
        return;
    }
    if (e.type === 'GuestPresenceWitnessed') {
        applyGuestWitness(state, e);
        return;
    }
    if (e.type === 'SocialIntelligenceEnabled') {
        initialIntelligence(state, p.config, e);
        return;
    }
    const s = state.intelligence;
    if (!s)
        return;
    if (e.type === 'SocialNetworkConfigured') {
        applySocialNetwork(state, e);
        return;
    }
    if (['SocialOriginsEnabled', 'SocialOpportunityOpened', 'SocialContactRecognized'].includes(e.type)) {
        applySocialOrigin(state, e);
        if (e.type === 'SocialContactRecognized')
            recognizeGraphContact(state, e);
        return;
    }
    if (e.type === 'CharacterSketchRegistered' || e.type === 'ContactDeparted') {
        applySocialNetworkLifecycle(state, e);
        return;
    }
    if (['GuestIntroduced', 'GuestMetAgain', 'GuestRelocated'].includes(e.type)) {
        applyGuestEvent(state, e);
        return;
    }
    if (e.type === 'SchedulerStep') {
        const id = String(p.personId), a = state.scheduler.agents[id];
        if (!s.mood[id])
            return;
        s.mood[id] = moodAt(s.mood[id], state.simMinute, s.config.moodDecayMinutes);
        const mood = s.mood[id];
        mood.pleasure = Math.max(-100, Math.min(100, mood.pleasure + (a.needs.energy < 20 ? -2 : 0)));
        if (s.lastActivity[id].activity !== a.activity)
            s.lastActivity[id] = { activity: a.activity, since: state.simMinute };
        if (p.lifeDecision) {
            s.decisions[id].push(clone(p.lifeDecision));
            if (s.decisions[id].length > 3)
                s.decisions[id].shift();
        }
        if (before?.scheduler.agents[id].activity === 'PROJECT') {
            const elapsed = Math.max(0, a.updatedAt - before.scheduler.agents[id].updatedAt);
            const goal = s.goals[id].find(g => g.minutes < g.targetMinutes);
            if (goal)
                goal.minutes = Math.min(goal.targetMinutes, goal.minutes + elapsed);
        }
        consolidateMemory(state, id, localTime(state, id).day, e);
    }
    else if (e.type === 'VenueActionResolvedV1' && p.proof?.result === 'COMPLETED') {
        const session = p.proof.session;
        const place = state.locations[session.locationId]?.name ?? session.locationId;
        const summary = session.kind === 'DANCE' ? `Ich habe getanzt (${place}).` : `Ich habe Musik gehört (${place}).`;
        addMemory(state, memoryFromEvent(state, e, session.personId, summary, [session.personId], 'experienced', 70, session.kind === 'DANCE' ? 18 : 12, 'episodic', 'VENUE_ACTIVITY'));
    }
    else if (e.type === 'SocialEncountered') {
        socialExperience(state, e, String(p.initiatorId), String(p.partnerId), 'CONVERSATION', false);
        maybeDiscoverGuest(state, e);
    }
    else if (e.type === 'SocialInteractionRecorded') {
        socialExperience(state, e, String(p.actorId), String(p.partnerId), p.kind);
        for (const id of [String(p.actorId), String(p.partnerId)])
            if (!state.scheduler.agents[id].transit) {
                state.queue = state.queue.filter(t => t.personId !== id || t.kind !== 'DECIDE');
                state.queue.push({ id: state.scheduler.nextTaskId++, at: state.simMinute, priority: 5, personId: id, kind: 'DECIDE' });
            }
        state.queue.sort((a, b) => a.at - b.at || a.priority - b.priority || a.id - b.id);
    }
    else if (e.type === 'KnowledgeRecorded') {
        const k = p.entry, c = state.social.claims[k.claimId];
        if (!s.mood[k.holderId])
            return;
        addMemory(state, memoryFromEvent(state, e, k.holderId, c.kind === 'INTERPRETATION' ? `Vermutung: ${c.subjectId} ${c.tag}` : `Bericht über die Schicht von ${c.subjectId}`, [c.subjectId, k.holderId], k.mode === 'INTERPRETATION' ? 'inferred' : 'reported', 45, 0, 'semantic', `claim:${c.subjectId}`));
    }
    else if (e.type === 'MemoryClaimRecorded') {
        const owner = String(p.ownerId);
        addMemory(state, biographyClaim(state, e, owner, String(p.text)));
    }
    else if (['MessageScheduled', 'MessageDelivered', 'MessageExpired'].includes(e.type)) {
        const pending = s.pending.find(x => x.id === p.id);
        applyCommunication(state, e.type, p);
        if (e.type === 'MessageDelivered')
            markActualContact(state, String(e.affectedIds[0]), String(e.affectedIds[1]));
        if (e.type === 'MessageDelivered' && pending) {
            delete s.generations[pending.id];
            // A completed two-message exchange is a real social event, never an invented physical meeting.
            if (pending.reply && s.conversations.find(c => c.id === pending.conversationId)?.status === 'CLOSED')
                socialExperience(state, e, pending.senderId, pending.recipientId, 'CONVERSATION');
        }
    }
    else if (e.type === 'AICallReserved') {
        s.ai.reservations[String(p.messageId)] = 'OPEN';
        s.ai.reservedTokens += 1024;
    }
    else if (e.type === 'AIGenerationRecorded') {
        s.ai.reservations[String(p.messageId)] = 'COMPLETE';
        s.ai.attempts += Number(p.attempts);
        if (p.status === 'PROVIDER')
            s.ai.successes++;
        else {
            s.ai.fallbacks++;
            s.ai.errors++;
        }
        s.generations[String(p.messageId)] = { text: String(p.text), memoryIds: clone(p.memoryIds), generation: p.status === 'PROVIDER' ? 'PROVIDER' : 'LOCAL' };
    }
}
export function validateIntelligenceEvent(state, e) {
    const p = e.payload;
    if (e.type === 'GuestPresenceWitnessed') {
        const planned = prepareGuestWitness(state, p.request);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid P1.3-C witnessed presence event');
        return;
    }
    if (['LightPresenceEnabled', 'LightPresenceTicked'].includes(e.type)) {
        const planned = e.type === 'LightPresenceEnabled' ? prepareLightPresenceEnable(state) : prepareLightPresenceTick(state);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid P1.3-B light presence event');
        return;
    }
    if (['ContactLifecycleEnabled', 'ContactTierChanged'].includes(e.type)) {
        const planned = e.type === 'ContactLifecycleEnabled' ? prepareLifecycleEnable(state) :
            prepareTierChange(state, p.request);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid P1.3 lifecycle event');
        return;
    }
    if (GRAPH_EVENTS.has(e.type)) {
        const planned = prepareGraphEvent(state, e.type, p);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null && same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid P1.2 event');
        return;
    }
    if (e.type === 'SocialIntelligenceEnabled') {
        const planned = prepareIntelligenceEnable(state, p.config);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null && same(p, planned.payload) && same(e.affectedIds, []), 'Invalid social intelligence opt-in');
        return;
    }
    if (e.type === 'SocialNetworkConfigured') {
        const planned = prepareSocialNetwork(state, p.config);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, []) && same(p, planned.payload), 'Invalid social network opt-in');
        return;
    }
    if (['SocialOriginsEnabled', 'SocialOpportunityOpened', 'SocialContactRecognized'].includes(e.type)) {
        const planned = e.type === 'SocialOriginsEnabled' ? prepareOriginsEnable(state) :
            e.type === 'SocialOpportunityOpened' ? prepareOpportunity(state, p.request) :
                prepareContactRecognition(state, p.request);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid social provenance event');
        return;
    }
    if (e.type === 'CharacterSketchRegistered' || e.type === 'ContactDeparted') {
        const planned = e.type === 'CharacterSketchRegistered' ?
            prepareCharacterSketch(state, p.profile) :
            prepareContactDeparture(state, p.request);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null &&
            same(e.affectedIds, planned.affectedIds) && same(p, planned.payload), 'Invalid social lifecycle event');
        return;
    }
    if (['GuestIntroduced', 'GuestMetAgain', 'GuestRelocated'].includes(e.type)) {
        const planned = e.type === 'GuestIntroduced' ? prepareGuestIntroduction(state, p.request) :
            e.type === 'GuestMetAgain' ? prepareGuestMeeting(state, p.request) :
                prepareGuestRelocation(state, p.request);
        ensure(e.actorId === null && e.visibility === 'INTERNAL' && e.authorizationRef === null && same(p, planned.payload) &&
            same(e.affectedIds, planned.affectedIds), 'Invalid guest lifecycle');
        return;
    }
    const s = state.intelligence;
    ensure(s && e.authorizationRef === null && e.visibility === 'PRIVATE', 'Private enabled intelligence required');
    if (e.type === 'SocialInteractionRecorded') {
        const planned = prepareInteraction(state, String(p.actorId), String(p.partnerId), p.kind);
        ensure(same(p, planned.payload) && e.actorId === planned.actorId && same(e.affectedIds, planned.affectedIds), 'Invalid interaction');
        return;
    }
    ensure(e.actorId === null, 'Host event required');
    if (e.type === 'MemoryClaimRecorded') {
        exact(p, ['ownerId', 'text']);
        ensure(s.mood[String(p.ownerId)] && text(p.text, 1000) && same(e.affectedIds, [p.ownerId]), 'Invalid biography claim');
        return;
    }
    if (e.type === 'MessageScheduled') {
        const proof = state.scheduler.lastContactChoice;
        exact(p, proof ? ['message', 'contactPolicyDecision'] : ['message']);
        if (proof)
            ensure(state.contactHelpPolicy &&
                e.causationId === `scheduler-task-${proof.taskId}` &&
                proof.stepEventId.startsWith(`${state.worldId}:`) &&
                Number(proof.stepEventId.slice(state.worldId.length + 1)) <= state.version &&
                same(p.contactPolicyDecision, proof.decision), 'Unverified contact choice proof or scheduler causation');
        const m = p.message;
        if (proof)
            ensure(m?.senderId === proof.decision.senderId && m?.recipientId === proof.decision.recipientId, 'Contact choice differs from verified scheduler decision');
        ensure(m && typeof m === 'object', 'Invalid scheduled message');
        exact(m, ['id', 'conversationId', 'senderId', 'recipientId', 'dueAt', 'createdAt', 'expiresAt', 'reply', 'reason', 'memoryIds']);
        ensure(s.mood[m.senderId] && s.mood[m.recipientId] && m.senderId !== m.recipientId && integer(m.dueAt, state.simMinute + 1) &&
            m.createdAt === state.simMinute && m.expiresAt === state.simMinute + 2880 && m.reply === false && ['EVENT_FOLLOWUP', 'LONELINESS', 'REPAIR'].includes(m.reason) &&
            strings(m.memoryIds, 8) && m.memoryIds.every(id => s.memories[id]?.ownerId === m.senderId && s.memories[id].source === 'experienced') &&
            !s.pending.some(x => x.id === m.id) && s.pending.length < s.config.maxPending && same(e.affectedIds, [m.senderId, m.recipientId]), 'Invalid initiative');
        return;
    }
    if (e.type === 'AICallReserved') {
        exact(p, ['messageId']);
        ensure(s.pending.some(x => x.id === p.messageId) && !s.ai.reservations[String(p.messageId)] && Object.keys(s.ai.reservations).length < 16 && s.ai.reservedTokens + 1024 <= 16384 && same(e.affectedIds, []), 'AI budget exceeded');
        return;
    }
    if (e.type === 'AIGenerationRecorded') {
        exact(p, ['messageId', 'status', 'text', 'memoryIds', 'error', 'attempts']);
        const pending = s.pending.find(x => x.id === p.messageId);
        const providerResult = p.status === 'PROVIDER';
        const fallbackReason = ['NO_PROVIDER', 'INTERRUPTED_REQUEST', 'AI_TIMEOUT', 'INVALID_AI_RESPONSE', 'PROVIDER_ERROR'];
        ensure(pending && s.ai.reservations[String(p.messageId)] === 'OPEN' && integer(p.attempts, 0, 2) && ['PROVIDER', 'FALLBACK'].includes(String(p.status)) && text(p.text, 2000) && strings(p.memoryIds, 8) &&
            (providerResult ? p.error === null && Number(p.attempts) >= 1 :
                fallbackReason.includes(String(p.error)) && p.memoryIds.length === 0 && p.text === localMessage(state, pending) &&
                    (['NO_PROVIDER', 'INTERRUPTED_REQUEST'].includes(String(p.error)) ? p.attempts === 0 : Number(p.attempts) >= 1)) &&
            p.memoryIds.every(id => s.memories[id]?.ownerId === pending.senderId &&
                Object.values(s.memories).some(m => m.ownerId === pending.recipientId && sameExperiencedEpisode(s.memories[id], m))) &&
            same(e.affectedIds, [pending.senderId, pending.recipientId]), 'Invalid generation');
        return;
    }
    const m = s.pending.find(x => x.id === p.id);
    ensure(m && same(e.affectedIds, [m.senderId, m.recipientId]), 'Unknown pending message');
    if (e.type === 'MessageExpired') {
        exact(p, ['id']);
        ensure(state.simMinute >= m.expiresAt, 'Premature message expiry');
        return;
    }
    exact(p, ['id', 'text', 'generation']);
    const generated = s.generations[m.id];
    ensure(state.simMinute >= m.dueAt && state.simMinute < m.expiresAt && !quiet(state, m.senderId, state.simMinute) &&
        p.text === (generated?.text ?? localMessage(state, m)) && p.generation === (generated?.generation ?? 'LOCAL'), 'Invalid message delivery');
}
export function validateIntelligenceState(state) {
    const s = state.intelligence;
    if (!s)
        return;
    ensure(s.schemaVersion === 1 && s.ruleVersion === 1 && s.enabledByEventId.startsWith(state.worldId + ':'), 'Invalid intelligence version');
    validateIntelligenceConfig(state, s.config);
    if (s.socialNetwork) {
        const n = s.socialNetwork;
        ensure(n.config.contacts.every(c => Number.isSafeInteger(n.lastContactAt[c.personId] ?? 0) &&
            (n.lastContactAt[c.personId] ?? 0) <= state.simMinute) &&
            Object.values(n.sketches).every(d => d.source === 'AUTHOR' && ['DRAFT', 'INTRODUCED'].includes(d.status) && d.createdAt <= state.simMinute) &&
            Object.values(n.departures).every(d => d.at <= state.simMinute), 'Invalid social lifecycle');
        ensure(s.socialNetwork.schemaVersion === 1 && s.socialNetwork.config.schemaVersion === 1 &&
            s.socialNetwork.config.playerAgency === 'CONSENT_REQUIRED' && s.socialNetwork.config.observerEnabled === true &&
            s.socialNetwork.config.focusIds.every(id => state.people[id]?.kind === 'NPC') &&
            s.socialNetwork.config.contacts.every(c => state.people[c.personId]?.kind === 'NPC'), 'Invalid social network projection');
        validatePopulation(state);
        validateAdaptation(state);
        validateOrigins(state);
        validateGraph(state);
        validateSocialExperiences(state);
        validateContactLifecycle(state);
        validateLightPresence(state);
        validateWitnesses(state);
    }
    ensure(s.pending.length <= s.config.maxPending && new Set(s.pending.map(m => m.id)).size === s.pending.length, 'Unbounded/duplicate queue');
    for (const identity of s.config.identities) {
        const id = identity.personId, a = state.scheduler.agents[id], m = s.mood[id];
        ensure(a && NEEDS.every(k => integer(a.needs[k], 0, 100)) && m && ['pleasure', 'arousal', 'dominance'].every(k => integer(m[k], -100, 100)) && m.updatedAt <= state.simMinute, 'Invalid needs/PAD');
        ensure(s.decisions[id]?.length <= 3 && s.initiative[id].usedMemoryIds.length <= 64, 'Unbounded cognition');
    }
    for (const m of Object.values(s.memories))
        ensure(s.mood[m.ownerId] && integer(m.importance, 0, 100) && integer(m.emotionalImpact, -100, 100) &&
            integer(m.confidence, 0, 100) && m.timestamp <= state.simMinute && text(m.sourceEventId) && ['experienced', 'reported', 'inferred', 'generated', 'confirmed'].includes(m.source) &&
            ['semantic', 'episodic', 'autobiographical'].includes(m.kind) && !(m.source === 'generated' && m.status === 'active'), 'Invalid memory provenance');
    for (const d of Object.values(s.dimensions))
        ensure(integer(d.respect, -100, 100) && integer(d.attraction, -100, 100) && integer(d.tension, 0, 100) && integer(d.reciprocity, -100, 100), 'Invalid social dimensions');
}
export function relationshipView(state, fromId, toId) {
    const r = state.relationships.find(r => r.fromId === fromId && r.toId === toId), d = state.intelligence?.dimensions[`${fromId}:${toId}`] ?? { respect: 0, attraction: 0, tension: 0, reciprocity: 0 };
    const base = { trust: r?.trust ?? 0, affinity: r?.sympathy ?? 0, familiarity: r?.familiarity ?? 0, ...d };
    const types = [];
    if (base.familiarity < 10)
        types.push('STRANGER');
    else if (base.affinity >= 40 && base.trust >= 40)
        types.push('CLOSE_FRIENDSHIP');
    else if (base.affinity >= 15 && base.trust >= 10)
        types.push('FRIENDSHIP');
    else
        types.push('ACQUAINTANCE');
    if (state.people[fromId]?.workId === state.people[toId]?.workId)
        types.push('COLLEAGUE');
    if (base.tension >= 40)
        types.push('RIVALRY');
    if (base.attraction >= 30)
        types.push('ROMANTIC_INTEREST');
    return { ...base, types };
}
