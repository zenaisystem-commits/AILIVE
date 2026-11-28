/** ALW-012: versioned goal planning for Domain V2. V1 is one-step; V2
 * adds bounded numerical lookahead and persisted, private intentions. Both
 * always use the real action gates; speculative effects never enter the journal. */
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { advanceNeeds } from './activity-policy.js';
import { accrueDomainNeeds } from './domain-recovery.js';
import { hasTemporalConsistencyV8 } from './domain-visit-versions.js';
import { evaluateDomainDecision } from './domain-decision.js';
import { evaluatePartnerExperience } from './domain-commitments.js';
import { previewRegisteredEffects } from './domain-action-rules.js';
export const isMultiStepPlanning = (p) => p !== undefined && [2, 3, 4, 5].includes(p.ruleVersion);
export const hasReviewHardening = (p) => p !== undefined && (p.ruleVersion === 4 || p.ruleVersion === 5);
export const DEFAULT_DOMAIN_PLANNING_V2 = { maxDepth: 3, maxSearchNodes: 512, stepPenalty: 2 };
export const DEFAULT_DOMAIN_PLANNING_V3 = { ...DEFAULT_DOMAIN_PLANNING_V2,
    goalPriorities: [], commitments: [], actionRisks: [], riskProfiles: [], switchPenalty: 0 };
export const DEFAULT_DOMAIN_PLANNING_V5 = { ...DEFAULT_DOMAIN_PLANNING_V3,
    socialCommitmentBaseValue: 100, socialCommitmentUrgencyWindowMinutes: 60,
    socialCommitmentUrgencyBonus: 50, socialCommitmentMissPenalty: 150,
    relationshipGainPct: 200, minPartnerWeightPct: 0, maxPartnerWeightPct: 300 };
export const DEFAULT_DOMAIN_PLANNING = {
    schemaVersion: 1, ruleVersion: 1, autoExecute: false, minUtility: 1,
    maxCandidates: 256, memoryWeight: 100, durationPenalty: 1
};
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (v, min, max) => Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const identifier = (v) => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_.-]{0,79}$/.test(v) &&
    !v.split('.').some(x => ['prototype', '__proto__', 'constructor'].includes(x));
