import { canonical, clone } from './canonical.js';
import { prepareConstructionAction } from './domain-construction.js';
import { WorldError } from './types.js';
export const FOUNDER_SCOPES = [
    'PROCUREMENT',
    'EXTERNAL_WORK',
    'ADMISSION',
    'FINANCE',
    'URBAN_PLANNING'
];
const deny = (code)=>{
    throw new WorldError(code, code);
};
const scopeValid = (scope)=>FOUNDER_SCOPES.includes(scope);
const MAX_TERM = 3 * 1440;
export const LARGE_CONSTRUCTION_COST_CENTS = 10000;
const directScopes = Object.freeze({
    HOUSEHOLD_ORDER: 'PROCUREMENT',
    COTTAGE_ORDER: 'PROCUREMENT',
    COTTAGE_REQUEST_APPROVE: 'PROCUREMENT',
    TOOL_ORDER: 'PROCUREMENT',
    TOOL_COMMUNITY_ORDER: 'PROCUREMENT',
    FURNISH_ORDER: 'PROCUREMENT',
    WATER_CATCHMENT_ORDER: 'PROCUREMENT',
    LIVELIHOOD_ACCEPT: 'EXTERNAL_WORK',
    LIVELIHOOD_AUTHORIZE: 'EXTERNAL_WORK',
    GARDEN_EXPORT: 'EXTERNAL_WORK',
    EXTERNAL_VISIT_INVITE: 'ADMISSION',
    RESIDENCE_ROOM_OFFER: 'ADMISSION'
});
const worldCommitments = new Set([
    'CONSTRUCTION_REGISTER',
    'CONSTRUCTION_ORDER',
    'MAP_EXPAND',
    'HIRE_OFFICE_NPC',
    'ECONOMY_INVEST_CAPITAL'
]);
export function initialFounderAuthority(ids, ruleVersion = 1) {
    return {
        ruleVersion,
        founderIds: [
            ...ids
        ].sort(),
        mandates: {}
    };
}
export function prepareFounderAuthorityMigration(s, genesis) {
    if (s.founderAuthority) deny('FOUNDER_ALREADY_ENABLED');
    if (!genesis || genesis.schemaVersion !== 3 || genesis.worldId !== s.worldId || genesis.simMinute > s.simMinute || genesis.founderAuthorityVersion !== undefined || !Array.isArray(genesis.people) || genesis.people.length !== 6) deny('FOUNDER_GENESIS_REQUIRED');
    const ids = genesis.people.map((p)=>p.id).sort();
    if (new Set(ids).size !== 6 || genesis.people.some((p)=>p.kind !== 'NPC' || s.people[p.id]?.kind !== 'NPC')) deny('FOUNDER_GENESIS_REQUIRED');
    return {
        type: 'FounderAuthorityEnabledV1',
        actorId: null,
        affectedIds: ids,
        visibility: 'INTERNAL',
        payload: {
            ruleVersion: 1,
            founderIds: ids
        }
    };
}
export function prepareFounderApprovalUpgrade(s) {
    const f = s.founderAuthority;
    if (!f || f.ruleVersion !== 1) deny('FOUNDER_APPROVAL_UPGRADE_REQUIRES_V1');
    if (f.approvals?.some((a)=>a.expiresAt > s.simMinute)) deny('FOUNDER_APPROVAL_UPGRADE_PENDING');
    return {
        type: 'FounderApprovalPolicyUpgradedV2',
        actorId: null,
        affectedIds: [
            ...f.founderIds
        ],
        visibility: 'INTERNAL',
        payload: {
            ruleVersion: 2
        }
    };
}
export function founderHasMandate(s, id, scope) {
    const f = s.founderAuthority;
    return !!f && id !== 'world' && f.founderIds.includes(id) && s.people[id]?.kind === 'NPC' && (f.mandates[id]?.[scope] ?? -1) > s.simMinute;
}
export function assertFounderAction(s, type, actorId, action) {
    if (!s.founderAuthority) return;
    if (worldCommitments.has(type)) {
        if (actorId === 'world' && action && isConstructionCommitment(action) && action.type === type) {
            requireConstructionApproval(s, action);
            return;
        }
        if (type === 'MAP_EXPAND' && actorId === 'world' && action && typeof action === 'object') {
            const a = action;
            const match = (s.founderAuthority.mapApprovals ?? []).find((x)=>x.width === a.width && x.height === a.height && x.contextId === a.contextId && x.expiresAt > s.simMinute);
            if (match) return;
        }
        deny('FOUNDER_APPROVAL_REQUIRED');
    }
    if (Object.hasOwn(directScopes, type)) {
        if (!s.founderAuthority.founderIds.includes(actorId) || actorId === 'world') deny('FOUNDER_REQUIRED');
        if (!founderHasMandate(s, actorId, directScopes[type])) deny('FOUNDER_MANDATE_REQUIRED');
    }
}
export function prepareFounderMandate(s, a) {
    const f = s.founderAuthority;
    if (!f || a.actorId === 'world' || !f.founderIds.includes(a.actorId) || s.people[a.actorId]?.kind !== 'NPC') deny('FOUNDER_REQUIRED');
    if (Object.keys(a).length !== 4 || !scopeValid(a.scope) || !(a.expiresAt === null || Number.isSafeInteger(a.expiresAt) && a.expiresAt > s.simMinute && a.expiresAt <= s.simMinute + MAX_TERM)) deny('FOUNDER_MANDATE_INVALID');
    return {
        type: 'FounderMandateChangedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            scope: a.scope,
            expiresAt: a.expiresAt
        }
    };
}
export function applyFounderMandate(s, actorId, p) {
    const f = s.founderAuthority;
    const current = f.mandates[actorId] ?? {};
    if (p.expiresAt === null) delete current[p.scope];
    else current[p.scope] = p.expiresAt;
    if (Object.keys(current).length) f.mandates[actorId] = current;
    else delete f.mandates[actorId];
}
export function validateFounderAuthority(s) {
    const f = s.founderAuthority;
    if (f === undefined) return;
    if (f.ruleVersion !== 1 && f.ruleVersion !== 2 || Object.keys(f).some((k)=>![
            'ruleVersion',
            'founderIds',
            'mandates',
            'approvals',
            'mapApprovals'
        ].includes(k)) || !Array.isArray(f.founderIds) || f.founderIds.length !== 6 || JSON.stringify(f.founderIds) !== JSON.stringify([
        ...new Set(f.founderIds)
    ].sort()) || f.founderIds.some((id)=>s.people[id]?.kind !== 'NPC') || !f.mandates || typeof f.mandates !== 'object' || Array.isArray(f.mandates)) deny('FOUNDER_STATE_INVALID');
    if (f.approvals !== undefined) {
        if (!Array.isArray(f.approvals) || !f.approvals.length || f.approvals.length > 32) deny('FOUNDER_STATE_INVALID');
        const keys = new Set();
        for (const a of f.approvals){
            if (!a || Object.keys(a).length !== 5 || !f.founderIds.includes(a.actorId) || !isConstructionCommitment(a.commitment) || typeof a.terms !== 'string' || a.terms.length > 32768 || !Number.isSafeInteger(a.maxCostCents) || a.maxCostCents < 0 || !Number.isSafeInteger(a.expiresAt) || a.expiresAt < 0 || a.expiresAt > s.simMinute + MAX_TERM) deny('FOUNDER_STATE_INVALID');
            const k = canonical(f.ruleVersion === 2 ? [
                a.commitment,
                a.actorId
            ] : a.commitment);
            if (keys.has(k)) deny('FOUNDER_STATE_INVALID');
            keys.add(k);
        }
    }
    if (f.mapApprovals !== undefined) {
        if (!Array.isArray(f.mapApprovals) || !f.mapApprovals.length || f.mapApprovals.length > 16) deny('FOUNDER_STATE_INVALID');
        for (const m of f.mapApprovals){
            if (!m || Object.keys(m).length !== 5 || !f.founderIds.includes(m.actorId) || !Number.isSafeInteger(m.width) || m.width < 1 || !Number.isSafeInteger(m.height) || m.height < 1 || typeof m.contextId !== 'string' || !Object.hasOwn(s.contexts, m.contextId) || !Number.isSafeInteger(m.expiresAt) || m.expiresAt < 0 || m.expiresAt > s.simMinute + MAX_TERM) deny('FOUNDER_STATE_INVALID');
        }
    }
    for (const [id, m] of Object.entries(f.mandates)){
        if (!f.founderIds.includes(id) || !m || typeof m !== 'object' || Array.isArray(m) || !Object.keys(m).length || Object.entries(m).some(([k, v])=>!scopeValid(k) || !Number.isSafeInteger(v) || v < 0 || v > s.simMinute + MAX_TERM)) deny('FOUNDER_STATE_INVALID');
    }
}
export function assertFounderEvent(s, type, actorId, p) {
    if (!s.founderAuthority) return;
    const mapping = {
        HouseholdOrderedV1: 'HOUSEHOLD_ORDER',
        HouseholdOrderedV2: 'HOUSEHOLD_ORDER',
        CottageFoodOrderedV1: 'COTTAGE_ORDER',
        CottageProcurementApprovedV1: 'COTTAGE_REQUEST_APPROVE',
        LivelihoodAcceptedV1: 'LIVELIHOOD_ACCEPT',
        LivelihoodAuthorizedV1: 'LIVELIHOOD_AUTHORIZE',
        GardenExportedV1: 'GARDEN_EXPORT',
        ExternalVisitorInvitedV1: 'EXTERNAL_VISIT_INVITE',
        ExternalVisitorInvitedV2: 'EXTERNAL_VISIT_INVITE',
        ResidentialRoomOfferedV1: 'RESIDENCE_ROOM_OFFER',
        ConstructionProjectRegisteredV1: 'CONSTRUCTION_REGISTER',
        ConstructionProjectRegisteredV2: 'CONSTRUCTION_REGISTER',
        ConstructionMaterialsOrderedV1: 'CONSTRUCTION_ORDER',
        MapBoundsExpandedV1: 'MAP_EXPAND',
        MapBoundsExpandedV2: 'MAP_EXPAND',
        OfficeNpcHiredV1: 'HIRE_OFFICE_NPC',
        EconomyCapitalInvestedV1: 'ECONOMY_INVEST_CAPITAL'
    };
    const commitment = constructionCommitmentFromEvent(type, p) ?? (type === 'MapBoundsExpandedV1' || type === 'MapBoundsExpandedV2' ? {
        width: p.width,
        height: p.height,
        contextId: p.contextId
    } : undefined);
    if (Object.hasOwn(mapping, type)) assertFounderAction(s, mapping[type], actorId ?? 'world', commitment);
    if ([
        'ToolMaintenanceV1',
        'WaterCatchmentChangedV1',
        'WaterChangedV1',
        'FurnishingOrderedV1'
    ].includes(type)) assertFounderAction(s, p.action?.type, p.action?.actorId);
}
function isConstructionCommitment(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const a = value;
    return Object.keys(a).length === 3 && a.actorId === 'world' && (a.type === 'CONSTRUCTION_REGISTER' && typeof a.proposalId === 'string' && a.proposalId.length <= 128 || a.type === 'CONSTRUCTION_ORDER' && typeof a.projectId === 'string' && a.projectId.length <= 128);
}
export function constructionCommitmentFromEvent(type, p) {
    if (type === 'ConstructionProjectRegisteredV1' || type === 'ConstructionProjectRegisteredV2') return {
        type: 'CONSTRUCTION_REGISTER',
        actorId: 'world',
        proposalId: p.project?.proposalId
    };
    if (type === 'ConstructionMaterialsOrderedV1') return {
        type: 'CONSTRUCTION_ORDER',
        actorId: 'world',
        projectId: p.projectId
    };
}
function constructionTerms(s, a) {
    const change = prepareConstructionAction(s, a), p = change.payload;
    const project = a.type === 'CONSTRUCTION_REGISTER' ? p.project : s.construction?.project;
    const consent = s.communityConsent?.proposals[project.proposalId];
    return {
        terms: canonical({
            project,
            consent,
            payer: 'HOUSEHOLD',
            costCents: project.costCents
        }),
        cost: project.costCents
    };
}
export function prepareFounderApproval(s, a) {
    const f = s.founderAuthority;
    if (!f || !f.founderIds.includes(a.actorId) || s.people[a.actorId]?.kind !== 'NPC') deny('FOUNDER_REQUIRED');
    if (a.type === 'FOUNDER_MAP_APPROVE') {
        if (!founderHasMandate(s, a.actorId, 'URBAN_PLANNING')) deny('FOUNDER_MANDATE_REQUIRED');
        if (Object.keys(a).length !== 6 || !Number.isSafeInteger(a.width) || a.width < 1 || !Number.isSafeInteger(a.height) || a.height < 1 || typeof a.contextId !== 'string' || !Object.hasOwn(s.contexts, a.contextId) || !Number.isSafeInteger(a.expiresAt) || a.expiresAt <= s.simMinute || a.expiresAt > s.simMinute + MAX_TERM) deny('FOUNDER_APPROVAL_INVALID');
        return {
            type: 'FounderMapApprovedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                approval: {
                    actorId: a.actorId,
                    width: a.width,
                    height: a.height,
                    contextId: a.contextId,
                    expiresAt: a.expiresAt
                }
            }
        };
    }
    if (!isConstructionCommitment(a.commitment)) deny('FOUNDER_APPROVAL_INVALID');
    const existing = f.approvals?.find((x)=>canonical(x.commitment) === canonical(a.commitment) && (f.ruleVersion === 1 || x.actorId === a.actorId));
    if (a.type === 'FOUNDER_CONSTRUCTION_REVOKE') {
        if (Object.keys(a).length !== 3 || existing?.actorId !== a.actorId) deny('FOUNDER_APPROVAL_INVALID');
        return {
            type: 'FounderConstructionApprovalRevokedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                commitment: clone(a.commitment)
            }
        };
    }
    if (!founderHasMandate(s, a.actorId, 'PROCUREMENT')) deny('FOUNDER_MANDATE_REQUIRED');
    if (Object.keys(a).length !== 5 || !Number.isSafeInteger(a.maxCostCents) || a.maxCostCents < 0 || !Number.isSafeInteger(a.expiresAt) || a.expiresAt <= s.simMinute || a.expiresAt > s.simMinute + MAX_TERM) deny('FOUNDER_APPROVAL_INVALID');
    if (existing && existing.expiresAt > s.simMinute) deny('FOUNDER_APPROVAL_EXISTS');
    if ((f.approvals ?? []).filter((x)=>x.expiresAt > s.simMinute).length >= 32) deny('FOUNDER_APPROVAL_LIMIT');
    const { terms, cost } = constructionTerms(s, a.commitment);
    if (cost > a.maxCostCents) deny('FOUNDER_APPROVAL_COST_LIMIT');
    return {
        type: 'FounderConstructionApprovedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            approval: {
                actorId: a.actorId,
                commitment: clone(a.commitment),
                terms,
                maxCostCents: a.maxCostCents,
                expiresAt: a.expiresAt
            }
        }
    };
}
export function applyFounderApproval(s, type, p, actorId) {
    const f = s.founderAuthority;
    if (type === 'FounderMapApprovedV1') {
        f.mapApprovals = [
            ...(f.mapApprovals ?? []).filter((x)=>x.expiresAt > s.simMinute),
            clone(p.approval)
        ];
        return;
    }
    if (type === 'FounderConstructionApprovedV1') f.approvals = [
        ...(f.approvals ?? []).filter((x)=>x.expiresAt > s.simMinute),
        clone(p.approval)
    ];
    else consumeConstructionApproval(s, p.commitment, f.ruleVersion === 2 ? actorId : undefined);
}
export function consumeMapApproval(s, width, height, contextId) {
    const f = s.founderAuthority;
    if (!f?.mapApprovals) return;
    const remaining = f.mapApprovals.filter((x)=>!(x.width === width && x.height === height && x.contextId === contextId));
    if (remaining.length) f.mapApprovals = remaining;
    else delete f.mapApprovals;
}
function requireConstructionApproval(s, a) {
    const f = s.founderAuthority;
    const receipts = (f.approvals ?? []).filter((x)=>canonical(x.commitment) === canonical(a) && x.expiresAt > s.simMinute);
    if (!receipts.length) deny('FOUNDER_APPROVAL_REQUIRED');
    const { terms, cost } = constructionTerms(s, a);
    const current = receipts.filter((x)=>x.terms === terms && cost <= x.maxCostCents);
    if (!current.length) deny('FOUNDER_APPROVAL_STALE');
    const required = f.ruleVersion === 2 && a.type === 'CONSTRUCTION_ORDER' && cost >= LARGE_CONSTRUCTION_COST_CENTS ? 2 : 1;
    if (new Set(current.map((x)=>x.actorId)).size < required) deny('FOUNDER_APPROVAL_REQUIRED');
}
export function consumeConstructionApproval(s, a, actorId) {
    const f = s.founderAuthority;
    if (!f?.approvals) return;
    const remaining = f.approvals.filter((x)=>canonical(x.commitment) !== canonical(a) || actorId !== undefined && x.actorId !== actorId);
    if (remaining.length) f.approvals = remaining;
    else delete f.approvals;
}
