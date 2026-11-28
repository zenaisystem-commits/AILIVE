import { WorldError } from './types.js';
import { canonical } from './canonical.js';
function deny(message) { throw new WorldError('CLAIM_EVIDENCE_DENIED', message); }
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const eventNumber = (id, worldId) => {
    if (typeof id !== 'string' || !id.startsWith(`${worldId}:`))
        return -1;
    const suffix = id.slice(worldId.length + 1);
    if (!/^[1-9][0-9]*$/.test(suffix))
        return -1;
    const value = Number(suffix);
    return Number.isSafeInteger(value) ? value : -1;
};
const uniqueSorted = (values) => [...new Set(values)].sort(compare);
function proof(proofs, id, worldId) {
    const e = proofs.get(id);
    if (eventNumber(id, worldId) < 1 || !e || e.worldId !== worldId || e.seq !== eventNumber(id, worldId) || e.eventId !== id || typeof e.type !== 'string' || !isRecord(e.payload))
        deny(`Canonical proof missing or invalid: ${id}`);
    return e;
}
function verifyRecord(r, ownerId, worldId, simMinute, proofs) {
    if (r.ownerId !== ownerId || !['EPISODE', 'INFERENCE', 'REPORT'].includes(r.kind) ||
        !['EXPERIENCED', 'OBSERVED', 'REPORTED', 'INFERRED'].includes(r.knowledgeType) ||
        !Number.isSafeInteger(r.at) || r.at < 0 || r.at > simMinute || !Array.isArray(r.propositions) ||
        !Array.isArray(r.evidenceIds) || !r.evidenceIds.includes(r.sourceEventId) ||
        !Array.isArray(r.derivedFrom) || !Array.isArray(r.reportChain) || new Set(r.reportChain).size !== r.reportChain.length ||
        r.reportChain.length > 8 || !Number.isSafeInteger(r.confidence) || r.confidence < 0 || r.confidence > 100)
        deny('Invalid private claim provenance');
    const created = proof(proofs, r.memoryEventId, worldId);
    const source = proof(proofs, r.sourceEventId, worldId);
    if (created.type !== 'PrivateMemoryAddedV2' || !isRecord(created.payload.memory) ||
        created.payload.memory.id !== r.id || created.payload.memory.ownerId !== ownerId ||
        created.payload.memory.sourceEventId !== r.sourceEventId ||
        created.payload.memory.memoryEventId !== r.memoryEventId ||
        created.payload.memory.knowledgeType !== r.knowledgeType ||
        created.payload.memory.contextId !== r.contextId ||
        canonical(created.payload.memory.propositions) !== canonical(r.propositions) ||
        canonical(created.payload.memory.reportChain) !== canonical(r.reportChain) ||
        canonical(created.payload.memory.derivedFrom) !== canonical(r.derivedFrom) ||
        eventNumber(r.sourceEventId, worldId) >= eventNumber(r.memoryEventId, worldId))
        deny('Memory is not backed by its canonical private creation event');
    if (r.kind === 'EPISODE' || r.kind === 'REPORT') {
        if (!r.perceptionEventId)
            deny('Direct perceptions and reports require a canonical perception event');
        const seen = proof(proofs, r.perceptionEventId, worldId);
        if (seen.type !== 'NpcObservedV2' || seen.payload.ownerId !== ownerId ||
            seen.payload.sourceEventId !== r.sourceEventId || seen.payload.contextId !== r.contextId ||
            eventNumber(r.sourceEventId, worldId) >= eventNumber(r.perceptionEventId, worldId) ||
            eventNumber(r.perceptionEventId, worldId) >= eventNumber(r.memoryEventId, worldId))
            deny('Canonical perception belongs to a different owner or world occasion');
    }
    else if (r.perceptionEventId !== null)
        deny('Inference must not invent an observation');
    if (r.kind === 'EPISODE') {
        if (r.knowledgeType !== 'EXPERIENCED' || source.type !== 'ActionCompletedV2' ||
            !isRecord(source.payload.execution) || source.payload.execution.actorId !== ownerId ||
            source.payload.execution.contextId !== r.contextId || !Array.isArray(source.payload.effects))
            deny('A direct proposition requires an owned completed action in its original context');
    }
    else if (r.kind === 'INFERENCE') {
        if (r.knowledgeType !== 'INFERRED' || source.type !== 'MemoryInterpretedV2' || source.actorId !== ownerId ||
            r.derivedFrom.length !== 1 || source.payload.memoryId !== r.derivedFrom[0])
            deny('Inference provenance does not match a canonical interpretation');
    }
    else if (r.kind === 'REPORT') {
        if (r.knowledgeType !== 'REPORTED' || source.type !== 'MemoryReportedV2' ||
            source.payload.recipientId !== ownerId || source.payload.memoryId !== r.derivedFrom[0] ||
            r.reportChain.at(-1) !== ownerId || r.propositions.some(p => p.scope !== 'TARGET'))
            deny('Report provenance, consent recipient or privacy scope mismatch');
    }
    for (const p of r.propositions) {
        if (!['ACTOR', 'TARGET', 'NEED'].includes(p.scope) || typeof p.subjectId !== 'string' || !p.subjectId ||
            typeof p.attribute !== 'string' || !p.attribute || !Number.isSafeInteger(p.value) ||
            eventNumber(p.asOfEventId, worldId) < 1 || eventNumber(p.asOfEventId, worldId) > eventNumber(r.sourceEventId, worldId))
            deny('Invalid claim anchor or field');
        // The anchor is a real canonical event, not an invented or same-looking ID.
        const anchor = proof(proofs, p.asOfEventId, worldId);
        if (r.kind === 'EPISODE') {
            const execution = source.payload.execution;
            const subject = p.scope === 'TARGET' ? execution.targetId : ownerId;
            const effects = source.payload.effects;
            if (p.asOfEventId !== r.sourceEventId || p.subjectId !== subject || !effects.some(effect => isRecord(effect) && effect.scope === p.scope && effect.key === p.attribute && effect.after === p.value))
                deny('Direct claim is not an actual post-action effect');
        }
        else if (anchor.type !== 'ActionCompletedV2') {
            // Inference and reports may disagree about the VALUE but not fabricate a
            // new world occasion. Current V1 supports claims about action effects.
            deny('Indirect claim anchor does not identify a completed action');
        }
    }
}
/** Pure, bounded projection from already journaled private memory records.
 * This is NOT the legacy DomainBelief state and cannot rewrite it.
 * A new claim with the same (scope,subject,attribute,context) has a stable
 * identity independent of its time anchor. Time anchors remain distinct.
 */