const keys = (v, allowed) => Object.keys(v).every(k => allowed.includes(k));
const fail = (message) => { throw new WorldError('INVALID_PLANNING_POLICY', message); };
export function validateDomainPlanningPolicy(value, people, pack) {
    if (!record(value))
        throw new WorldError('INVALID_PLANNING_POLICY', 'Planning policy must be a record');
    if (value.schemaVersion !== 1 || ![1, 2, 3, 4, 5].includes(value.ruleVersion) || typeof value.autoExecute !== 'boolean' ||
        !integer(value.minUtility, 1, 200000) || !integer(value.maxCandidates, 1, 1024) ||
        !integer(value.memoryWeight, 0, 100) || !integer(value.durationPenalty, 0, 100) ||
        !Array.isArray(value.goals) || value.goals.length < (value.ruleVersion === 5 ? 0 : 1) || value.goals.length > 32)
        fail('Invalid planning policy or bounded settings');
    if (value.ruleVersion === 2 || value.ruleVersion === 3 || value.ruleVersion === 4 || value.ruleVersion === 5) {
        if (!keys(value, ['schemaVersion', 'ruleVersion', 'autoExecute', 'minUtility', 'maxCandidates', 'memoryWeight', 'durationPenalty', 'goals',
            'maxDepth', 'maxSearchNodes', 'stepPenalty',
            ...(value.ruleVersion >= 3 ? ['goalPriorities', 'commitments', 'actionRisks', 'riskProfiles', 'switchPenalty'] : []),
            ...(value.ruleVersion === 5 ? ['socialCommitmentBaseValue', 'socialCommitmentUrgencyWindowMinutes',
                'socialCommitmentUrgencyBonus', 'socialCommitmentMissPenalty', 'relationshipGainPct',
                'minPartnerWeightPct', 'maxPartnerWeightPct'] : [])]) || !integer(value.maxDepth, 2, 4) ||
            !integer(value.maxSearchNodes, 16, 4096) || !integer(value.stepPenalty, 1, 100))
            fail('Invalid lookahead planning search bounds');
    }
    if (value.ruleVersion === 3 || value.ruleVersion === 4 || value.ruleVersion === 5) {
        if (!Array.isArray(value.goalPriorities) || value.goalPriorities.length > 128 ||
            !Array.isArray(value.commitments) || value.commitments.length > 128 ||
            !Array.isArray(value.actionRisks) || value.actionRisks.length > pack.actions.length ||
            !Array.isArray(value.riskProfiles) || value.riskProfiles.length > people.length ||
            !integer(value.switchPenalty, 0, 10000))
            fail('Invalid V3 preference bounds');
        const pairs = new Set();
        for (const entry of value.goalPriorities) {
            if (!record(entry) || !keys(entry, ['personId', 'goalId', 'multiplier']) ||
                !people.some(p => p.id === entry.personId) || !value.goals.some(g => record(g) && g.id === entry.goalId &&
                (g.personIds === undefined || Array.isArray(g.personIds) && g.personIds.includes(entry.personId))) ||
                !integer(entry.multiplier, 1, 10))
                fail('Invalid goal priority');
            const key = `${entry.personId}/${entry.goalId}`;
            if (pairs.has(key))
                fail('Duplicate goal priority');
            pairs.add(key);
        }
        const commitments = new Set();
        for (const entry of value.commitments) {
            if (!record(entry) || !keys(entry, ['id', 'personId', 'goalId', 'dueAt', 'urgencyWindowMinutes',
                'urgencyWeight', 'latePenalty', 'beneficiaryId']) || !identifier(entry.id) ||
                !people.some(p => p.id === entry.personId) || !value.goals.some(g => record(g) && g.id === entry.goalId &&
                (g.personIds === undefined || Array.isArray(g.personIds) && g.personIds.includes(entry.personId))) ||
                !integer(entry.dueAt, 0, Number.MAX_SAFE_INTEGER - 4320) ||
                !integer(entry.urgencyWindowMinutes, 1, 525600) || !integer(entry.urgencyWeight, 1, 100) ||
                !integer(entry.latePenalty, 0, 10000) ||
                (entry.beneficiaryId !== undefined && !people.some(p => p.id === entry.beneficiaryId)) ||
                commitments.has(entry.id))
                fail('Invalid commitment');
            commitments.add(entry.id);
        }
        const riskActions = new Set();
        for (const entry of value.actionRisks) {
            if (!record(entry) || !keys(entry, ['actionId', 'exposure']) ||
                !pack.actions.some(a => a.id === entry.actionId) || !integer(entry.exposure, 0, 100) ||
                riskActions.has(entry.actionId))
                fail('Invalid perceived action risk');
            riskActions.add(entry.actionId);
        }
        const riskPeople = new Set();
        for (const entry of value.riskProfiles) {
            if (!record(entry) || !keys(entry, ['personId', 'aversion']) ||
                !people.some(p => p.id === entry.personId) || !integer(entry.aversion, 0, 10) ||
                riskPeople.has(entry.personId))
                fail('Invalid risk profile');
            riskPeople.add(entry.personId);
        }
    }
    if (value.ruleVersion === 5) {
        if (!integer(value.socialCommitmentBaseValue, 0, 10000) ||
            !integer(value.socialCommitmentUrgencyWindowMinutes, 1, 525600) ||
            !integer(value.socialCommitmentUrgencyBonus, 0, 10000) ||
            !integer(value.socialCommitmentMissPenalty, 0, 10000) ||
            !integer(value.relationshipGainPct, 0, 1000) ||
            !integer(value.minPartnerWeightPct, 0, 100) ||
            !integer(value.maxPartnerWeightPct, 100, 500))
            fail('Invalid social planning weights');
    }
    if (value.ruleVersion === 1 && Object.keys(value).some(k => !['schemaVersion', 'ruleVersion', 'autoExecute', 'minUtility', 'maxCandidates', 'memoryWeight', 'durationPenalty', 'goals'].includes(k)))
        fail('V1 policy has unknown fields');
    const goals = value.goals;
    const ids = new Set();
    for (const entry of goals) {
        if (!record(entry))
            throw new WorldError('INVALID_PLANNING_POLICY', 'Goal must be a record');
        if (!keys(entry, ['id', 'scope', 'key', 'desired', 'weight', 'personIds', ...(value.ruleVersion === 5 ? ['partnerId'] : [])]) ||
            !identifier(entry.id) || ids.has(entry.id) || !['NEED', 'ACTOR', 'TARGET'].includes(String(entry.scope)) ||
            !identifier(entry.key) || !integer(entry.weight, 1, 100) || !Array.isArray(pack.actions))
            fail('Invalid goal');
        ids.add(entry.id);
        const range = entry.scope === 'NEED' && ['energy', 'social', 'stress'].includes(String(entry.key)) ? { min: 0, max: 100 } :
            entry.scope !== 'NEED' ? pack.attributes.find(a => a.id === entry.key) : undefined;
        if (!range || !integer(entry.desired, range.min, range.max))
            fail('Goal points to an absent or out-of-range attribute');
        if (entry.personIds !== undefined) {
            if (!Array.isArray(entry.personIds) || !entry.personIds.length ||
                new Set(entry.personIds).size !== entry.personIds.length ||
                !entry.personIds.every((id) => people.some(p => p.id === id)))
                fail('Unknown or duplicate goal person');
        }
        if (entry.partnerId !== undefined && (typeof entry.partnerId !== 'string' || !people.some(p => p.id === entry.partnerId)))
            fail('Unknown goal partner');
    }
    if (value.autoExecute) {
        const untargeted = pack.actions.filter(a => !a.requiresTarget).length;
        const targeted = pack.actions.filter(a => a.requiresTarget).length;
        // Static seed-bounded registry: auto-execution must never stall later
        // because a configured context exceeds the planning budget.
        const counts = new Map();
        for (const resource of pack.resources)
            counts.set(resource.contextId, (counts.get(resource.contextId) ?? 0) + 1);
        const maxPerContext = Math.max(0, ...counts.values());
        if (untargeted + targeted * maxPerContext > Number(value.maxCandidates))
            fail('Auto-planning candidate budget is below the seeded resource/action count');
    }
}
const ordinal = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const compare = (a, b) => Number(b.allowed) - Number(a.allowed) ||
    (b.score ?? -Infinity) - (a.score ?? -Infinity) || ordinal(a.actionId, b.actionId) ||
    ordinal(a.targetId ?? '', b.targetId ?? '');
