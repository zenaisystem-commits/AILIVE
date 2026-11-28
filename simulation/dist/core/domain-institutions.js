import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { FOUNDER_SCOPES, founderHasMandate } from './domain-founder-authority.js';
const MAX_INSTITUTIONS = 64;
const MAX_TERM_MINUTES = 14 * 1440;
const fail = (code)=>{
    throw new WorldError(code, code);
};
const valid = (ok, code)=>{
    if (!ok) fail(code);
};
const own = (obj, k)=>Object.prototype.hasOwnProperty.call(obj, k);
const safeId = (x)=>typeof x === 'string' && /^[a-z][a-z0-9_-]{3,63}$/.test(x) && ![
        '__proto__',
        'constructor',
        'prototype'
    ].includes(x);
const safeTitle = (x)=>typeof x === 'string' && x.length >= 4 && x.length <= 120 && x.trim() === x && !/[\x00-\x1f\x7f<>]/.test(x);
const safeResId = (x)=>typeof x === 'string' && /^[A-Za-z0-9:_-]{2,80}$/.test(x);
const uniqSorted = (ids)=>[
        ...new Set(ids)
    ].sort();
const hasAnyActiveFounderMandate = (s, actorId)=>!!s.founderAuthority && s.founderAuthority.founderIds.includes(actorId) && FOUNDER_SCOPES.some((scope)=>founderHasMandate(s, actorId, scope));
function validateSlots(s, slots, allowedHolders) {
    if (slots === undefined) return [];
    valid(Array.isArray(slots) && slots.length <= 16, 'INSTITUTION_SLOTS_INVALID');
    const out = [];
    for (const sl of slots){
        valid(!!sl && typeof sl === 'object' && !Array.isArray(sl) && Number.isSafeInteger(sl.startMinute) && sl.startMinute >= 0 && sl.startMinute < 1440 && Number.isSafeInteger(sl.endMinute) && sl.endMinute > sl.startMinute && sl.endMinute <= 1440 && typeof sl.holderId === 'string' && s.people[sl.holderId]?.kind === 'NPC' && (!allowedHolders.length || allowedHolders.includes(sl.holderId)), 'INSTITUTION_SLOTS_INVALID');
        out.push({
            startMinute: sl.startMinute,
            endMinute: sl.endMinute,
            holderId: sl.holderId
        });
    }
    return out;
}
export function prepareInstitutionAction(s, a) {
    valid(typeof a.actorId === 'string' && s.people[a.actorId]?.kind === 'NPC', 'INSTITUTION_ACTOR_UNKNOWN');
    valid(safeId(a.institutionId), 'INSTITUTION_ID_INVALID');
    const items = s.institutions?.items ?? {};
    if (a.type === 'INSTITUTION_PROPOSE') {
        valid(!own(items, a.institutionId) && Object.keys(items).length < MAX_INSTITUTIONS, 'INSTITUTION_EXISTS_OR_LIMIT');
        valid([
            'HABIT',
            'LOCAL_AGREEMENT',
            'PUBLIC_RULE'
        ].includes(a.tier) && safeTitle(a.title), 'INSTITUTION_PROPOSAL_INVALID');
        const expiresAt = a.expiresAt === undefined ? null : a.expiresAt;
        valid(expiresAt === null || Number.isSafeInteger(expiresAt) && expiresAt > s.simMinute && expiresAt <= s.simMinute + MAX_TERM_MINUTES, 'INSTITUTION_EXPIRY_INVALID');
        const resourceId = a.resourceId === undefined ? null : a.resourceId;
        valid(resourceId === null || safeResId(resourceId), 'INSTITUTION_RESOURCE_INVALID');
        if (a.tier === 'HABIT') {
            const slots = validateSlots(s, a.slots, [
                a.actorId
            ]);
            const item = {
                id: a.institutionId,
                tier: 'HABIT',
                title: a.title,
                proposerId: a.actorId,
                actorId: a.actorId,
                participantIds: [
                    a.actorId
                ],
                affectedOwnerIds: [],
                consentedIds: [
                    a.actorId
                ],
                authorizedById: null,
                resourceId,
                slots,
                createdAt: s.simMinute,
                expiresAt,
                withdrawnAt: null,
                status: 'ACTIVE'
            };
            return {
                type: 'InstitutionProposedV1',
                actorId: a.actorId,
                affectedIds: [
                    a.actorId
                ],
                visibility: 'PUBLIC',
                payload: {
                    item
                }
            };
        }
        const rawParticipants = Array.isArray(a.participantIds) ? a.participantIds : [
            a.actorId
        ];
        valid(rawParticipants.every((id)=>typeof id === 'string' && s.people[id]?.kind === 'NPC'), 'INSTITUTION_PARTICIPANTS_INVALID');
        const participantIds = uniqSorted(rawParticipants);
        const rawOwners = Array.isArray(a.affectedOwnerIds) ? a.affectedOwnerIds : [];
        valid(rawOwners.every((id)=>typeof id === 'string' && s.people[id]?.kind === 'NPC'), 'INSTITUTION_OWNERS_INVALID');
        const affectedOwnerIds = uniqSorted(rawOwners);
        if (a.tier === 'LOCAL_AGREEMENT') {
            valid(participantIds.length >= 2 && participantIds.includes(a.actorId), 'INSTITUTION_PARTICIPANTS_INVALID');
            const slots = validateSlots(s, a.slots, participantIds);
            const item = {
                id: a.institutionId,
                tier: 'LOCAL_AGREEMENT',
                title: a.title,
                proposerId: a.actorId,
                participantIds,
                affectedOwnerIds,
                consentedIds: [
                    a.actorId
                ],
                authorizedById: null,
                resourceId,
                slots,
                createdAt: s.simMinute,
                expiresAt,
                withdrawnAt: null,
                status: 'PROPOSED'
            };
            return {
                type: 'InstitutionProposedV1',
                actorId: a.actorId,
                affectedIds: uniqSorted([
                    ...participantIds,
                    ...affectedOwnerIds
                ]),
                visibility: 'PUBLIC',
                payload: {
                    item
                }
            };
        }
        const slots = validateSlots(s, a.slots, []);
        const consentedIds = affectedOwnerIds.includes(a.actorId) ? [
            a.actorId
        ] : [];
        const item = {
            id: a.institutionId,
            tier: 'PUBLIC_RULE',
            title: a.title,
            proposerId: a.actorId,
            participantIds,
            affectedOwnerIds,
            consentedIds,
            authorizedById: null,
            resourceId,
            slots,
            createdAt: s.simMinute,
            expiresAt,
            withdrawnAt: null,
            status: 'PROPOSED'
        };
        return {
            type: 'InstitutionProposedV1',
            actorId: a.actorId,
            affectedIds: uniqSorted([
                a.actorId,
                ...affectedOwnerIds
            ]),
            visibility: 'PUBLIC',
            payload: {
                item
            }
        };
    }
    const item = items[a.institutionId];
    valid(!!item, 'INSTITUTION_NOT_FOUND');
    valid(item.status !== 'WITHDRAWN', 'INSTITUTION_ALREADY_WITHDRAWN');
    valid(item.expiresAt === null || s.simMinute < item.expiresAt, 'INSTITUTION_EXPIRED');
    if (a.type === 'INSTITUTION_CONSENT') {
        valid(item.tier !== 'HABIT' && item.status === 'PROPOSED', 'INSTITUTION_CONSENT_CLOSED');
        const eligible = uniqSorted([
            ...item.participantIds,
            ...item.affectedOwnerIds
        ]);
        valid(eligible.includes(a.actorId), 'INSTITUTION_NOT_ELIGIBLE');
        valid(!item.consentedIds.includes(a.actorId), 'INSTITUTION_ALREADY_CONSENTED');
        const nextConsented = uniqSorted([
            ...item.consentedIds,
            a.actorId
        ]);
        const activates = item.tier === 'LOCAL_AGREEMENT' && eligible.every((id)=>nextConsented.includes(id));
        return {
            type: 'InstitutionConsentedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                institutionId: item.id,
                actorId: a.actorId,
                status: activates ? 'ACTIVE' : item.status,
                minute: s.simMinute
            }
        };
    }
    if (a.type === 'INSTITUTION_ENACT_PUBLIC') {
        valid(item.tier === 'PUBLIC_RULE' && item.status === 'PROPOSED', 'INSTITUTION_ENACT_INVALID');
        valid(!!s.founderAuthority && s.founderAuthority.founderIds.includes(a.actorId), 'FOUNDER_REQUIRED');
        valid(hasAnyActiveFounderMandate(s, a.actorId), 'FOUNDER_MANDATE_REQUIRED');
        valid(item.affectedOwnerIds.every((id)=>item.consentedIds.includes(id)), 'INSTITUTION_OWNER_CONSENT_REQUIRED');
        return {
            type: 'InstitutionPublicEnactedV1',
            actorId: a.actorId,
            affectedIds: uniqSorted([
                a.actorId,
                ...item.affectedOwnerIds
            ]),
            visibility: 'PUBLIC',
            payload: {
                institutionId: item.id,
                authorizedById: a.actorId,
                minute: s.simMinute
            }
        };
    }
    if (item.tier === 'HABIT') {
        valid(item.actorId === a.actorId, 'INSTITUTION_WITHDRAW_DENIED');
    } else if (item.tier === 'LOCAL_AGREEMENT') {
        valid(item.participantIds.includes(a.actorId) || item.affectedOwnerIds.includes(a.actorId), 'INSTITUTION_WITHDRAW_DENIED');
    } else {
        const allowed = item.status === 'PROPOSED' && item.proposerId === a.actorId || hasAnyActiveFounderMandate(s, a.actorId);
        valid(allowed, 'INSTITUTION_WITHDRAW_DENIED');
    }
    return {
        type: 'InstitutionWithdrawnV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            institutionId: item.id,
            actorId: a.actorId,
            minute: s.simMinute
        }
    };
}
export function applyInstitutionEvent(s, type, p) {
    if (!s.institutions) s.institutions = {
        schemaVersion: 1,
        items: {}
    };
    if (type === 'InstitutionProposedV1') {
        s.institutions.items[p.item.id] = clone(p.item);
    } else if (type === 'InstitutionConsentedV1') {
        const item = s.institutions.items[p.institutionId];
        item.consentedIds = uniqSorted([
            ...item.consentedIds,
            p.actorId
        ]);
        item.status = p.status;
    } else if (type === 'InstitutionPublicEnactedV1') {
        const item = s.institutions.items[p.institutionId];
        item.authorizedById = p.authorizedById;
        item.status = 'ACTIVE';
    } else if (type === 'InstitutionWithdrawnV1') {
        const item = s.institutions.items[p.institutionId];
        item.withdrawnAt = p.minute;
        item.status = 'WITHDRAWN';
    }
}
export function validateInstitutions(s) {
    const st = s.institutions;
    if (st === undefined) return;
    valid(!!st && typeof st === 'object' && !Array.isArray(st) && st.schemaVersion === 1 && !!st.items && typeof st.items === 'object' && !Array.isArray(st.items) && Object.keys(st.items).length <= MAX_INSTITUTIONS, 'INSTITUTION_STATE_INVALID');
    for (const [key, item] of Object.entries(st.items)){
        valid(!!item && typeof item === 'object' && key === item.id && safeId(key) && [
            'HABIT',
            'LOCAL_AGREEMENT',
            'PUBLIC_RULE'
        ].includes(item.tier) && [
            'PROPOSED',
            'ACTIVE',
            'WITHDRAWN'
        ].includes(item.status) && safeTitle(item.title) && Number.isSafeInteger(item.createdAt) && item.createdAt >= 0 && item.createdAt <= s.simMinute && (item.expiresAt === null || Number.isSafeInteger(item.expiresAt) && item.expiresAt > item.createdAt) && (item.withdrawnAt === null || Number.isSafeInteger(item.withdrawnAt) && item.withdrawnAt >= item.createdAt && item.withdrawnAt <= s.simMinute) && Array.isArray(item.participantIds) && Array.isArray(item.affectedOwnerIds) && Array.isArray(item.consentedIds) && Array.isArray(item.slots), 'INSTITUTION_STATE_INVALID');
        if (item.tier === 'LOCAL_AGREEMENT' && item.status === 'ACTIVE') {
            const req = uniqSorted([
                ...item.participantIds,
                ...item.affectedOwnerIds
            ]);
            valid(req.every((id)=>item.consentedIds.includes(id)), 'INSTITUTION_CONSENT_INVARIANT');
        }
        if (item.tier === 'PUBLIC_RULE' && item.status === 'ACTIVE') {
            valid(!!s.founderAuthority && typeof item.authorizedById === 'string' && s.founderAuthority.founderIds.includes(item.authorizedById) && item.affectedOwnerIds.every((id)=>item.consentedIds.includes(id)), 'INSTITUTION_AUTHORITY_INVARIANT');
        }
    }
}
