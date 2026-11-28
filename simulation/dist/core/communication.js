import { sameExperiencedEpisode } from './social-experience.js';
import { assessSocialNeed } from './social-needs.js';
import { clone, canonical } from './canonical.js';
import { inWindow, isSleepingTime, localTime } from './daily-life.js';
import { retrieveMemories } from './memory.js';
import { contactAllowed } from './social-network.js';
import { chooseDirectHelpContact } from './contact-help-policy.js';
export function quiet(state, id, at) {
    const c = state.intelligence.config;
    return isSleepingTime(state, id, at) || inWindow(localTime(state, id, at).minute, c.quietStart, c.quietEnd);
}
export function responseDue(state, id, from, textLength) {
    const c = state.intelligence.config, a = state.scheduler.agents[id];
    const identity = c.identities.find(x => x.personId === id);
    const delay = Math.max(1, Math.ceil((identity.communication.delayMinutes + Math.ceil(textLength / 80) + (a.activity === 'WORK' ? 60 : 0)) * c.responseScale));
    let at = from + delay;
    // Bounded 48h search; handles DST by evaluating actual instants, including repeated local hours.
    for (let i = 0; i < 192 && quiet(state, id, at); i++)
        at += 15;
    return at;
}
export function localMessage(state, p) {
    const c = state.intelligence.conversations.find(x => x.id === p.conversationId);
    if (p.reply) {
        if (c?.messages.length === 2)
            return 'Ich denke noch darüber nach. Was ist dir dabei besonders wichtig?';
        if (c?.messages.length === 3)
            return 'Danke, dass wir offen darüber sprechen konnten.';
        return 'Danke für deine Nachricht. Lass uns später in Ruhe darüber sprechen.';
    }
    if (p.reason === 'LONELINESS')
        return 'Ich hätte Lust auf ein kurzes Gespräch. Hast du später Zeit?';
    if (p.reason === 'REPAIR')
        return 'Unser Konflikt beschäftigt mich. Können wir ihn in Ruhe klären?';
    // Only use an episode also known by the recipient. Other own private memories stay internal.
    const m = p.memoryIds.map(id => state.intelligence.memories[id]).find(m => m && m.ownerId === p.senderId && m.source === 'experienced' &&
        Object.values(state.intelligence.memories).some(other => other.ownerId === p.recipientId && sameExperiencedEpisode(m, other)));
    return m ? `Ich denke an unser Erlebnis: ${m.summary} Wie geht es dir damit?` :
        `Ich würde mich gern wieder mit dir austauschen.${c?.reason === 'REPAIR' ? ' Da ist noch etwas offen.' : ''}`;
}
const change = (type, ids, payload) => ({ type, actorId: null, affectedIds: ids, visibility: 'PRIVATE', payload });
/** At most one initiation or delivery per NPC scheduler step; no language provider in this path. */
export function planCommunication(state, agent, at) {
    const s = state.intelligence;
    if (!s || !s.mood[agent.personId])
        return [];
    const view = { ...state, simMinute: at, scheduler: { ...state.scheduler, agents: { ...state.scheduler.agents, [agent.personId]: agent } } };
    const pending = s.pending.find(p => p.senderId === agent.personId && p.dueAt <= at);
    if (pending) {
        if (at >= pending.expiresAt)
            return [change('MessageExpired', [pending.senderId, pending.recipientId], { id: pending.id })];
        if (quiet(view, pending.senderId, at) || agent.activity === 'SLEEP' || agent.transit || agent.duty)
            return [];
        return [change('MessageDelivered', [pending.senderId, pending.recipientId], { id: pending.id, text: s.generations[pending.id]?.text ?? localMessage(view, pending), generation: s.generations[pending.id]?.generation ?? 'LOCAL' })];
    }
    if ((state.socialNeedsRouter && assessSocialNeed(view, agent)?.route === 'SELF_CARE_FIRST') ||
        quiet(view, agent.personId, at) || agent.transit || agent.duty || agent.activity === 'SLEEP' || s.pending.length >= s.config.maxPending)
        return [];
    const tracker = s.initiative[agent.personId], day = localTime(view, agent.personId, at).day;
    if ((tracker.day === day && tracker.count >= s.config.initiativeLimit) || at - tracker.lastAt < s.config.initiativeGap ||
        s.conversations.some(c => c.status !== 'CLOSED' && c.participants.includes(agent.personId)))
        return [];
    const relations = state.relationships.filter(r => r.fromId === agent.personId && r.familiarity >= 10 && state.people[r.toId]?.kind === 'NPC' &&
        contactAllowed(state, agent.personId, r.toId))
        .sort((a, b) => (b.trust + b.sympathy) - (a.trust + a.sympathy) || a.toId.localeCompare(b.toId, 'en'));
    const policyChoice = state.contactHelpPolicy ? chooseDirectHelpContact(state, agent, at) : null;
    for (const relation of relations) {
        if (policyChoice && relation.toId !== policyChoice.recipientId)
            continue;
        if (s.conversations.some(c => c.status !== 'CLOSED' && c.participants.includes(relation.toId)))
            continue;
        const memories = retrieveMemories(view, agent.personId, '', { subjectId: relation.toId, limit: 8, includeSocialAction: false })
            .map(x => x.memory).filter(m => m.source === 'experienced' && m.kind === 'episodic' && at - m.timestamp < 7 * 1440 &&
            at - m.timestamp >= 60 && !tracker.usedMemoryIds.includes(m.id));
        const event = memories.find(m => m.importance >= 60), tension = s.dimensions[`${agent.personId}:${relation.toId}`]?.tension ?? 0;
        const route = state.socialNeedsRouter ? assessSocialNeed(view, agent)?.route : null;
        const loneliness = state.socialNeedsRouter ? route === 'COMPANIONSHIP' : agent.needs.social < 28;
        const reason = event ? (tension >= 20 ? 'REPAIR' : 'EVENT_FOLLOWUP') : (loneliness ? 'LONELINESS' : null);
        if (!reason)
            continue;
        if (reason === 'LONELINESS' && s.socialNetwork?.config.contacts.some(c => c.personId === agent.personId && c.style === 'SELECTIVE'))
            continue;
        const id = `conversation:${state.worldId}:${state.version + 1}:${agent.personId}`;
        const message = { id: `${id}:initial`, conversationId: id, senderId: agent.personId, recipientId: relation.toId,
            dueAt: responseDue(view, agent.personId, at, 100), createdAt: at, expiresAt: at + 2880, reply: false, reason, memoryIds: event ? [event.id] : [] };
        return [change('MessageScheduled', [agent.personId, relation.toId], { message, ...(policyChoice ? { contactPolicyDecision: policyChoice } : {}) })];
    }
    return [];
}
export function applyCommunication(state, type, p) {
    const s = state.intelligence;
    if (type === 'MessageScheduled') {
        const m = clone(p.message);
        const tracker = s.initiative[m.senderId], day = localTime(state, m.senderId).day;
        tracker.count = (tracker.day === day ? tracker.count : 0) + 1;
        tracker.day = day;
        tracker.lastAt = state.simMinute;
        tracker.usedMemoryIds.push(...m.memoryIds);
        if (tracker.usedMemoryIds.length > 64)
            tracker.usedMemoryIds.splice(0, tracker.usedMemoryIds.length - 64);
        // Bounded hot conversation projection. Original messages remain in canonical events.
        if (s.conversations.length >= 64) {
            const index = s.conversations.findIndex(c => c.status === 'CLOSED');
            if (index >= 0)
                s.conversations.splice(index, 1);
        }
        s.conversations.push({ id: m.conversationId, participants: [m.senderId, m.recipientId], status: 'OPEN', lastActivity: state.simMinute, reason: m.reason, memoryIds: m.memoryIds, messages: [] });
        s.pending.push(m);
        return;
    }
    const index = s.pending.findIndex(x => x.id === p.id), m = s.pending[index];
    s.pending.splice(index, 1);
    const c = s.conversations.find(x => x.id === m.conversationId);
    if (type === 'MessageExpired') {
        c.status = 'CLOSED';
        return;
    }
    c.messages.push({ id: m.id, senderId: m.senderId, text: String(p.text), at: state.simMinute, memoryIds: m.memoryIds, generation: p.generation });
    c.lastActivity = state.simMinute;
    const turnLimit = s.socialNetwork ? 4 : 2; // P0.9 worlds retain their two-message protocol.
    if (c.messages.length >= turnLimit) {
        c.status = 'CLOSED';
        return;
    }
    c.status = 'WAITING';
    s.pending.push({ ...m, id: c.messages.length === 1 ? `${m.conversationId}:reply` : `${m.conversationId}:turn${c.messages.length + 1}`,
        senderId: m.recipientId, recipientId: m.senderId, reply: true,
        createdAt: state.simMinute, dueAt: responseDue(state, m.recipientId, state.simMinute, String(p.text).length), expiresAt: state.simMinute + 2880,
        memoryIds: [] });
}
export function same(a, b) { return canonical(a) === canonical(b); }
