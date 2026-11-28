import { socialVenuePreference } from './social-venue.js';
import { WorldError } from './types.js';
import { profileFor } from './personality.js';
import { behavioralDisposition } from './adaptation.js';
import { retrieveMemories } from './memory.js';
export const NEEDS = ['energy', 'social', 'hunger', 'rest', 'entertainment', 'comfort', 'autonomy'];
const formatters = new Map();
const localCache = new Map();
export function validateTimezone(zone) {
    if (!formatters.has(zone)) {
        if (formatters.size >= 64)
            formatters.clear();
        formatters.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
    }
}
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
export function localTime(state, id, at = state.simMinute) {
    const s = state.intelligence, identity = s.config.identities.find(x => x.personId === id);
    const key = `${s.config.epochMs}:${identity.timezone}:${at}`;
    const cached = localCache.get(key);
    if (cached)
        return cached;
    validateTimezone(identity.timezone);
    const instant = s.config.epochMs + at * 60000;
    if (!Number.isSafeInteger(instant) || Math.abs(instant) > 8640000000000000)
        throw new WorldError('INVALID_WORLD_TIME', 'World time outside calendar range');
    const date = new Date(instant);
    const parts = formatters.get(identity.timezone).formatToParts(date);
    const get = (name) => parts.find(p => p.type === name).value;
    const result = { day: `${get('year')}-${get('month')}-${get('day')}`, minute: Number(get('hour')) * 60 + Number(get('minute')) };
    if (localCache.size >= 2048)
        localCache.clear();
    localCache.set(key, result);
    return result;
}
export const inWindow = (minute, start, end) => start === end ? false : start < end ? minute >= start && minute < end : minute >= start || minute < end;
export function isSleepingTime(state, id, at = state.simMinute) {
    const identity = state.intelligence.config.identities.find(x => x.personId === id);
    return inWindow(localTime(state, id, at).minute, identity.sleepAt, identity.wakeAt);
}
/** Existing energy/social/stress remain authoritative; only missing satisfaction dimensions are added. */
export function advanceLifeNeeds(state, agent, until) {
    const spans = Math.floor((until - agent.updatedAt) / 30);
    agent.updatedAt += spans * 30;
    if (!spans)
        return;
    const n = agent.needs, profile = profileFor(state, agent.personId);
    const rates = {
        WORK: [-2, -1, 2, -3, -2, -2, -1, -3], TRAVEL: [-1, 0, 1, -2, -1, -1, -2, -1],
        LEISURE: [-1, 4, -2, -2, -1, 2, 1, 2], REST: [3, -1, -3, -2, 4, -1, 3, 2],
        SLEEP: [6, -1, -4, -1, 6, -1, 3, 1], EAT: [1, -1, -1, 24, 1, 0, 4, 1],
        EXERCISE: [-2, -1, -3, -3, 2, 3, 2, 3], ENTERTAINMENT: [-1, -1, -2, -2, 1, 8, 2, 3],
        PROJECT: [-1, -1, -1, -2, -1, 4, 1, 6], HOME: [-1, -1, -1, -2, -1, -1, 0, 0], WAIT: [-1, -1, -1, -2, -1, -1, 0, 0]
    };
    const keys = ['energy', 'social', 'stress', 'hunger', 'rest', 'entertainment', 'comfort', 'autonomy'];
    keys.forEach((key, i) => { n[key] = clamp((n[key] ?? 60) + rates[agent.activity][i] * spans); });
    if (!['LEISURE'].includes(agent.activity))
        n.social = clamp(n.social - Math.floor(profile.traits.initiative / 4) * spans);
}
export function moodAt(mood, at, decayMinutes) {
    const factor = Math.exp(-Math.max(0, at - mood.updatedAt) / decayMinutes);
    return { pleasure: Math.round(mood.pleasure * factor), arousal: Math.round(mood.arousal * factor), dominance: Math.round(mood.dominance * factor), updatedAt: at };
}
export function evaluateLifeActivity(state, agent, at, rand) {
    const s = state.intelligence, p = profileFor(state, agent.personId), n = agent.needs, w = s.config.weights;
    const pressure = (key) => 100 - (n[key] ?? 60);
    const memories = retrieveMemories(state, agent.personId, '', { limit: 8, includeSocialAction: false }).map(x => x.memory)
        .filter(m => m.kind === 'episodic' && m.source === 'experienced' && at - m.timestamp < 7 * 1440);
    const socialMemories = memories.filter(m => m.entities.length > 1);
    const socialImpact = socialMemories.reduce((v, m) => v + m.emotionalImpact, 0) / Math.max(1, socialMemories.length);
    const mood = moodAt(s.mood[agent.personId], at, s.config.moodDecayMinutes);
    const adapted = behavioralDisposition(state, agent.personId, at);
    const initiative = Math.max(0, Math.min(10, p.traits.initiative + adapted.initiativeOffset));
    const previous = s.lastActivity[agent.personId];
    const alternatives = [];
    const score = (activity, needs, personality = 0, goals = 0, social = 0, context = 0, cost = 5) => {
        const switching = previous?.activity !== activity && at - previous.since < 120 ? w.switchCost : 0;
        const terms = { needs: Math.round(needs * w.needs), goals: Math.round(goals * w.goals), personality: Math.round(personality * w.personality),
            social: Math.round(social * w.social), context: Math.round(context * w.context), timeCost: -cost, switchCost: -switching, variation: ((rand >>> 8) % 9) - 4 };
        alternatives.push({ activity, score: Object.values(terms).reduce((a, b) => a + b, 0), terms });
    };
    score('SLEEP', pressure('energy') * 1.5 + pressure('rest'), p.traits.quietPreference, 0, 0, isSleepingTime(state, agent.personId, at) ? 110 : -100);
    score('EAT', pressure('hunger') * 3, 0, 0, 0, 0, 3);
    score('REST', pressure('energy') * 1.4 + pressure('rest') * .6 + n.stress, p.traits.quietPreference * 3, 0, 0, -mood.pleasure * .1);
    score('LEISURE', pressure('social') * 2 - n.stress * .5 - adapted.withdrawal * .7, initiative * 5 - p.traits.quietPreference * 2, 0, socialImpact * .6, mood.pleasure * .1, 12);
    score('ENTERTAINMENT', pressure('entertainment') * 2, p.traits.curiosity * 3);
    score('PROJECT', pressure('autonomy') * 1.8 + pressure('entertainment') * .4, p.traits.persistence * 3, s.goals[agent.personId].some(g => g.minutes < g.targetMinutes) ? 30 : 0);
    score('EXERCISE', pressure('comfort') * 1.5 + pressure('rest') * .3, p.traits.curiosity * 2, 0, 0, n.energy > 40 ? 0 : -70, 15);
    score('WAIT', 20, 0, 0, 0, 0, 0);
    alternatives.sort((a, b) => b.score - a.score || a.activity.localeCompare(b.activity, 'en'));
    const socialVenue = alternatives[0].activity === 'LEISURE' ? socialVenuePreference(state, agent.personId, at, agent.locationId) : undefined;
    return { ...(socialVenue ? { socialVenue } : {}), at, choice: alternatives[0].activity, reason: 'UTILITY_MAXIMUM', memoryIds: socialMemories.map(m => m.id), alternatives };
}