export function projectSubjectiveClaims({ ownerId, worldId, simMinute, records, proofs, policyVersion = 1, limit = 128 }) {
    if (policyVersion !== 1 || typeof ownerId !== 'string' || !ownerId || typeof worldId !== 'string' || !worldId ||
        !Number.isSafeInteger(simMinute) || simMinute < 0 || !Array.isArray(records) || records.length > 320 ||
        !proofs || typeof proofs.get !== 'function' || !Number.isSafeInteger(limit) || limit < 1 || limit > 128)
        deny('Unsupported or unbounded subjective claim query');
    const groups = new Map();
    for (const r of records) {
        if (r.propositions.length === 0)
            continue;
        verifyRecord(r, ownerId, worldId, simMinute, proofs);
        for (const p of r.propositions) {
            const key = JSON.stringify([p.scope, p.subjectId, p.attribute, r.contextId]);
            let group = groups.get(key);
            if (!group) {
                group = { scope: p.scope, subjectId: p.subjectId, attribute: p.attribute, contextId: r.contextId, anchors: new Map() };
                groups.set(key, group);
            }
            const rows = group.anchors.get(p.asOfEventId) ?? [];
            rows.push({ r, p });
            group.anchors.set(p.asOfEventId, rows);
        }
    }
    const claims = [];
    for (const [claimKey, group] of groups) {
        const ordered = [...group.anchors.entries()].sort(([a], [b]) => eventNumber(b, worldId) - eventNumber(a, worldId));
        if (!ordered.length)
            continue;
        const [asOfEventId, rows] = ordered[0];
        const values = new Map();
        for (const row of rows)
            values.set(row.p.value, [...(values.get(row.p.value) ?? []), row]);
        const confirmedValues = [...values].filter(([, rs]) => rs.some(({ r }) => r.knowledgeType === 'EXPERIENCED' || r.knowledgeType === 'OBSERVED')).map(([value]) => value);
        const hasDirectWinner = confirmedValues.length === 1;
        const status = confirmedValues.length > 1 || !hasDirectWinner && values.size > 1 ? 'DISPUTED' : hasDirectWinner ? 'SUPPORTED' : 'HYPOTHESIS';
        const alternatives = [...values.entries()].map(([value, rs]) => {
            const direct = rs.some(({ r }) => r.knowledgeType === 'EXPERIENCED' || r.knowledgeType === 'OBSERVED');
            const alternativeStatus = status === 'DISPUTED' ? 'DISPUTED' :
                hasDirectWinner ? (direct ? 'SUPPORTED' : 'REFUTED') : 'HYPOTHESIS';
            return { value, status: alternativeStatus,
                knowledgeTypes: uniqueSorted(rs.map(({ r }) => r.knowledgeType)),
                sourceEventIds: uniqueSorted(rs.map(({ r }) => r.sourceEventId)),
                memoryEventIds: uniqueSorted(rs.map(({ r }) => r.memoryEventId)) };
        }).sort((a, b) => a.value - b.value);
        claims.push({ claimKey, scope: group.scope, subjectId: group.subjectId, attribute: group.attribute, contextId: group.contextId,
            asOfEventId, status, alternatives, previousAnchors: ordered.slice(1).map(([id]) => ({ asOfEventId: id, status: 'STALE' })) });
    }
    claims.sort((a, b) => compare(a.claimKey, b.claimKey));
    return { schemaVersion: 1, policyVersion: 1, ownerId, worldId, at: simMinute, authority: 'READ_ONLY_SUBJECTIVE', claims: claims.slice(0, limit) };
}
