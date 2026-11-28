import { effectiveDomainProfile } from './domain-effective-profile.js';
export { effectiveDomainProfile } from './domain-effective-profile.js';
/** ALW-008/009. Private, event-sourced working memory. Derived perceptions and
 * records are mandatory atomic consequences, never arbitrary host-authored facts. */
import { canonical, clone } from './canonical.js';
import { WorldError } from './types.js';
import { PORTABLE_TRAITS } from './portable-personality.js';
import { householdExperience, landmarkEvidenceEntities, incidentalLandmarkExperience, INCIDENTAL_DISCOVERY_MARKER } from './house-experience.js';
import { projectSubjectiveClaims } from './belief-revision.js';
export const DEFAULT_DOMAIN_MEMORY = { schemaVersion: 1, ruleVersion: 1, observePublicActions: false,
    episodeLimit: 64, summaryLimit: 16, beliefLimit: 32, reportGrants: [] };
const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const integer = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && Number(n) >= min && Number(n) <= max;
const keys = (o, allowed) => Object.keys(o).every(k => allowed.includes(k));
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const clamp = (v) => Math.max(-100, Math.min(100, v));
const TRAITS_TO_DEVELOP = ['initiative', 'quietPreference', 'uncertaintyTolerance'];
const zeroTraits = () => Object.fromEntries(PORTABLE_TRAITS.map(t => [t, 0]));
export function ownDomainDevelopment(s, ownerId) {
    const memory = s.memory;
    if (!memory || memory.config.ruleVersion < 2 || !Object.hasOwn(s.people, ownerId))
        return null;
    const all = memory.development;
    const dev = all && Object.hasOwn(all, ownerId) ? all[ownerId] : undefined;
    if (!dev)
        return null;
    const baseline = s.personalities.profiles.find(p => p.personId === ownerId);
    if (!baseline)
        return null;
    return clone({ schemaVersion: 1, ruleVersion: memory.config.ruleVersion, personId: ownerId, at: s.simMinute,
        baselineTraits: baseline.traits, effectiveTraits: effectiveDomainProfile(s, ownerId).traits, ...dev });
}
const kinds = ['EXPERIENCED', 'OBSERVED', 'REPORTED', 'INFERRED'];
const refs = (xs, limit = 16) => [...new Set(xs)].slice(-limit);
const seq = (s, id) => Number(id.slice(s.worldId.length + 1));
function valid(ok, message, code = 'INVALID_MEMORY') { if (!ok)
    throw new WorldError(code, message); }
export function validateDomainMemoryConfig(c, people) {
    valid(record(c) && keys(c, ['schemaVersion', 'ruleVersion', 'observePublicActions', 'episodeLimit', 'summaryLimit', 'beliefLimit', 'reportGrants']) &&
        c.schemaVersion === 1 && (c.ruleVersion === 1 || c.ruleVersion === 2 || c.ruleVersion === 3 || c.ruleVersion === 4) && typeof c.observePublicActions === 'boolean' && integer(c.episodeLimit, 4, 256) &&
        integer(c.summaryLimit, 1, 64) && integer(c.beliefLimit, 1, 128) && Array.isArray(c.reportGrants) && c.reportGrants.length <= 4096, 'Unsupported domain memory configuration');
    valid(c.reportGrants.every((g) => record(g) && keys(g, ['senderId', 'recipientId']) && g.senderId !== g.recipientId &&
        people.some(p => p.id === g.senderId) && people.some(p => p.id === g.recipientId)) &&
        new Set(c.reportGrants.map((g) => `${g.senderId}/${g.recipientId}`)).size === c.reportGrants.length, 'Invalid report consent grants');
}
export function initialDomainMemory(config, people) {
    return { schemaVersion: 1, config: clone(config), byNpc: Object.fromEntries(people.map(p => [p.id, { records: [], beliefs: {} }])), pending: [],
        ...(config.ruleVersion >= 2 ? { development: Object.fromEntries(people.map(p => [p.id,
                { traitDeltas: zeroTraits(), lastDay: null, pendingDays: [], recentChanges: [] }])) } : {}) };
}
function ledger(s, ownerId) {
    valid(s.memory && Object.hasOwn(s.memory.byNpc, ownerId), 'No enabled memory for this owner', 'MEMORY_DENIED');
    return s.memory.byNpc[ownerId];
}
function ownRecord(s, ownerId, memoryId) {
    const m = ledger(s, ownerId).records.find(r => r.id === memoryId);
    valid(m, 'Memory is not in this owner\'s working set', 'MEMORY_DENIED');
    return m;
}
function baseDraft(s, ownerId, eventId) {
    return { id: `memory:${ownerId}:${eventId}`, ownerId, sourceEventId: eventId, at: s.simMinute, contextId: s.people[ownerId].contextId,
        subjectId: ownerId, actionId: null, outcome: null, entities: [ownerId, s.people[ownerId].contextId], validUntil: null, kind: 'EPISODE', knowledgeType: 'EXPERIENCED', originKnowledgeType: 'EXPERIENCED',
        summary: '', topic: '', importance: 25, valence: 0, confidence: 100, status: 'CONFIRMED', sensitivity: 'PRIVATE',
        propositions: [], evidenceIds: [eventId], derivedFrom: [], reportChain: [], contradictionIds: [], appraisalBasis: null };
}
/** Called after the verified source transition, while the same transaction is open.
 * A public feed alone never grants knowledge to distant/travelling/busy NPCs. */
