import { canonical } from './canonical.js';
import { hasCalendarConflict, isSocialAction, prepareSocial } from './social.js';
import { timeEffects } from './time-effects.js';
import { WorldError } from './types.js';
function deny(code, message) { throw new WorldError(code, message); }
function validId(state, id) { if (!state.people[id])
    deny('UNKNOWN_PERSON', `Unknown person ${id}`); }
function validLocation(state, id) { if (!state.locations[id])
    deny('UNKNOWN_LOCATION', `Unknown location ${id}`); }
function normalInt(v) { return Number.isSafeInteger(v) && v >= 0; }
function change(type, actorId, affectedIds, payload, visibility, protectedOwner) {
    return { type, actorId, affectedIds, payload, visibility, ...(protectedOwner ? { protectedOwner } : {}) };
}
export function scopeKey(action) { return canonical(action); }
function prepareOne(state, a) {
    const actor = a.actorId;
    if (a.type !== 'ADVANCE_TIME')
        validId(state, actor);
    switch (a.type) {
        case 'SEND_INVITATION': {
            validId(state, a.recipientId);
            validLocation(state, a.locationId);
            if (a.recipientId === actor || !a.invitationId || state.invitations[a.invitationId])
                deny('INVALID_INVITATION', 'Duplicate or invalid invitation');
            if (!normalInt(a.meetingAt) || a.meetingAt === Number.MAX_SAFE_INTEGER || !normalInt(a.expiresAt) || a.expiresAt <= state.simMinute || a.meetingAt < a.expiresAt)
                deny('INVALID_INVITATION', 'Invalid invitation time');
            if (!a.text.trim() || a.text.length > 200)
                deny('INVALID_INVITATION', 'Invalid invitation text');
            return change('InvitationSent', actor, [actor, a.recipientId], {
                id: a.invitationId, senderId: actor, recipientId: a.recipientId, locationId: a.locationId,
                meetingAt: a.meetingAt, expiresAt: a.expiresAt, status: 'PENDING', text: a.text
            }, 'PRIVATE');
        }
        case 'RESPOND_INVITATION': {
            const inv = state.invitations[a.invitationId];
            if (!inv || inv.recipientId !== actor || inv.status !== 'PENDING' || state.simMinute >= inv.expiresAt)
                deny('INVALID_RESPONSE', 'Not a pending invitation of actor');
            if (!['ACCEPTED', 'DECLINED'].includes(a.response))
                deny('INVALID_RESPONSE', 'Invalid response');
            if (a.response === 'ACCEPTED' && [inv.senderId, inv.recipientId].some(id => hasCalendarConflict(state, id, inv.meetingAt, inv.meetingAt + 1, undefined, inv.id)))
                deny('CALENDAR_CONFLICT', 'Invitation overlaps a confirmed calendar entry');
            return change('InvitationResponded', actor, [actor, inv.senderId], { invitationId: inv.id, response: a.response }, 'PRIVATE', actor === state.protagonistId ? actor : undefined);
        }
        case 'COMPLETE_SHIFT': {
            const shift = state.obligations[a.obligationId];
            if (!shift || shift.ownerId !== actor || shift.kind !== 'SHIFT' || shift.status !== 'CONFIRMED' || state.simMinute < shift.endsAt)
                deny('INVALID_SHIFT', 'Invalid shift completion');
            return change('ShiftCompleted', actor, [actor], { obligationId: shift.id }, 'INTERNAL', actor === state.protagonistId ? actor : undefined);
        }
        case 'MAKE_COMMITMENT': {
            validId(state, a.ownerId);
            validLocation(state, a.locationId);
            if (!a.obligationId || state.obligations[a.obligationId] || !normalInt(a.startsAt) || !normalInt(a.endsAt) || a.startsAt < state.simMinute || a.startsAt >= a.endsAt)
                deny('INVALID_COMMITMENT', 'Invalid commitment');
            if (hasCalendarConflict(state, a.ownerId, a.startsAt, a.endsAt))
                deny('CALENDAR_CONFLICT', 'Overlapping commitment');
            return change('CommitmentMade', actor, [a.ownerId], { id: a.obligationId, ownerId: a.ownerId, locationId: a.locationId, startsAt: a.startsAt, endsAt: a.endsAt }, 'PRIVATE', a.ownerId === state.protagonistId ? a.ownerId : undefined);
        }
        case 'DECLARE_RELATIONSHIP': {
            validId(state, a.a);
            validId(state, a.b);
            if (a.a === a.b || !['FRIENDSHIP', 'PARTNERSHIP'].includes(a.relation))
                deny('INVALID_RELATION', 'Invalid relation');
            if (a.relation === 'PARTNERSHIP')
                deny('FEATURE_NOT_ENABLED', 'Mutual partnership consent not implemented in P0.2');
            if (state.socialRelations.some(r => r.kind === a.relation && ((r.a === a.a && r.b === a.b) || (r.a === a.b && r.b === a.a))))
                deny('DUPLICATE_RELATION', 'Relation already exists');
            // P0.2 does not invent mutual social status on another NPC's behalf.
            deny('CONSENT_REQUIRED', 'Shared relationship requires explicit consent of both participants');
        }
        case 'SPEAK_AS': {
            validId(state, a.speakerId);
            if (!a.text.trim() || a.text.length > 200)
                deny('INVALID_STATEMENT', 'Invalid statement');
            return change('StatementMade', actor, [a.speakerId], { speakerId: a.speakerId, text: a.text }, 'PRIVATE', a.speakerId === state.protagonistId ? a.speakerId : undefined);
        }
        case 'ADVANCE_TIME': {
            if (actor !== 'world' || !normalInt(a.toMinute) || a.toMinute <= state.simMinute)
                deny('INVALID_TIME', 'Time cannot go backwards or stay unchanged');
            if (state.scheduler.enabled)
                deny('SCHEDULER_OWNS_TIME', 'Use trusted scheduler while autonomous simulation is enabled');
            return change('WorldTimeAdvanced', null, [], { toMinute: a.toMinute }, 'INTERNAL');
        }
    }
    return deny('INVALID_ACTION', 'Social commands require the social resolver');
}
export function prepare(state, action) {
    const actions = action.type === 'BATCH' ? action.actions : [action];
    if (actions.length === 0 || actions.length > 8)
        deny('BATCH_LIMIT', 'Too many actions');
    let simulated = state;
    const changes = [];
    for (const a of actions) {
        if (action.type === 'BATCH' && a.actorId !== action.actorId)
            deny('BATCH_ACTOR', 'Batch contains different actors');
        const additions = isSocialAction(a) ? prepareSocial(simulated, a) : [prepareOne(simulated, a)];
        for (const c of additions) {
            changes.push(c);
            // All side-effects participate in the same virtual/atomic transaction.
            simulated = virtualApply(simulated, c);
        }
        if (a.type === 'ADVANCE_TIME') {
            for (const effect of timeEffects(simulated, a.toMinute)) {
                changes.push(effect);
                simulated = virtualApply(simulated, effect);
            }
        }
    }
    return { changes, protectedChanges: changes.filter(x => x.protectedOwner !== undefined) };
}
function virtualApply(input, c) {
    const s = structuredCloneFallback(input);
    const p = c.payload;
    switch (c.type) {
        case 'InvitationSent':
            s.invitations[String(p.id)] = p;
            break;
        case 'InvitationResponded':
            s.invitations[String(p.invitationId)].status = p.response;
            break;
        case 'InvitationExpired':
            s.invitations[String(p.invitationId)].status = 'EXPIRED_UNANSWERED';
            break;
        case 'InvitationUnplayed':
            s.invitations[String(p.invitationId)].status = 'UNPLAYED';
            break;
        case 'CommitmentUnplayed':
            s.obligations[String(p.obligationId)].status = 'UNPLAYED';
            break;
        case 'ShiftCompleted':
            s.obligations[String(p.obligationId)].status = 'COMPLETED';
            break;
        case 'CommitmentMade':
            s.obligations[String(p.id)] = { ...p, kind: 'SOCIAL', status: 'CONFIRMED', origin: 'COMMITMENT' };
            break;
        case 'WorldTimeAdvanced':
            s.simMinute = Number(p.toMinute);
            break;
        case 'KnowledgeRecorded': {
            const item = p.entry;
            if (p.claim) {
                const claim = p.claim;
                s.social.claims[claim.id] = claim;
            }
            s.social.knowledge[item.id] = item;
            break;
        }
        case 'HelpRequested': {
            const req = p.request;
            s.social.helpRequests[req.id] = req;
            break;
        }
        case 'HelpResponded':
            s.social.helpRequests[String(p.requestId)].status = p.response;
            break;
        case 'HelpExpired':
            s.social.helpRequests[String(p.requestId)].status = 'EXPIRED_UNANSWERED';
            break;
        case 'RelationshipAdjusted': {
            const r = s.relationships.find(x => x.fromId === p.fromId && x.toId === p.toId);
            if (!r)
                throw new WorldError('INVALID_SOCIAL', 'Unknown relation');
            r.sympathy = Math.max(-100, Math.min(100, r.sympathy + Number(p.sympathyDelta)));
            r.trust = Math.max(-100, Math.min(100, r.trust + Number(p.trustDelta)));
            break;
        }
        case 'StatementMade':
            s.dialogue.push({ speakerId: String(p.speakerId), text: String(p.text) });
            break;
    }
    return s;
}
function structuredCloneFallback(data) { return JSON.parse(JSON.stringify(data)); }
export function authorize(state, action, prepared, origin, mandateId) {
    const actor = action.actorId;
    if (origin === 'system') {
        if (action.type !== 'ADVANCE_TIME')
            deny('POLICY_DENIED', 'System may only advance time');
        return false;
    }
    if (action.type === 'ADVANCE_TIME')
        deny('POLICY_DENIED', 'Time advance requires system port');
    validId(state, actor);
    if (prepared.changes.some(c => c.type === 'StatementMade' && c.payload.speakerId !== actor || c.type === 'CommitmentMade' && c.payload.ownerId !== actor))
        deny('POLICY_DENIED', 'Cannot speak or commit on behalf of another person');
    if (origin === 'npc') {
        if (state.people[actor].kind !== 'NPC')
            deny('POLICY_DENIED', 'NPC port cannot impersonate player');
        if (action.type === 'COMPLETE_SHIFT' || action.type === 'BATCH' && action.actions.some(x => x.type === 'COMPLETE_SHIFT'))
            deny('POLICY_DENIED', 'Scheduler-only shift completion');
        if (prepared.changes.some(c => c.protectedOwner || c.type === 'StatementMade' && c.payload.speakerId !== actor || c.type === 'CommitmentMade' && c.payload.ownerId !== actor))
            deny('POLICY_DENIED', 'NPC attempted an unauthorized personal effect');
    }
    else if (origin === 'routine') {
        if (action.type !== 'COMPLETE_SHIFT')
            deny('POLICY_DENIED', 'Routine port may only complete confirmed shifts');
    }
    else if (origin === 'player' || origin === 'delegated') {
        if (actor !== state.protagonistId)
            deny('POLICY_DENIED', 'Player port only acts for avatar');
        if (origin === 'delegated' && !mandateId)
            deny('MANDATE_REQUIRED', 'Delegated action requires mandate');
    }
    else
        deny('POLICY_DENIED', 'Unknown caller origin');
    if (prepared.protectedChanges.length > 0) {
        if (origin === 'routine' && action.type === 'COMPLETE_SHIFT')
            return false;
        if (origin === 'player')
            return false; // trusted user action; never sourced from LLM data
        if (origin === 'delegated') {
            const m = mandateId && state.mandates[mandateId];
            if (!m || m.revoked || m.used >= m.maxUses || state.simMinute >= m.expiresAt || m.actorId !== actor || m.scopeKey !== scopeKey(action))
                deny('MANDATE_INVALID', 'No valid matching mandate');
            return true;
        }
        deny('POLICY_DENIED', 'Protected avatar effects require player or matching mandate');
    }
    if (origin === 'delegated')
        deny('POLICY_DENIED', 'Delegated execution requires a protected authorized action');
    return false;
}
