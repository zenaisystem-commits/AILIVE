import { clone } from './canonical.js';
import { WorldError } from './types.js';
import { activeExecutions } from './domain-action-state.js';
import { accrueDomainNeeds } from './domain-recovery.js';
export const integer = (n, min = -1_000_000_000, max = 1_000_000_000) => Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
export function valid(ok, message, code = 'INVALID_ACTION_PACK') { if (!ok)
    throw new WorldError(code, message); }
export function grant(s, actorId, definition) {
    return s.actions.pack.grants.some(g => g.personId === actorId && g.capabilityId === definition.capabilityId &&
        (g.contextId === undefined || g.contextId === s.people[actorId]?.contextId));
}
export function projectedAgent(s, actorId, at) {
    const a = s.scheduler.agents[actorId];
    if (!a)
        return undefined;
    const result = clone(a), proxy = { activity: result.activity === 'ACTION' ? 'WAIT' : result.activity, updatedAt: result.updatedAt, needs: result.needs };
    accrueDomainNeeds(s, actorId, proxy, at);
    result.updatedAt = proxy.updatedAt;
    return result;
}
export function view(s, actorId, targetId, agent) {
    return { ACTOR: clone(Object.hasOwn(s.actions.actorValues, actorId) ? s.actions.actorValues[actorId] : {}), TARGET: clone(targetId ? s.actions.resources[targetId]?.values ?? {} : {}), NEED: clone(agent?.needs ?? {}) };
}
export function effects(s, actorId, targetId, d, agent) {
    const values = view(s, actorId, targetId, agent), applied = [];
    for (const c of d.preconditions) {
        const value = values[c.scope][c.key];
        valid(value !== undefined && (c.op === 'gte' ? value >= c.value : c.op === 'lte' ? value <= c.value : value === c.value), 'Precondition is not met', 'PRECONDITION_FAILED');
    }
    for (const e of d.effects) {
        const before = values[e.scope][e.key];
        valid(before !== undefined, 'Effect attribute is absent', 'MISSING_ATTRIBUTE');
        const after = e.op === 'add' ? before + e.value : e.value, a = s.actions.pack.attributes.find(x => x.id === e.key);
        const bounds = e.scope === 'NEED' ? { min: 0, max: 100 } : a;
        valid(integer(after, bounds.min, bounds.max), 'Effect exceeds declared bounds', 'EFFECT_OUT_OF_RANGE');
        values[e.scope][e.key] = after;
        applied.push({ scope: e.scope, key: e.key, before, after });
    }
    return applied;
}
export function definitionFor(s, actionId) {
    const d = s.actions?.pack.actions.find(a => a.id === actionId);
    valid(d, 'Unknown registered action', 'UNKNOWN_ACTION');
    return d;
}
export function checkAccess(s, actorId, targetId, d, exceptId) {
    valid(Object.hasOwn(s.people, actorId) && grant(s, actorId, d), 'Capability grant is missing', 'POLICY_DENIED');
    const contextId = s.people[actorId].contextId;
    valid(!d.contextIds || d.contextIds.includes(contextId), 'Action unavailable in this context', 'ACTION_CONTEXT_DENIED');
    valid(!s.scheduler.agents[actorId]?.transit, 'Actor is travelling', 'CONTEXT_BUSY');
    valid(!activeExecutions(s).some(e => e.actorId === actorId && e.id !== exceptId), 'Actor is busy', 'ACTION_BUSY');
    valid(d.requiresTarget ? targetId !== null && Object.hasOwn(s.actions.resources, targetId) && s.actions.resources[targetId].contextId === contextId : targetId === null, 'Target is unavailable or not co-located', 'INVALID_ACTION_TARGET');
    if (targetId)
        valid(!activeExecutions(s).some(e => e.targetId === targetId && e.id !== exceptId), 'Target is reserved', 'RESOURCE_BUSY');
}
/** Read-only, bounded projection through the *same* access/precondition/effect rules.
 * Used solely for optimistic planning; the real action is always prepared again. */
export function previewRegisteredEffects(s, actorId, actionId, targetId) {
    const d = definitionFor(s, actionId);
    checkAccess(s, actorId, targetId, d);
    valid(d.durationMinutes === 0 || s.scheduler.enabled, 'Timed action requires scheduler', 'SCHEDULER_INACTIVE');
    return effects(s, actorId, targetId, d, projectedAgent(s, actorId, s.simMinute));
}