export function queueExperience(s, before, e) {
    if (!s.memory)
        return;
    const p = e.payload;
    // V3 is explicitly seeded: old journals retain their historical memory rules.
    // The source transition has already passed the domain reducer's validation.
    if (s.memory.config.ruleVersion >= 3) {
        const incidental = incidentalLandmarkExperience(e, s, before);
        const experience = incidental ?? householdExperience(e, s);
        if (experience) {
            if (!Object.hasOwn(s.people, experience.ownerId))
                return;
            const m = baseDraft(s, experience.ownerId, e.eventId);
            m.topic = experience.topic;
            m.summary = experience.summary;
            m.importance = experience.importance;
            m.valence = experience.valence;
            m.outcome = experience.outcome ?? 'COMPLETED';
            // V3 journals must reproduce their original entity arrays byte for byte.
            if (s.memory.config.ruleVersion === 4 && experience.landmarkIds !== undefined)
                m.entities = [...new Set([...m.entities, ...landmarkEvidenceEntities(experience.landmarkIds)])];
            if (incidental)
                m.entities.push(INCIDENTAL_DISCOVERY_MARKER);
            s.memory.pending.push({ draft: m, needsPerception: true, perceptionEventId: null });
            return;
        }
    }
    const action = e.type === 'ActionStartedV2' || e.type === 'ActionCompletedV2';
    const social = ['CommitmentOfferedV2', 'CommitmentProposedV2', 'CommitmentRespondedV2', 'CommitmentCancelledV2', 'CommitmentFulfilledV2', 'CommitmentMissedV2', 'CommitmentExpiredV2'].includes(e.type);
    const boundary = e.type === 'ContactBoundaryChangedV2';
    const contact = ['ContactInvitedV2', 'ContactRespondedV2', 'ContactCompletedV2', 'ContactInterruptedV2', 'ContactExpiredV2'].includes(e.type);
    const context = e.type === 'ContextEnteredV2' || e.type === 'ContextTravelStartedV2' || e.type === 'SchedulerStep' && p.choice === 'CONTEXT_ARRIVED' ||
        e.type === 'LocalPositionAdvancedV2' && typeof p.enteredContextId === 'string';
    if (!action && !context && !social && !contact && !boundary)
        return;
    if (boundary) {
        const m = baseDraft(s, p.ownerId, e.eventId);
        m.subjectId = p.partnerId;
        m.topic = `contact-boundary:${p.partnerId}:WITHDRAWN`;
        m.summary = 'Eigene Entscheidung, vorerst Abstand zu halten.';
        m.importance = 65;
        m.valence = -15;
        m.entities = [p.ownerId, p.partnerId];
        m.evidenceIds = [e.eventId, p.sourceEventId];
        s.memory.pending.push({ draft: m, needsPerception: true, perceptionEventId: null });
        return;
    }
    if (contact) {
        const row = s.socialContacts?.records[p.id];
        if (!row)
            return;
        for (const ownerId of [row.initiatorId, row.recipientId]) {
            const m = baseDraft(s, ownerId, e.eventId);
            m.subjectId = ownerId === row.initiatorId ? row.recipientId : row.initiatorId;
            m.topic = `social-contact:${p.id}:${row.status}`;
            m.summary = `Kontakt ${p.id}: ${row.status}.`;
            m.entities = [row.initiatorId, row.recipientId];
            m.importance = 50;
            m.valence = row.status === 'COMPLETED' ? 25 : row.status === 'DECLINED' ? -20 : row.status === 'INTERRUPTED' ? -8 : 0;
            s.memory.pending.push({ draft: m, needsPerception: true, perceptionEventId: null });
        }
        return;
    }
    if (social) {
        // Only the two directly involved principals receive this witnessed event.
        // No public event feed and no synthetic remote observation.
        const status = e.type.replace('Commitment', '').replace('V2', '').toUpperCase();
        const first = e.affectedIds[0], second = e.affectedIds[1];
        for (const ownerId of [first, second]) {
            const m = baseDraft(s, ownerId, e.eventId);
            m.subjectId = ownerId === first ? second : first;
            m.topic = `social-commitment:${p.id}:${status}`;
            m.summary = `Soziale Vereinbarung ${p.id}: ${status}.`;
            m.entities = [first, second];
            m.importance = 70;
            m.confidence = 100;
            m.valence = status === 'FULFILLED' ? 30 : status === 'MISSED' ? -35 : status === 'CANCELLED' ? -10 : 0;
            m.evidenceIds = [e.eventId, ...(p.proofEventId ? [p.proofEventId] : [])];
            s.memory.pending.push({ draft: m, needsPerception: true, perceptionEventId: null });
        }
        return;
    }
    const ownerId = action ? p.execution.actorId : p.personId;
    const contextId = action ? p.execution.contextId : s.people[ownerId].contextId;
    const owners = [ownerId];
    if (action && e.visibility === 'PUBLIC' && s.memory.config.observePublicActions) {
        owners.push(...Object.keys(before.people).sort().filter(id => id !== ownerId && before.people[id].contextId === contextId &&
            !before.scheduler.agents[id]?.transit && (!before.scheduler.agents[id] || before.scheduler.agents[id].activity === 'WAIT')));
    }
    for (const id of owners) {
        const m = baseDraft(s, id, e.eventId);
        m.subjectId = ownerId;
        m.contextId = contextId;
        if (id !== ownerId) {
            m.knowledgeType = 'OBSERVED';
            m.originKnowledgeType = 'OBSERVED';
            m.importance = 30;
        }
        if (action) {
            const x = p.execution;
            m.actionId = x.actionId;
            m.outcome = x.status;
            m.topic = `action:${x.actionId}:${ownerId}:${x.status}`;
            m.summary = `Aktion ${x.actionId}: ${x.status}.`;
            if (id === ownerId) {
                m.importance = x.status === 'RUNNING' ? 25 : 60;
                if (x.status !== 'RUNNING') {
                    const traits = s.personalities.profiles.find(n => n.personId === id).traits, needs = s.scheduler.agents[id]?.needs;
                    m.appraisalBasis = { curiosity: traits.curiosity, persistence: traits.persistence, stress: needs?.stress ?? null, energy: needs?.energy ?? null };
                    m.valence = clamp((x.status === 'COMPLETED' ? 20 + Math.floor(traits.curiosity / 2) : -25 - (10 - traits.persistence)) -
                        Math.floor((needs?.stress ?? 0) / 10) - ((needs?.energy ?? 100) < 20 ? 5 : 0));
                }
                const finalValues = new Map();
                for (const v of p.effects ?? []) {
                    const subjectId = v.scope === 'TARGET' ? x.targetId : id;
                    finalValues.set(`${v.scope}/${subjectId}/${v.key}`, { scope: v.scope, subjectId, attribute: v.key, value: v.after, asOfEventId: e.eventId });
                }
                m.propositions = [...finalValues.values()];
            }
        }
        else {
            m.topic = `context:${e.type}`;
            m.summary = e.type === 'ContextTravelStartedV2' ? `Reise nach ${p.toContextId} begonnen.` : `Kontext ${s.people[id].contextId} erreicht.`;
        }
        m.entities = [...new Set([id, ownerId, contextId, ...m.propositions.map(p => p.subjectId)])];
        s.memory.pending.push({ draft: m, needsPerception: true, perceptionEventId: null });
    }
}
export function nextMemoryChange(s) {
    const head = s.memory?.pending[0];
    if (!head)
        return null;
    const affectedIds = [head.draft.ownerId];
    if (head.needsPerception && !head.perceptionEventId)
        return { type: 'NpcObservedV2', actorId: null, affectedIds, visibility: 'PRIVATE',
            payload: { contractVersion: 1, ownerId: head.draft.ownerId, sourceEventId: head.draft.sourceEventId, at: head.draft.at,
                contextId: head.draft.contextId, knowledgeType: head.draft.knowledgeType, subjectId: head.draft.subjectId } };
    return { type: 'PrivateMemoryAddedV2', actorId: null, affectedIds, visibility: 'PRIVATE', payload: { contractVersion: 1,
            memory: { ...clone(head.draft), perceptionEventId: head.perceptionEventId, memoryEventId: `${s.worldId}:${s.version + 1}` } } };
}
const beliefKey = (p) => `${p.scope}/${p.subjectId}/${p.attribute}/${p.asOfEventId}`;
function updateBeliefs(s, m) {
    const l = ledger(s, m.ownerId);
    for (const p of m.propositions) {
        const key = beliefKey(p);
        let b = l.beliefs[key];
        if (!b) {
            if (Object.keys(l.beliefs).length >= s.memory.config.beliefLimit) {
                const oldest = Object.values(l.beliefs).sort((a, b) => a.lastAt - b.lastAt || seq(s, a.lastEventId) - seq(s, b.lastEventId) || cmp(a.key, b.key))[0];
                delete l.beliefs[oldest.key];
            }
            b = { key, scope: p.scope, subjectId: p.subjectId, attribute: p.attribute, asOfEventId: p.asOfEventId,
                status: 'UNCONFIRMED', alternatives: [], lastAt: m.at, lastEventId: m.memoryEventId };
            l.beliefs[key] = b;
        }
        let alternative = b.alternatives.find(a => a.value === p.value);
        if (!alternative) {
            if (b.alternatives.length)
                b.status = 'DISPUTED';
            alternative = { value: p.value, confidence: m.confidence, knowledgeType: m.knowledgeType, memoryIds: [], evidenceIds: [] };
            if (b.alternatives.length >= 8)
                b.alternatives.shift();
            b.alternatives.push(alternative);
        }
        alternative.confidence = Math.max(alternative.confidence, m.confidence);
        if (m.confidence >= alternative.confidence)
            alternative.knowledgeType = m.knowledgeType;
        alternative.memoryIds = refs([...alternative.memoryIds, m.id], 8);
        alternative.evidenceIds = refs([...alternative.evidenceIds, ...m.evidenceIds], 8);
        if (b.status !== 'DISPUTED')
            b.status = b.alternatives.some(a => ['EXPERIENCED', 'OBSERVED'].includes(a.knowledgeType)) ? 'SUPPORTED' : 'UNCONFIRMED';
        b.lastAt = m.at;
        b.lastEventId = m.memoryEventId;
    }
    for (const r of l.records) {
        const conflicts = r.propositions.flatMap(p => {
            const b = l.beliefs[beliefKey(p)];
            return b?.status === 'DISPUTED' ? b.alternatives.filter(a => a.value !== p.value).flatMap(a => a.memoryIds) : [];
        });
        r.contradictionIds = refs([...r.contradictionIds, ...conflicts], 8);
        if (r.contradictionIds.length && !['EXPERIENCED', 'OBSERVED'].includes(r.knowledgeType))
            r.status = 'DISPUTED';
    }
}
/** Lowest priority is discarded first; order ties by age and journal sequence. */
function evictionPriority(r) {
    if (r.outcome === 'RUNNING' || r.topic.startsWith('context:'))
        return 0;
    if (r.topic.endsWith(':PROPOSED') || r.topic.endsWith(':INVITED'))
        return 1;
    if (r.topic.startsWith('social-commitment:') || r.topic.startsWith('social-contact:') ||
        r.topic.startsWith('contact-boundary:') || r.outcome === 'FAILED')
        return 3;
    return 2;
}
/** Bounded and reversible slow learning from directly experienced, terminal events. */
function developDomainTraits(s, m) {
    const dev = s.memory.development;
    if (!dev || !Object.hasOwn(dev, m.ownerId))
        return;
    const day = Math.floor(m.at / 1440), dir = Math.sign(m.valence), signals = zeroTraits();
    if (m.topic.startsWith('social-contact:') || m.topic.startsWith('contact-boundary:')) {
        signals.initiative = dir;
        signals.quietPreference = -dir;
    }
    else if (m.topic.startsWith('social-commitment:')) {
        signals.initiative = dir;
        signals.uncertaintyTolerance = dir;
    }
    else if (m.topic.startsWith('action:') && m.outcome !== 'RUNNING') {
        signals.uncertaintyTolerance = dir;
    }
    else
        return;
    const d = dev[m.ownerId];
    if (d.lastDay === day)
        return;
    d.pendingDays = d.pendingDays.filter(x => x.day >= day - 29);
    d.pendingDays.push({ day, sourceEventId: m.memoryEventId, signals });
    d.lastDay = day;
    if (d.pendingDays.length < 5)
        return;
    const baseline = s.personalities.profiles.find(p => p.personId === m.ownerId).traits;
    const before = clone(d.traitDeltas);
    for (const trait of TRAITS_TO_DEVELOP) {
        const pressure = d.pendingDays.reduce((total, x) => total + x.signals[trait], 0);
        if (Math.abs(pressure) >= 3) {
            const proposal = Math.max(-2, Math.min(2, d.traitDeltas[trait] + Math.sign(pressure)));
            d.traitDeltas[trait] = Math.max(0, Math.min(10, baseline[trait] + proposal)) - baseline[trait];
        }
    }
    if (canonical(before) !== canonical(d.traitDeltas)) {
        d.recentChanges.push({ at: m.at, before, after: clone(d.traitDeltas), evidenceIds: d.pendingDays.map(x => x.sourceEventId) });
        if (d.recentChanges.length > 8)
            d.recentChanges.shift();
    }
    d.pendingDays = [];
}
function addRecord(s, m) {
    const l = ledger(s, m.ownerId);
    valid(!l.records.some(x => x.id === m.id), 'Duplicate memory source');
    l.records.push(clone(m));
    updateBeliefs(s, m);
    const limit = m.kind === 'SUMMARY' ? s.memory.config.summaryLimit : s.memory.config.episodeLimit;
    const version = s.memory.config.ruleVersion;
    const relevant = l.records.filter(r => (r.kind === 'SUMMARY') === (m.kind === 'SUMMARY'))
        .sort((a, b) => (version >= 2 ? evictionPriority(a) - evictionPriority(b) : 0) || a.at - b.at || seq(s, a.memoryEventId) - seq(s, b.memoryEventId));
    const evicted = new Set(relevant.slice(0, Math.max(0, relevant.length - limit)).map(r => r.id));
    l.records = l.records.filter(r => !evicted.has(r.id));
}
export function applyMemoryDerived(s, e) {
    const head = s.memory.pending[0];
    if (e.type === 'NpcObservedV2')
        head.perceptionEventId = e.eventId;
    else {
        const m = e.payload.memory;
        addRecord(s, m);
        if (s.memory.config.ruleVersion >= 2 && m.kind === 'EPISODE' && m.knowledgeType === 'EXPERIENCED' && Math.abs(m.valence) >= 15)
            developDomainTraits(s, m);
        s.memory.pending.shift();
    }
}
function memoryCommandDraft(s, ownerId, eventId) {
    const m = baseDraft(s, ownerId, eventId);
    m.confidence = 40;
    m.status = 'UNCONFIRMED';
    m.valence = 0;
    return m;
}
export function prepareMemoryAction(s, a) {
    ledger(s, a.actorId);
    valid(record(a), 'Invalid memory command');
    const sourceEventId = `${s.worldId}:${s.version + 1}`;
    if (a.type === 'CONSOLIDATE_MEMORY') {
        valid(keys(a, ['type', 'actorId']), 'Unexpected consolidation fields');
        const groups = new Map();
        for (const r of ledger(s, a.actorId).records)
            if (r.kind === 'EPISODE' && ['EXPERIENCED', 'OBSERVED'].includes(r.knowledgeType)) {
                const key = `${r.knowledgeType}/${r.topic}`;
                groups.set(key, [...(groups.get(key) ?? []), r]);
            }
        const candidate = [...groups.entries()].filter(([, rs]) => rs.length >= 3).sort(([a], [b]) => cmp(a, b))[0];
        valid(candidate, 'No three matching direct episodes to consolidate', 'NO_MEMORY_PATTERN');
        const episodes = candidate[1].slice(-16), last = episodes.at(-1);
        const summary = { ...memoryCommandDraft(s, a.actorId, sourceEventId), id: `summary:${a.actorId}:${sourceEventId}`,
            memoryEventId: sourceEventId, perceptionEventId: null, kind: 'SUMMARY', knowledgeType: 'INFERRED', originKnowledgeType: 'INFERRED',
            subjectId: last.subjectId, actionId: last.actionId, outcome: last.outcome, entities: refs(episodes.flatMap(r => r.entities), 64), topic: `pattern:${last.topic}`, confidence: 60, importance: 65,
            valence: Math.trunc(episodes.reduce((sum, r) => sum + r.valence, 0) / episodes.length),
            summary: `${episodes.length} eigene Belege: ${last.summary}`, evidenceIds: refs(episodes.map(r => r.sourceEventId)),
            derivedFrom: episodes.map(r => r.id) };
        return { type: 'MemoryConsolidatedV2', actorId: a.actorId, affectedIds: [a.actorId], visibility: 'PRIVATE',
            payload: { contractVersion: 1, removedIds: summary.derivedFrom, memory: summary } };
    }
    valid(typeof a.memoryId === 'string' && a.memoryId.length <= 256, 'Invalid source memory');
    const source = ownRecord(s, a.actorId, a.memoryId);
    if (a.type === 'INTERPRET_MEMORY') {
        valid(keys(a, ['type', 'actorId', 'memoryId', 'propositionIndex', 'value']) && integer(a.propositionIndex, 0, 31) &&
            integer(a.value, -1_000_000_000, 1_000_000_000) && source.propositions[a.propositionIndex], 'Interpretation requires an owned proposition');
        return { type: 'MemoryInterpretedV2', actorId: a.actorId, affectedIds: [a.actorId], visibility: 'PRIVATE',
            payload: { contractVersion: 1, memoryId: a.memoryId, propositionIndex: a.propositionIndex, value: a.value } };
    }
    valid(a.type === 'SHARE_MEMORY' && keys(a, ['type', 'actorId', 'memoryId', 'recipientId']) && Object.hasOwn(s.people, a.recipientId) &&
        s.memory.config.reportGrants.some(g => g.senderId === a.actorId && g.recipientId === a.recipientId) &&
        s.people[a.actorId].contextId === s.people[a.recipientId].contextId && !s.scheduler.agents[a.actorId]?.transit && !s.scheduler.agents[a.recipientId]?.transit, 'Report requires explicit recipient consent and co-presence', 'POLICY_DENIED');
    valid(source.reportChain.length < 8 && !source.reportChain.includes(a.recipientId), 'Circular or overlong report chain', 'INVALID_MEMORY');
    return { type: 'MemoryReportedV2', actorId: a.actorId, affectedIds: [a.actorId, a.recipientId], visibility: 'PRIVATE',
        payload: { contractVersion: 1, memoryId: a.memoryId, recipientId: a.recipientId } };
}
export function applyMemoryAction(s, before, e) {
    const p = e.payload, ownerId = e.actorId;
    if (e.type === 'MemoryConsolidatedV2') {
        const l = ledger(s, ownerId), removed = new Set(p.removedIds);
        l.records = l.records.filter(r => !removed.has(r.id));
        addRecord(s, p.memory);
        return;
    }
    const source = ownRecord(before, ownerId, p.memoryId), recipient = e.type === 'MemoryReportedV2' ? p.recipientId : ownerId;
    const m = memoryCommandDraft(s, recipient, e.eventId);
    m.subjectId = source.subjectId;
    m.actionId = source.actionId;
    m.outcome = source.outcome;
    m.entities = refs([...source.entities, recipient], 64);
    m.derivedFrom = [source.id];
    m.evidenceIds = refs([...source.evidenceIds, source.sourceEventId, source.memoryEventId, e.eventId]);
    if (e.type === 'MemoryInterpretedV2') {
        const prop = clone(source.propositions[p.propositionIndex]);
        prop.value = p.value;
        m.kind = 'INFERENCE';
        m.knowledgeType = 'INFERRED';
        m.originKnowledgeType = 'INFERRED';
        m.propositions = [prop];
        m.reportChain = clone(source.reportChain);
        m.topic = `inference:${source.topic}`;
        m.summary = `Vermutung: ${prop.subjectId} ${prop.attribute} = ${prop.value}.`;
    }
    else {
        m.kind = 'REPORT';
        m.knowledgeType = 'REPORTED';
        m.originKnowledgeType = source.originKnowledgeType;
        m.confidence = Math.min(75, source.confidence);
        m.topic = `report:${source.topic}`;
        // Do not relay an inference's free summary: it can describe private ACTOR/NEED values.
        m.summary = `Bericht von ${ownerId}: ${source.actionId ? `Aktion ${source.actionId}: ${source.outcome}.` : `Kontext ${source.contextId}.`}`;
        m.propositions = source.propositions.filter(prop => prop.scope === 'TARGET').map(prop => clone(prop));
        m.reportChain = source.reportChain.length ? [...source.reportChain, recipient] : [ownerId, recipient];
    }
    s.memory.pending.push({ draft: m, needsPerception: e.type === 'MemoryReportedV2', perceptionEventId: null });
}
export function recallDomainMemory(s, ownerId, options = {}) {
    valid(Object.hasOwn(s.people, ownerId), 'Unknown memory owner', 'MEMORY_DENIED');
    valid(record(options) && keys(options, ['query', 'subjectId', 'actionId', 'knowledgeType', 'includeUnconfirmed', 'limit']) &&
        (options.query === undefined || typeof options.query === 'string' && options.query.length <= 2000) &&
        (options.subjectId === undefined || typeof options.subjectId === 'string' && options.subjectId.length <= 80) &&
        (options.actionId === undefined || typeof options.actionId === 'string' && options.actionId.length <= 80) &&
        (options.knowledgeType === undefined || kinds.includes(options.knowledgeType)) &&
        (options.includeUnconfirmed === undefined || typeof options.includeUnconfirmed === 'boolean') && integer(options.limit ?? 8, 1, 32), 'Invalid owner memory query');
    const words = (v) => new Set(v.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []), tokens = words(options.query ?? '');
    return (s.memory?.byNpc[ownerId].records ?? []).filter(m => (!options.subjectId || m.subjectId === options.subjectId || m.entities.includes(options.subjectId)) &&
        (!options.actionId || m.actionId === options.actionId) && (!options.knowledgeType || m.knowledgeType === options.knowledgeType) &&
        (options.includeUnconfirmed !== false || m.status === 'CONFIRMED') && (m.validUntil === null || m.validUntil >= s.simMinute)).map(m => {
        // Empty queries have zero lexical overlap. Avoid tokenizing every record.
        const text = tokens.size ? words(`${m.summary} ${m.topic} ${m.entities.join(' ')} ${m.actionId ?? ''} ${m.propositions.map(p => p.attribute).join(' ')}`) : null, overlap = text ? [...tokens].filter(w => text.has(w)).length : 0;
        const score = Math.floor(40 * overlap / Math.max(1, tokens.size) + m.importance * .3 + Math.abs(m.valence) * .1 + m.confidence * .1 + 20 / (1 + (s.simMinute - m.at) / 1440));
        return { memory: m, score };
    }).sort((a, b) => b.score - a.score || b.memory.at - a.memory.at || seq(s, b.memory.memoryEventId) - seq(s, a.memory.memoryEventId)).slice(0, options.limit ?? 8)
        .map(({ memory, score }) => ({ memory: clone(memory), score }));
}
export function domainBeliefsFor(s, ownerId) { return clone(Object.values(ledger(s, ownerId).beliefs)); }
/** Opt-in read-only A2 view. Legacy version 1-3 beliefs stay untouched.
 * Proofs must come from canonical private WorldStore events, never a model. */