export function planDomainGoals(s, personId, request = {}) {
    const first = planOneStep(s, personId, request);
    return isMultiStepPlanning(s.planning) ? planMultiStep(s, personId, request, first) : first;
}
function planOneStep(s, personId, request = {}) {
    if (!Object.hasOwn(s.people, personId))
        throw new WorldError('UNKNOWN_PERSON', 'Unknown planner actor');
    if (!s.planning || !s.actions || !s.memory || !s.decision)
        throw new WorldError('FEATURE_NOT_ENABLED', 'Goal planning is not enabled');
    if (!record(request) || !keys(request, ['targetId']) || request.targetId !== undefined &&
        (typeof request.targetId !== 'string' || !identifier(request.targetId)))
        throw new WorldError('INVALID_ACTION_TARGET', 'Invalid planning request');
    const policy = s.planning, pack = s.actions.pack, contextId = s.people[personId].contextId;
    const agent = s.scheduler.agents[personId];
    const projected = agent ? { activity: agent.activity === 'ACTION' ? 'WAIT' : agent.activity,
        updatedAt: agent.updatedAt, needs: { ...agent.needs } } : null;
    if (projected) {
        if (hasTemporalConsistencyV8(s.socialVisits?.config))
            accrueDomainNeeds(s, personId, projected, s.simMinute);
        else
            advanceNeeds(projected, s.simMinute);
    }
    const availableTargets = request.targetId !== undefined ? [request.targetId] : Object.values(s.actions.resources)
        .filter(r => r.contextId === contextId).map(r => r.id).sort();
    const candidateCount = pack.actions.filter(a => !a.requiresTarget).length +
        pack.actions.filter(a => a.requiresTarget).length * availableTargets.length;
    if (candidateCount > policy.maxCandidates)
        throw new WorldError('PLANNING_BUDGET_EXCEEDED', 'Configured planning candidate budget exceeded');
    const applicable = policy.goals.filter(g => !g.personIds || g.personIds.includes(personId));
    const options = [];
    for (const targetId of [null, ...availableTargets]) {
        const decision = evaluateDomainDecision(s, personId, targetId === null ? {} : { targetId });
        for (const base of decision.options) {
            const definition = pack.actions.find(a => a.id === base.actionId);
            if (definition.requiresTarget !== (targetId !== null))
                continue;
            if (!base.allowed) {
                options.push({ actionId: base.actionId, targetId, allowed: false, reason: base.reason,
                    score: null, factors: null, impacts: [], evidence: [] });
                continue;
            }
            const values = {
                ACTOR: { ...(s.actions.actorValues[personId] ?? {}) },
                TARGET: { ...(targetId ? s.actions.resources[targetId]?.values ?? {} : {}) },
                NEED: { ...(projected?.needs ?? {}) }
            };
            const impacts = [];
            for (const effect of definition.effects) {
                const before = values[effect.scope][effect.key];
                // The capability evaluator has already rejected absent values and out-of-bounds effects.
                if (before === undefined)
                    continue;
                const after = effect.op === 'add' ? before + effect.value : effect.value;
                values[effect.scope][effect.key] = after;
                for (const goal of applicable.filter(g => g.scope === effect.scope && g.key === effect.key)) {
                    const gain = (Math.abs(before - goal.desired) - Math.abs(after - goal.desired)) * goal.weight;
                    impacts.push({ goalId: goal.id, before, after, desired: goal.desired, weight: goal.weight, contribution: gain });
                }
            }
            const goals = impacts.reduce((a, b) => a + b.contribution, 0);
            const memory = Math.trunc((base.factors?.memory ?? 0) * policy.memoryWeight / 100);
            const duration = -definition.durationMinutes * policy.durationPenalty;
            options.push({ actionId: base.actionId, targetId, allowed: true, reason: null,
                score: goals + memory + duration, factors: { goals, memory, duration }, impacts, evidence: base.evidence });
        }
    }
    options.sort(compare);
    const winner = options.find(o => o.allowed && o.score !== null && o.score >= policy.minUtility) ?? null;
    return { schemaVersion: 1, ruleVersion: 1, personId, worldVersion: s.version, simMinute: s.simMinute,
        chosenActionId: winner?.actionId ?? null, chosenTargetId: winner?.targetId ?? null,
        minUtility: policy.minUtility, options,
        uncertainty: options.some(o => o.evidence.some(e => e.knowledgeType === 'REPORTED' || e.status !== 'CONFIRMED')) ?
            'UNCONFIRMED_INFORMATION' : 'NONE' };
}
/** V2 bounded depth-first forecast. It does not modify a world, publish future
 * memories, reserve a resource, or assume any other actor will stand still.
 * Every simulated transition goes through the action engine's real gates. */