export function ownDomainClaimsFor(s, ownerId, proofs) {
    const l = ledger(s, ownerId);
    return projectSubjectiveClaims({ ownerId, worldId: s.worldId, simMinute: s.simMinute, records: l.records, proofs, limit: s.memory.config.beliefLimit });
}
export function validateDomainMemoryState(s, configurationAlreadyChecked = false) {
    const m = s.memory;
    if (m === undefined)
        return;
    valid(record(m) && keys(m, m.config?.ruleVersion >= 2 ? ['schemaVersion', 'config', 'byNpc', 'pending', 'development'] :
        ['schemaVersion', 'config', 'byNpc', 'pending']) && m.schemaVersion === 1 &&
        (m.config?.ruleVersion < 2 || Object.hasOwn(m, 'development')) &&
        (m.config?.ruleVersion >= 2 || !Object.hasOwn(m, 'development')), 'Invalid memory state');
    if (!configurationAlreadyChecked)
        validateDomainMemoryConfig(m.config, Object.values(s.people));
    valid(record(m.byNpc) && canonical(Object.keys(m.byNpc).sort()) === canonical(Object.keys(s.people).sort()) && Array.isArray(m.pending) && m.pending.length <= 64, 'Invalid memory population/pending observations');
    const eventId = (id) => typeof id === 'string' && integer(seq(s, id), 1, s.version) && id === `${s.worldId}:${seq(s, id)}`;
    if (m.config.ruleVersion >= 2) {
        const devs = m.development;
        valid(record(devs) && canonical(Object.keys(devs).sort()) === canonical(Object.keys(s.people).sort()), 'Invalid memory development owners');
        for (const [ownerId, d] of Object.entries(devs)) {
            const base = s.personalities.profiles.find(p => p.personId === ownerId);
            valid(!!base && record(d) && keys(d, ['traitDeltas', 'lastDay', 'pendingDays', 'recentChanges']) &&
                record(d.traitDeltas) && canonical(Object.keys(d.traitDeltas).sort()) === canonical([...PORTABLE_TRAITS].sort()) &&
                PORTABLE_TRAITS.every(t => integer(d.traitDeltas[t], -2, 2) && integer(base.traits[t] + d.traitDeltas[t], 0, 10)) &&
                (d.lastDay === null || integer(d.lastDay, 0, Math.floor(s.simMinute / 1440))) &&
                Array.isArray(d.pendingDays) && d.pendingDays.length < 5 && Array.isArray(d.recentChanges) && d.recentChanges.length <= 8, 'Invalid bounded memory development');
            let previousDay = -1;
            for (const sample of d.pendingDays) {
                valid(record(sample) && keys(sample, ['day', 'sourceEventId', 'signals']) && integer(sample.day, 0, d.lastDay) &&
                    sample.day > previousDay && typeof sample.sourceEventId === 'string' && record(sample.signals) &&
                    canonical(Object.keys(sample.signals).sort()) === canonical([...PORTABLE_TRAITS].sort()) &&
                    PORTABLE_TRAITS.every(t => integer(sample.signals[t], -1, 1)), 'Invalid developmental sample');
                previousDay = sample.day;
            }
            for (const change of d.recentChanges) {
                valid(record(change) && keys(change, ['at', 'before', 'after', 'evidenceIds']) && integer(change.at, 0, s.simMinute) &&
                    Array.isArray(change.evidenceIds) && change.evidenceIds.length === 5 &&
                    record(change.before) && record(change.after) &&
                    PORTABLE_TRAITS.every(t => integer(change.before[t], -2, 2) && integer(change.after[t], -2, 2)), 'Invalid developmental history');
            }
            if (d.recentChanges.length)
                valid(canonical(d.recentChanges.at(-1).after) === canonical(d.traitDeltas), 'Development head mismatch');
        }
    }
    const sourceRefs = (xs, max) => Array.isArray(xs) && xs.length <= max && new Set(xs).size === xs.length && xs.every(eventId);
    if (configurationAlreadyChecked)
        return;
    for (const [ownerId, l] of Object.entries(m.byNpc)) {
        valid(record(l) && keys(l, ['records', 'beliefs']) && Array.isArray(l.records) && l.records.filter(r => r.kind === 'SUMMARY').length <= m.config.summaryLimit &&
            l.records.filter(r => r.kind !== 'SUMMARY').length <= m.config.episodeLimit && new Set(l.records.map(r => r.id)).size === l.records.length &&
            record(l.beliefs) && Object.keys(l.beliefs).length <= m.config.beliefLimit, 'Invalid bounded memory ledger');
        for (const r of l.records) {
            valid(record(r) && keys(r, ['id', 'ownerId', 'sourceEventId', 'memoryEventId', 'perceptionEventId', 'at', 'contextId', 'subjectId', 'actionId', 'outcome', 'entities', 'validUntil',
                'kind', 'knowledgeType', 'originKnowledgeType', 'summary', 'topic', 'importance', 'valence', 'confidence', 'status', 'sensitivity', 'propositions', 'evidenceIds', 'derivedFrom',
                'reportChain', 'contradictionIds', 'appraisalBasis']) && r.ownerId === ownerId &&
                r.id === `${r.kind === 'SUMMARY' ? 'summary' : 'memory'}:${ownerId}:${r.sourceEventId}` && eventId(r.sourceEventId) && eventId(r.memoryEventId) &&
                (r.perceptionEventId === null || eventId(r.perceptionEventId)) && integer(r.at, 0, s.simMinute) && Object.hasOwn(s.contexts, r.contextId) &&
                Object.hasOwn(s.people, r.subjectId) && ['EPISODE', 'REPORT', 'INFERENCE', 'SUMMARY'].includes(r.kind) && kinds.includes(r.knowledgeType) && kinds.includes(r.originKnowledgeType) &&
                typeof r.summary === 'string' && r.summary.length <= 600 && typeof r.topic === 'string' && r.topic.length <= 600 && integer(r.importance, 0, 100) && integer(r.valence, -100, 100) &&
                integer(r.confidence, 0, 100) && ['CONFIRMED', 'UNCONFIRMED', 'DISPUTED'].includes(r.status) && r.sensitivity === 'PRIVATE' &&
                (r.outcome === null || ['RUNNING', 'COMPLETED', 'FAILED'].includes(r.outcome)) && Array.isArray(r.entities) && r.entities.length <= 64 && r.entities.every(x => typeof x === 'string' && x.length <= 80) &&
                (r.validUntil === null || integer(r.validUntil, r.at)) &&
                sourceRefs(r.evidenceIds, 16) && Array.isArray(r.derivedFrom) && r.derivedFrom.length <= 16 && Array.isArray(r.contradictionIds) && r.contradictionIds.length <= 8 &&
                Array.isArray(r.reportChain) && r.reportChain.length <= 8 && new Set(r.reportChain).size === r.reportChain.length && r.reportChain.every(id => Object.hasOwn(s.people, id)) &&
                Array.isArray(r.propositions) && r.propositions.length <= 32 && r.propositions.every(p => record(p) && keys(p, ['scope', 'subjectId', 'attribute', 'value', 'asOfEventId']) && ['ACTOR', 'TARGET', 'NEED'].includes(p.scope) &&
                typeof p.subjectId === 'string' && p.subjectId.length <= 80 && typeof p.attribute === 'string' && p.attribute.length <= 80 && integer(p.value, -1_000_000_000, 1_000_000_000) && eventId(p.asOfEventId) &&
                seq(s, p.asOfEventId) <= seq(s, r.sourceEventId)) &&
                (r.appraisalBasis === null || record(r.appraisalBasis) && keys(r.appraisalBasis, ['curiosity', 'persistence', 'stress', 'energy']) &&
                    integer(r.appraisalBasis.curiosity, 0, 10) && integer(r.appraisalBasis.persistence, 0, 10) &&
                    (r.appraisalBasis.stress === null || integer(r.appraisalBasis.stress, 0, 100)) && (r.appraisalBasis.energy === null || integer(r.appraisalBasis.energy, 0, 100))), 'Invalid private memory record');
            valid(['EXPERIENCED', 'OBSERVED'].includes(r.knowledgeType) ? r.status === 'CONFIRMED' && r.confidence === 100 :
                r.status !== 'CONFIRMED' && r.confidence <= 75, 'Claim/summary cannot become a confirmed world fact');
            valid(r.kind === 'EPISODE' ? ['EXPERIENCED', 'OBSERVED'].includes(r.knowledgeType) : r.kind === 'REPORT' ? r.knowledgeType === 'REPORTED' : r.knowledgeType === 'INFERRED', 'Memory kind and provenance disagree');
            valid(r.kind === 'SUMMARY' ? r.memoryEventId === r.sourceEventId && r.perceptionEventId === null :
                seq(s, r.sourceEventId) < seq(s, r.memoryEventId), 'Invalid memory creation chronology');
            if (r.kind === 'EPISODE' || r.kind === 'REPORT')
                valid(r.perceptionEventId !== null && seq(s, r.sourceEventId) < seq(s, r.perceptionEventId) && seq(s, r.perceptionEventId) < seq(s, r.memoryEventId), 'Experience/report requires its actual perception event');
            if (r.knowledgeType === 'OBSERVED')
                valid(r.propositions.length === 0 && r.appraisalBasis === null, 'Observers cannot acquire private effects');
            if (r.knowledgeType === 'REPORTED')
                valid(r.propositions.every(p => p.scope === 'TARGET') && r.reportChain.at(-1) === ownerId, 'Report contains private actor fields or invalid relay chain');
        }
        for (const [key, b] of Object.entries(l.beliefs))
            valid(record(b) && b.key === key && key === beliefKey(b) &&
                ['SUPPORTED', 'UNCONFIRMED', 'DISPUTED'].includes(b.status) && eventId(b.asOfEventId) && integer(b.lastAt, 0, s.simMinute) && eventId(b.lastEventId) &&
                Array.isArray(b.alternatives) && b.alternatives.length >= 1 && b.alternatives.length <= 8 && new Set(b.alternatives.map(a => a.value)).size === b.alternatives.length &&
                (b.status === 'DISPUTED' || b.alternatives.length === 1) && b.alternatives.every(a => record(a) && integer(a.value, -1_000_000_000, 1_000_000_000) && integer(a.confidence, 0, 100) &&
                kinds.includes(a.knowledgeType) && Array.isArray(a.memoryIds) && a.memoryIds.length <= 8 && sourceRefs(a.evidenceIds, 8)), 'Invalid private belief alternatives');
    }
    for (const p of m.pending)
        valid(record(p) && record(p.draft) && Object.hasOwn(m.byNpc, p.draft.ownerId) && eventId(p.draft.sourceEventId) &&
            typeof p.needsPerception === 'boolean' && (p.perceptionEventId === null || eventId(p.perceptionEventId)), 'Invalid pending memory proof');
}