function planMultiStep(s, personId, request, first) {
    const policy = s.planning;
    const v3 = policy.ruleVersion === 2 ? null : policy;
    const v5 = policy.ruleVersion === 5 ? policy : null;
    const fixed = hasReviewHardening(policy);
    const goals = policy.goals.filter(g => !g.personIds || g.personIds.includes(personId));
    const contextId = s.people[personId].contextId;
    const targets = request.targetId !== undefined ? [request.targetId] : Object.values(s.actions.resources)
        .filter(r => r.contextId === contextId).map(r => r.id).sort(ordinal);
    const commitments = v3?.commitments.filter(c => c.personId === personId) ?? [];
    const riskAversion = v3?.riskProfiles.find(r => r.personId === personId)?.aversion ?? 0;
    const activeStep = s.scheduler.agents[personId]?.intention?.steps[0] ?? null;
    const priority = (goalId) => v3?.goalPriorities.find(p => p.personId === personId && p.goalId === goalId)?.multiplier ?? 1;
    const partnerWeightPct = (score, base, cfg) => {
        const raw = 100 + Math.trunc((score - base) * cfg.relationshipGainPct / 100);
        return Math.max(cfg.minPartnerWeightPct, Math.min(cfg.maxPartnerWeightPct, raw));
    };
    const activeSocialCommitments = v5 && s.socialCommitments ?
        Object.values(s.socialCommitments.records)
            .filter(r => r.status === 'ACCEPTED' && r.promisorId === personId && r.acceptedAt !== null && s.simMinute <= r.dueAt)
            .sort((a, b) => a.proposedAt - b.proposedAt || ordinal(a.id, b.id)) : [];
    const partnerMap = new Map();
    if (v5) {
        const partnerIds = [...new Set([
                ...activeSocialCommitments.map(c => c.requesterId),
                ...goals.filter(g => g.partnerId !== undefined).map(g => g.partnerId)
            ])].sort(ordinal);
        for (const partnerId of partnerIds) {
            const exp = s.socialCommitments ? evaluatePartnerExperience(s, personId, partnerId) :
                { partnerId, score: 50, base: 50, threshold: 50, evidence: [] };
            partnerMap.set(partnerId, { partnerId, score: exp.score, base: exp.base,
                weightPct: partnerWeightPct(exp.score, exp.base, v5), evidence: exp.evidence });
        }
    }
    // A deadline's urgency is evaluated at *current* model time, not at a
    // speculative future tick. Waiting never creates reward out of thin air.
    const urgent = (c) => s.simMinute >= c.dueAt - c.urgencyWindowMinutes;
    const fulfilled = (state, c) => {
        const g = goals.find(g => g.id === c.goalId);
        if (g.scope === 'TARGET') {
            // V4+ matches objective(): unrelated resources do not invalidate a target goal.
            const relevant = fixed ? targets.filter(id => state.actions.resources[id]?.values[g.key] !== undefined) : targets;
            return relevant.length > 0 && relevant.every(id => state.actions.resources[id]?.values[g.key] === g.desired);
        }
        const value = g.scope === 'ACTOR' ? state.actions.actorValues[personId]?.[g.key] : state.scheduler.agents[personId]?.needs[g.key];
        return value === g.desired;
    };
    const goalDelta = (state, g) => {
        if (g.scope === 'TARGET') {
            let total = 0;
            for (const id of targets) {
                const v = state.actions.resources[id]?.values[g.key];
                if (v !== undefined)
                    total -= Math.abs(v - g.desired);
            }
            return total;
        }
        const values = {
            ACTOR: state.actions.actorValues[personId] ?? {}, NEED: state.scheduler.agents[personId]?.needs ?? {}
        };
        const v = values[g.scope][g.key];
        return v !== undefined ? -Math.abs(v - g.desired) : 0;
    };
    // Missing target values do not become fabricated state. All target goals are
    // summed over the visible, co-located declared resources, never a global feed.
    const objective = (state, onlyCommitments = false) => {
        let sum = 0;
        for (const g of goals) {
            const extra = commitments.filter(c => c.goalId === g.id && urgent(c) && !fulfilled(s, c))
                .reduce((acc, c) => acc + c.urgencyWeight, 0);
            const weight = onlyCommitments ? extra : g.weight * priority(g.id);
            if (weight === 0)
                continue;
            sum += goalDelta(state, g) * weight;
        }
        return sum;
    };
    const relationshipGain = (state) => {
        if (!v5)
            return 0;
        let total = 0;
        for (const g of goals) {
            if (!g.partnerId)
                continue;
            const delta = (goalDelta(state, g) - goalDelta(s, g)) * g.weight * priority(g.id);
            if (delta > 0) {
                const weightPct = partnerMap.get(g.partnerId).weightPct;
                total += Math.trunc(delta * (weightPct - 100) / 100);
            }
        }
        return total;
    };
    const startScore = objective(s), startCommitment = objective(s, true);
    let nodes = 0, truncated = false;
    let best = null;
    const signature = (steps) => steps.map(x => x.actionId + '@' + (x.targetId ?? '')).join('/');
    // If two paths produce the same final utility, prefer the one whose first
    // action has the stronger real, current-world evidence/utility. A relay or
    // imagined future observation cannot break the tie.
    const firstScore = (steps) => first.options.find(x => x.actionId === steps[0]?.actionId && x.targetId === steps[0]?.targetId)?.score ?? -Infinity;
    const better = (steps, score, step1Score) => best === null || score > best.score ||
        score === best.score && (steps.length < best.steps.length || steps.length === best.steps.length &&
            (firstScore(steps) > firstScore(best.steps) || firstScore(steps) === firstScore(best.steps) &&
                (v5 ? step1Score > best.step1Score || step1Score === best.step1Score && ordinal(signature(steps), signature(best.steps)) < 0 :
                    ordinal(signature(steps), signature(best.steps)) < 0)));
    function expand(state, steps, memoryTotal, durationTotal, deadlineTotal = 0, fulfilledSocial = [], missedSocial = [], socialRewardTotal = 0, socialDeadlineTotal = 0, firstV5Score = 0) {
        if (steps.length >= policy.maxDepth || truncated)
            return;
        const candidateCount = state.actions.pack.actions.filter(a => !a.requiresTarget).length +
            state.actions.pack.actions.filter(a => a.requiresTarget).length * targets.length;
        if (candidateCount > policy.maxCandidates)
            throw new WorldError('PLANNING_BUDGET_EXCEEDED', 'V2 candidate budget exceeded');
        const choices = [];
        for (const targetId of [null, ...targets]) {
            const trace = evaluateDomainDecision(state, personId, targetId === null ? {} : { targetId });
            for (const option of trace.options) {
                const definition = state.actions.pack.actions.find(a => a.id === option.actionId);
                if (definition.requiresTarget !== (targetId !== null) || !option.allowed)
                    continue;
                choices.push({ step: { actionId: option.actionId, targetId },
                    memory: Math.trunc((option.factors?.memory ?? 0) * policy.memoryWeight / 100),
                    duration: definition.durationMinutes });
            }
        }
        choices.sort((a, b) => ordinal(a.step.actionId, b.step.actionId) || ordinal(a.step.targetId ?? '', b.step.targetId ?? ''));
        for (const candidate of choices) {
            if (nodes >= policy.maxSearchNodes) {
                truncated = true;
                break;
            }
            nodes++;
            const agentSrc = state.scheduler.agents[personId];
            const stepTarget = candidate.step.targetId;
            const next = {
                ...state,
                actions: {
                    ...state.actions,
                    actorValues: { ...state.actions.actorValues, [personId]: { ...(state.actions.actorValues[personId] ?? {}) } },
                    resources: stepTarget ? { ...state.actions.resources, [stepTarget]: { ...state.actions.resources[stepTarget],
                            values: { ...state.actions.resources[stepTarget].values } } } : state.actions.resources
                },
                scheduler: {
                    ...state.scheduler,
                    agents: agentSrc ? { ...state.scheduler.agents, [personId]: clone(agentSrc) } : state.scheduler.agents
                }
            };
            const definition = next.actions.pack.actions.find(a => a.id === candidate.step.actionId);
            if (candidate.duration) {
                if (!Number.isSafeInteger(next.simMinute + candidate.duration))
                    continue;
                next.simMinute += candidate.duration;
                const agent = next.scheduler.agents[personId];
                if (agent) {
                    const proxy = { activity: 'WAIT', updatedAt: agent.updatedAt, needs: agent.needs };
                    if (hasTemporalConsistencyV8(next.socialVisits?.config))
                        accrueDomainNeeds(next, personId, proxy, next.simMinute);
                    else
                        advanceNeeds(proxy, next.simMinute);
                    agent.updatedAt = proxy.updatedAt;
                }
            }
            let applied;
            try {
                applied = previewRegisteredEffects(next, personId, definition.id, candidate.step.targetId);
            }
            catch (e) {
                if (e instanceof WorldError)
                    continue;
                throw e;
            }
            // No-op steps are excluded; otherwise cyclic set operations could create
            // apparent planning progress from memory-only bonuses without state change.
            if (!applied.some(e => e.before !== e.after))
                continue;
            for (const e of applied) {
                if (e.scope === 'ACTOR')
                    next.actions.actorValues[personId][e.key] = e.after;
                else if (e.scope === 'TARGET')
                    next.actions.resources[candidate.step.targetId].values[e.key] = e.after;
                else
                    next.scheduler.agents[personId].needs[e.key] = e.after;
            }
            const added = [...steps, candidate.step];
            // The same first-hand evidence may not be counted repeatedly within a
            // speculative sequence. New memories are never fabricated in forecasts.
            const previous = steps.some(x => x.actionId === candidate.step.actionId && x.targetId === candidate.step.targetId);
            const components = { goals: objective(next) - startScore,
                memory: memoryTotal + (previous ? 0 : candidate.memory),
                duration: durationTotal - candidate.duration * policy.durationPenalty,
                steps: -added.length * policy.stepPenalty };
            if (v3) {
                components.commitments = objective(next, true) - startCommitment;
                components.risk = -added.reduce((sum, step) => sum +
                    (v3.actionRisks.find(r => r.actionId === step.actionId)?.exposure ?? 0) * riskAversion, 0);
                components.continuity = activeStep &&
                    (activeStep.actionId !== added[0].actionId || activeStep.targetId !== added[0].targetId) ? -v3.switchPenalty : 0;
                // Obligations missed during an action remain missed even if a later
                // step repairs the deficit. Evaluate the state at the deadline, before
                // the action-completion effects are published.
                components.deadline = deadlineTotal - commitments.reduce((sum, c) => sum +
                    (state.simMinute <= c.dueAt && next.simMinute > c.dueAt && !fulfilled(state, c) ? c.latePenalty : 0), 0);
            }
            let nextFulfilledSocial = fulfilledSocial, nextMissedSocial = missedSocial;
            let nextSocialReward = socialRewardTotal, nextSocialDeadline = socialDeadlineTotal;
            if (v5) {
                const fulfilledSet = new Set(fulfilledSocial);
                const matched = activeSocialCommitments.find(r => !fulfilledSet.has(r.id) &&
                    r.actionId === definition.id && r.targetId === candidate.step.targetId && r.contextId === contextId &&
                    r.acceptedAt !== null && state.simMinute >= r.acceptedAt && next.simMinute <= r.dueAt);
                if (matched) {
                    nextFulfilledSocial = [...fulfilledSocial, matched.id];
                    fulfilledSet.add(matched.id);
                    const isUrgent = s.simMinute >= matched.dueAt - v5.socialCommitmentUrgencyWindowMinutes;
                    const raw = v5.socialCommitmentBaseValue + (isUrgent ? v5.socialCommitmentUrgencyBonus : 0);
                    nextSocialReward += Math.trunc(raw * partnerMap.get(matched.requesterId).weightPct / 100);
                }
                const missedSet = new Set(missedSocial);
                for (const r of activeSocialCommitments) {
                    if (fulfilledSet.has(r.id) || missedSet.has(r.id))
                        continue;
                    if (state.simMinute <= r.dueAt && next.simMinute > r.dueAt) {
                        nextMissedSocial = [...nextMissedSocial, r.id];
                        missedSet.add(r.id);
                        nextSocialDeadline -= Math.trunc(v5.socialCommitmentMissPenalty * partnerMap.get(r.requesterId).weightPct / 100);
                    }
                }
                components.relationship = relationshipGain(next);
                components.socialCommitments = nextSocialReward;
                components.socialDeadline = nextSocialDeadline;
            }
            const score = Object.values(components).reduce((sum, n) => sum + n, 0);
            const step1Score = added.length === 1 ? score : firstV5Score;
            if (score >= policy.minUtility && better(added, score, step1Score))
                best = { steps: added, score, step1Score, components,
                    fulfilledSocialIds: nextFulfilledSocial, missedSocialIds: nextMissedSocial };
            if (added.length < policy.maxDepth)
                expand(next, added, components.memory, components.duration, components.deadline ?? 0, nextFulfilledSocial, nextMissedSocial, nextSocialReward, nextSocialDeadline, step1Score);
        }
    }
    expand(s, [], 0, 0);
    const selected = best;
    const steps = selected?.steps ?? [];
    const active = s.scheduler.agents[personId]?.intention ?? null;
    const shared = { ...first,
        chosenActionId: steps[0]?.actionId ?? null, chosenTargetId: steps[0]?.targetId ?? null,
        steps, plannedUtility: selected?.score ?? null, searchNodes: nodes, searchTruncated: truncated,
        activeIntention: active ? clone(active) : null };
    if (v5) {
        const fulfilledInPlan = new Set(selected?.fulfilledSocialIds ?? []);
        const missedInPlan = new Set(selected?.missedSocialIds ?? []);
        return { ...shared, ruleVersion: 5,
            scoreComponents: (selected?.components ?? null),
            consideredCommitments: commitments.map(c => ({ id: c.id, goalId: c.goalId, dueAt: c.dueAt,
                beneficiaryId: c.beneficiaryId ?? null, urgencyActive: urgent(c), fulfilled: fulfilled(s, c) })),
            riskAssumptions: steps.map(step => ({ actionId: step.actionId,
                exposure: v5.actionRisks.find(r => r.actionId === step.actionId)?.exposure ?? 0, aversion: riskAversion })),
            consideredSocialCommitments: activeSocialCommitments.map(r => {
                const partner = partnerMap.get(r.requesterId);
                return { id: r.id, partnerId: r.requesterId, actionId: r.actionId, targetId: r.targetId, dueAt: r.dueAt,
                    urgencyActive: s.simMinute >= r.dueAt - v5.socialCommitmentUrgencyWindowMinutes,
                    relationshipScore: partner.score, partnerWeightPct: partner.weightPct,
                    willFulfillInPlan: fulfilledInPlan.has(r.id), missedInPlan: missedInPlan.has(r.id),
                    evidence: clone(partner.evidence) };
            }),
            partnerExperiences: [...partnerMap.values()].map(x => clone(x)) };
    }
    if (v3 && v3.ruleVersion !== 5)
        return { ...shared, ruleVersion: v3.ruleVersion,
            scoreComponents: (selected?.components ?? null),
            consideredCommitments: commitments.map(c => ({ id: c.id, goalId: c.goalId, dueAt: c.dueAt,
                beneficiaryId: c.beneficiaryId ?? null, urgencyActive: urgent(c), fulfilled: fulfilled(s, c) })),
            riskAssumptions: steps.map(step => ({ actionId: step.actionId,
                exposure: v3.actionRisks.find(r => r.actionId === step.actionId)?.exposure ?? 0, aversion: riskAversion })) };
    return { ...shared, ruleVersion: 2,
        scoreComponents: (selected?.components ?? null) };
}
