import { WorldError } from './types.js';
import { clone, canonical } from './canonical.js';
import { supplierResponseFor, SUPPLIER_RESPONSE_DELAY_MINUTES, SUPPLIER_DIRECTORY_V1 } from './domain-supplier-directory.js';
import { WATER_CATCHMENT_SUMMARY } from './domain-water-rules.js';
import { COTTAGE_BLUEPRINT_ID, parseConstructionProposal } from './construction-catalog.js';
import { eligibleHousingUnits, housingBuildFinance, needsCottage, occupiedHousing, supportedHousingProspects } from './domain-residential-housing.js';
import { UNIT_PRICES_CENTS } from './domain-household-rules.js';
const POSITION_PREFERENCES = {
    FREE_ROOM: 'OFFER_ROOM',
    NEED_LAPSED: 'WAIT',
    HOUSING_UNAVAILABLE: 'WAIT',
    OFFER_EXPIRED: 'WAIT',
    RESERVE_TOO_LOW: 'WAIT',
    CAPACITY_FULL: 'BUILD'
};
const fail = (code)=>{
    throw new WorldError(code, code);
};
const valid = (condition, code)=>{
    if (!condition) fail(code);
};
const isId = (x)=>typeof x === 'string' && /^[a-z][a-z0-9_-]{3,63}$/.test(x) && ![
        '__proto__',
        'constructor',
        'prototype'
    ].includes(x);
const isPersonId = (x)=>typeof x === 'string' && /^[a-z][a-z0-9_-]{1,63}$/.test(x) && ![
        '__proto__',
        'constructor',
        'prototype'
    ].includes(x);
const safeSummary = (x)=>typeof x === 'string' && x.length >= 8 && x.length <= 160 && x.trim() === x && !/[\x00-\x1f\x7f<>]/.test(x);
const own = (x, k)=>Object.prototype.hasOwnProperty.call(x, k);
const integerMinute = (x)=>Number.isSafeInteger(x) && Number(x) >= 0;
const exact = (x, keys)=>Object.keys(x).sort().join('|') === keys.slice().sort().join('|');
const canonicalElectorate = (s)=>Object.keys(s.people).sort();
const status = (p)=>Object.values(p.votes).includes('NO') ? 'REJECTED' : p.electorate.every((id)=>p.votes[id] === 'YES') ? 'APPROVED' : 'PENDING';
const leaderProject = (summary)=>summary === WATER_CATCHMENT_SUMMARY || /^(?:Bauvorhaben\|v2\||Hoflager\|v1\||Haendlerkontakt\|v1\|building\||Marktplatz\|v1\|)/.test(summary);
export const delegatedApproval = (p)=>p.electorate.length === 1 && p.electorate[0] === p.proposerId && leaderProject(p.summary);
export const supplierSearchAuthorized = (p, actorId, leaderId)=>delegatedApproval(p) ? leaderId === actorId : p.electorate.includes(actorId);
export function assessHousingPosition(s, proposal, actorId) {
    if (proposal?.status !== 'PENDING' || !proposal.housingProspectId || s.people[actorId]?.kind !== 'NPC') return null;
    const build = parseConstructionProposal(proposal);
    const quote = build ? s.communityConsent?.supplierResponses?.[build.supplierProposalId]?.quote : null;
    const occupied = occupiedHousing(s);
    const freeRoom = eligibleHousingUnits(s).some((unit)=>!occupied.some((o)=>o.unit.bedId === unit.bedId));
    const { balanceCents, costCents, reserveCents } = housingBuildFinance(s);
    const tolerance = s.personalities.profiles.find((p)=>p.personId === actorId)?.traits.uncertaintyTolerance ?? 0;
    const preferredReserve = reserveCents + (10 - tolerance) * UNIT_PRICES_CENTS.bread;
    let reason = 'CAPACITY_FULL';
    if (!supportedHousingProspects(s, {
        renewAfterDecline: true
    }).some((p)=>p.id === proposal.housingProspectId)) reason = 'NEED_LAPSED';
    else if (freeRoom) reason = 'FREE_ROOM';
    else if (!needsCottage(s, proposal.housingProspectId)) reason = 'HOUSING_UNAVAILABLE';
    else if (!quote || quote.expiresAt <= s.simMinute) reason = 'OFFER_EXPIRED';
    else if (balanceCents < costCents + preferredReserve) reason = 'RESERVE_TOO_LOW';
    return {
        minute: s.simMinute,
        preference: POSITION_PREFERENCES[reason],
        reason,
        costCents,
        reserveCents: preferredReserve,
        balanceCents
    };
}
function protectedProposalIds(s) {
    const keep = new Set();
    const add = (id)=>{
        if (typeof id === 'string' && id) keep.add(id);
    };
    add(s.water?.catchment?.proposalId);
    add(s.construction?.project?.proposalId);
    add(s.construction?.project?.supplierProposalId);
    for (const st of Object.values(s.construction?.structures ?? {})){
        add(st?.proposalId);
        add(st?.supplierProposalId);
    }
    add(s.furnishings?.architect?.proposalId);
    for (const o of s.furnishings?.orders ?? [])add(o.proposalId);
    for (const o of s.property?.maintenance?.orders ?? [])add(o.proposalId);
    for (const st of Object.values(s.localMarket?.stalls ?? {}))add(st?.employment?.proposalId);
    return keep;
}
export function prepareCommunityAction(s, a) {
    if (a.type === 'COMMUNITY_ARCHIVE') {
        valid(exact(a, [
            'type',
            'actorId'
        ]) && a.actorId === 'world', 'COMMUNITY_ARCHIVE_DENIED');
        const rows = s.communityConsent?.proposals ?? {};
        valid(Object.keys(rows).length >= 24, 'COMMUNITY_ARCHIVE_NOT_READY');
        const ids = Object.values(rows).filter((p)=>p.status === 'REJECTED' && !own(s.communityConsent?.supplierSearches ?? {}, p.id) && !own(s.communityConsent?.supplierResponses ?? {}, p.id)).sort((a, b)=>a.createdAt - b.createdAt || a.id.localeCompare(b.id)).slice(0, 16).map((p)=>p.id);
        valid(ids.length > 0, 'COMMUNITY_ARCHIVE_NOT_READY');
        return {
            type: 'CommunityHistoryArchivedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                ids
            }
        };
    }
    if (a.type === 'COMMUNITY_ARCHIVE_COMPLETED') {
        valid(exact(a, [
            'type',
            'actorId'
        ]) && a.actorId === 'world', 'COMMUNITY_ARCHIVE_DENIED');
        const rows = s.communityConsent?.proposals ?? {};
        valid(Object.keys(rows).length >= 24, 'COMMUNITY_ARCHIVE_NOT_READY');
        const keep = protectedProposalIds(s);
        const searches = s.communityConsent?.supplierSearches ?? {};
        const responses = s.communityConsent?.supplierResponses ?? {};
        const today = Math.floor(s.simMinute / 1440);
        const eligible = Object.values(rows).filter((p)=>{
            if (p.status === 'PENDING' || keep.has(p.id)) return false;
            if (own(searches, p.id) && !own(responses, p.id)) return false;
            const resp = responses[p.id];
            if (resp?.quote && resp.quote.expiresAt > s.simMinute) return false;
            if (/^(?:Marktplatz\|v1\|)/.test(p.summary) && Math.floor(p.createdAt / 1440) >= today) return false;
            return true;
        }).sort((x, y)=>x.createdAt - y.createdAt || x.id.localeCompare(y.id)).slice(0, 16);
        valid(eligible.length > 0, 'COMMUNITY_ARCHIVE_NOT_READY');
        const ids = eligible.map((p)=>p.id);
        return {
            type: 'CommunityCompletedArchivedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                ids
            }
        };
    }
    if (a.type !== 'COMMUNITY_SUPPLIER_RESPOND') valid(isPersonId(a.actorId) && !!s.people[a.actorId], 'COMMUNITY_ACTOR_UNKNOWN');
    valid(isId(a.proposalId), 'COMMUNITY_PROPOSAL_ID');
    const proposals = s.communityConsent?.proposals ?? {};
    if (a.type === 'COMMUNITY_SUPPLIER_RESPOND') {
        valid(exact(a, [
            'type',
            'actorId',
            'proposalId'
        ]) && a.actorId === 'world', 'SUPPLIER_RESPONSE_INVALID');
        const search = s.communityConsent?.supplierSearches?.[a.proposalId];
        const proposal = proposals[a.proposalId];
        const parts = proposal?.summary?.split('|') ?? [];
        const category = parts[2];
        valid(!!search && !!proposal && proposal.status === 'APPROVED' && parts.length === 4 && parts[0] === 'Haendlerkontakt' && parts[1] === 'v1' && Object.hasOwn(SUPPLIER_DIRECTORY_V1, category), 'SUPPLIER_RESPONSE_NO_SEARCH');
        if (!search) return fail('SUPPLIER_RESPONSE_NO_SEARCH');
        valid(!own(s.communityConsent?.supplierResponses ?? {}, a.proposalId), 'SUPPLIER_RESPONSE_ALREADY_RECORDED');
        valid(Object.keys(s.communityConsent?.supplierResponses ?? {}).length < 32, 'SUPPLIER_RESPONSE_LIMIT');
        valid(s.simMinute >= search.requestedAt + SUPPLIER_RESPONSE_DELAY_MINUTES && s.simMinute <= Number.MAX_SAFE_INTEGER - 720, 'SUPPLIER_RESPONSE_TOO_EARLY');
        const response = supplierResponseFor({
            worldId: s.worldId,
            proposalId: a.proposalId,
            category,
            searchedAt: search.requestedAt,
            respondedAt: s.simMinute
        });
        return {
            type: 'CommunitySupplierRespondedV1',
            actorId: null,
            affectedIds: [
                search.initiatorId
            ],
            visibility: 'PUBLIC',
            payload: {
                response
            }
        };
    }
    if (a.type === 'COMMUNITY_SEARCH_SUPPLIER') {
        valid(exact(a, [
            'type',
            'actorId',
            'proposalId'
        ]), 'SUPPLIER_SEARCH_INVALID');
        const proposal = proposals[a.proposalId];
        valid(!!proposal && /^Haendlerkontakt\|v1\|(general|building|tools|furnishings|food)\|([1-9]|1[0-6])$/.test(proposal.summary), 'SUPPLIER_SEARCH_NOT_TRADE');
        valid(proposal.status === 'APPROVED', 'SUPPLIER_SEARCH_NOT_APPROVED');
        valid(supplierSearchAuthorized(proposal, a.actorId, s.governance?.leaderId), 'SUPPLIER_SEARCH_ACTOR_NOT_ELIGIBLE');
        valid(!own(s.communityConsent?.supplierSearches ?? {}, a.proposalId), 'SUPPLIER_SEARCH_ALREADY_REQUESTED');
        valid(Object.keys(s.communityConsent?.supplierSearches ?? {}).length < 32, 'SUPPLIER_SEARCH_LIMIT');
        const search = {
            proposalId: a.proposalId,
            initiatorId: a.actorId,
            requestedAt: s.simMinute,
            status: 'SEARCH_REQUESTED_NO_VERIFIED_LEAD'
        };
        return {
            type: 'CommunitySupplierSearchRequestedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                search
            }
        };
    }
    if (a.type === 'COMMUNITY_PROPOSE') {
        const housing = a.housingProspectId !== undefined;
        valid(exact(a, [
            'type',
            'actorId',
            'proposalId',
            'areaId',
            'summary',
            ...housing ? [
                'housingProspectId'
            ] : []
        ]) && a.areaId === 'courtyard-commons' && safeSummary(a.summary), 'COMMUNITY_PROPOSAL_INVALID');
        valid(!own(proposals, a.proposalId) && !s.communityConsent?.archived?.ids.includes(a.proposalId) && Object.keys(proposals).length < 32, 'COMMUNITY_PROPOSAL_EXISTS_OR_LIMIT');
        const leader = s.governance?.leaderId;
        const delegated = leader !== undefined && leaderProject(a.summary);
        if (delegated) valid(a.actorId === leader, 'GOVERNANCE_LEADER_REQUIRED');
        const electorate = delegated ? [
            leader
        ] : canonicalElectorate(s);
        valid(electorate.length >= (delegated ? 1 : 2) && electorate.length <= 64, 'COMMUNITY_ELECTORATE_INVALID');
        const proposal = {
            id: a.proposalId,
            areaId: a.areaId,
            summary: a.summary,
            proposerId: a.actorId,
            createdAt: s.simMinute,
            electorate,
            votes: {},
            status: 'PENDING'
        };
        if (housing) {
            valid(typeof a.housingProspectId === 'string' && needsCottage(s, a.housingProspectId) && parseConstructionProposal(proposal)?.blueprintId === COTTAGE_BLUEPRINT_ID, 'COMMUNITY_HOUSING_NEED_UNVERIFIED');
            proposal.housingProspectId = a.housingProspectId;
            proposal.positions = {};
        }
        return {
            type: 'CommunityProposalCreatedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                proposal
            }
        };
    }
    if (a.type === 'COMMUNITY_POSITION') {
        valid(exact(a, [
            'type',
            'actorId',
            'proposalId'
        ]), 'COMMUNITY_POSITION_INVALID');
        const p = proposals[a.proposalId];
        const position = assessHousingPosition(s, p, a.actorId);
        if (!position || own(p.votes, a.actorId)) return fail('COMMUNITY_POSITION_UNAVAILABLE');
        valid(p.positions?.[a.actorId]?.reason !== position.reason, 'COMMUNITY_POSITION_ALREADY_RECORDED');
        return {
            type: 'CommunityPositionRecordedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                proposalId: p.id,
                personId: a.actorId,
                position
            }
        };
    }
    valid(a.type === 'COMMUNITY_VOTE' && exact(a, [
        'type',
        'actorId',
        'proposalId',
        'vote'
    ]) && [
        'YES',
        'NO'
    ].includes(a.vote), 'COMMUNITY_VOTE_INVALID');
    const p = proposals[a.proposalId];
    valid(!!p, 'COMMUNITY_PROPOSAL_NOT_FOUND');
    valid(p.status === 'PENDING', 'COMMUNITY_PROPOSAL_CLOSED');
    valid(p.electorate.includes(a.actorId), 'COMMUNITY_NOT_ELIGIBLE');
    valid(!own(p.votes, a.actorId), 'COMMUNITY_ALREADY_VOTED');
    if (p.housingProspectId) {
        const position = p.positions?.[a.actorId];
        const current = assessHousingPosition(s, p, a.actorId);
        valid(!!position && position.reason === current?.reason, 'COMMUNITY_POSITION_REQUIRED');
        if (a.vote === 'YES') {
            valid(current?.preference === 'BUILD', 'COMMUNITY_HOUSING_NEED_UNVERIFIED');
            valid(!delegatedApproval(p) || Object.keys(p.positions ?? {}).some((id)=>id !== a.actorId), 'COMMUNITY_PEER_POSITION_REQUIRED');
        }
    }
    const next = {
        ...p,
        votes: {
            ...p.votes,
            [a.actorId]: a.vote
        }
    };
    return {
        type: 'CommunityVoteRecordedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            proposalId: p.id,
            voterId: a.actorId,
            vote: a.vote,
            status: status(next),
            minute: s.simMinute
        }
    };
}
export function applyCommunityEvent(s, type, p) {
    if (!s.communityConsent) s.communityConsent = {
        schemaVersion: 1,
        proposals: {}
    };
    if (type === 'CommunityProposalCreatedV1') s.communityConsent.proposals[p.proposal.id] = clone(p.proposal);
    else if (type === 'CommunityHistoryArchivedV1' || type === 'CommunityCompletedArchivedV1') {
        const a = s.communityConsent.archived ?? {
            count: 0,
            ids: [],
            lastTrade: {}
        };
        for (const id of p.ids){
            const proposal = s.communityConsent.proposals[id];
            if (!proposal || type === 'CommunityHistoryArchivedV1' && proposal.status !== 'REJECTED' || type === 'CommunityCompletedArchivedV1' && proposal.status === 'PENDING') fail('COMMUNITY_ARCHIVE_INVALID');
            const match = /^Haendlerkontakt\|v1\|(general|building|tools|furnishings|food)\|([1-9]|1[0-6])$/.exec(proposal.summary);
            if (match) {
                const category = match[1], attempt = Number(match[2]);
                if (attempt > (a.lastTrade[category]?.attempt ?? 0)) a.lastTrade[category] = {
                    proposalId: id,
                    attempt
                };
            }
            a.ids.push(id);
            a.count++;
            delete s.communityConsent.proposals[id];
            if (type === 'CommunityCompletedArchivedV1') {
                if (s.communityConsent.supplierSearches) delete s.communityConsent.supplierSearches[id];
                if (s.communityConsent.supplierResponses) delete s.communityConsent.supplierResponses[id];
            }
        }
        s.communityConsent.archived = a;
    } else if (type === 'CommunitySupplierSearchRequestedV1') {
        if (!s.communityConsent.supplierSearches) s.communityConsent.supplierSearches = {};
        s.communityConsent.supplierSearches[p.search.proposalId] = clone(p.search);
    } else if (type === 'CommunitySupplierRespondedV1') {
        if (!s.communityConsent.supplierResponses) s.communityConsent.supplierResponses = {};
        s.communityConsent.supplierResponses[p.response.proposalId] = clone(p.response);
    } else if (type === 'CommunityPositionRecordedV1') {
        s.communityConsent.proposals[p.proposalId].positions[p.personId] = clone(p.position);
    } else {
        const proposal = s.communityConsent.proposals[p.proposalId];
        proposal.votes[p.voterId] = p.vote;
        proposal.status = p.status;
    }
}
export function validateCommunityConsent(s) {
    const c = s.communityConsent;
    if (c === undefined) return;
    const fields = [
        'schemaVersion',
        'proposals',
        ...c.supplierSearches ? [
            'supplierSearches'
        ] : [],
        ...c.supplierResponses ? [
            'supplierResponses'
        ] : [],
        ...c.archived ? [
            'archived'
        ] : []
    ];
    valid(!!c && typeof c === 'object' && exact(c, fields) && c.schemaVersion === 1 && !!c.proposals && typeof c.proposals === 'object' && !Array.isArray(c.proposals) && Object.keys(c.proposals).length <= 32, 'COMMUNITY_STATE_INVALID');
    if (c.archived) {
        const a = c.archived;
        valid(!!a && typeof a === 'object' && exact(a, [
            'count',
            'ids',
            'lastTrade'
        ]) && Number.isSafeInteger(a.count) && a.count >= 0 && Array.isArray(a.ids) && a.ids.length === a.count && new Set(a.ids).size === a.ids.length && a.ids.every((id)=>isId(id) && !own(c.proposals, id)) && !!a.lastTrade && typeof a.lastTrade === 'object' && !Array.isArray(a.lastTrade) && Object.entries(a.lastTrade).every(([category, entry])=>Object.hasOwn(SUPPLIER_DIRECTORY_V1, category) && !!entry && typeof entry === 'object' && exact(entry, [
                'proposalId',
                'attempt'
            ]) && isId(entry.proposalId) && a.ids.includes(entry.proposalId) && Number.isSafeInteger(entry.attempt) && entry.attempt >= 1 && entry.attempt <= 16), 'COMMUNITY_ARCHIVE_INVALID');
    }
    valid(c.supplierSearches === undefined || !!c.supplierSearches && typeof c.supplierSearches === 'object' && !Array.isArray(c.supplierSearches) && Object.keys(c.supplierSearches).length <= 32, 'SUPPLIER_SEARCH_STATE_INVALID');
    valid(c.supplierResponses === undefined || !!c.supplierResponses && typeof c.supplierResponses === 'object' && !Array.isArray(c.supplierResponses) && Object.keys(c.supplierResponses).length <= 32, 'SUPPLIER_RESPONSE_STATE_INVALID');
    for (const [key, response] of Object.entries(c.supplierResponses ?? {})){
        const search = c.supplierSearches?.[key], proposal = c.proposals[key];
        const category = proposal?.summary?.split('|')[2];
        valid(!!search && !!proposal && isId(key) && !!response && typeof response === 'object' && exact(response, [
            'proposalId',
            'supplierId',
            'respondedAt',
            'outcome',
            'quote'
        ]) && response.proposalId === key && integerMinute(response.respondedAt) && response.respondedAt >= search.requestedAt + SUPPLIER_RESPONSE_DELAY_MINUTES && response.respondedAt <= s.simMinute && response.respondedAt <= Number.MAX_SAFE_INTEGER - 720 && Object.hasOwn(SUPPLIER_DIRECTORY_V1, category) && canonical(response) === canonical(supplierResponseFor({
            worldId: s.worldId,
            proposalId: key,
            category,
            searchedAt: search.requestedAt,
            respondedAt: response.respondedAt
        })), 'SUPPLIER_RESPONSE_STATE_INVALID');
    }
    for (const [key, search] of Object.entries(c.supplierSearches ?? {})){
        const p = c.proposals[key];
        valid(!!search && typeof search === 'object' && exact(search, [
            'proposalId',
            'initiatorId',
            'requestedAt',
            'status'
        ]) && isId(key) && search.proposalId === key && p?.status === 'APPROVED' && /^Haendlerkontakt\|v1\|(general|building|tools|furnishings|food)\|([1-9]|1[0-6])$/.test(p.summary) && isPersonId(search.initiatorId) && (p.electorate.includes(search.initiatorId) || s.governance && delegatedApproval(p) && s.people[search.initiatorId]?.kind === 'NPC') && integerMinute(search.requestedAt) && search.requestedAt >= p.createdAt && search.requestedAt <= s.simMinute && search.status === 'SEARCH_REQUESTED_NO_VERIFIED_LEAD', 'SUPPLIER_SEARCH_STATE_INVALID');
    }
    for (const [key, p] of Object.entries(c.proposals)){
        const housing = p?.housingProspectId !== undefined;
        valid(!!p && typeof p === 'object' && exact(p, [
            'id',
            'areaId',
            'summary',
            'proposerId',
            'createdAt',
            'electorate',
            'votes',
            'status',
            ...housing ? [
                'housingProspectId',
                'positions'
            ] : []
        ]) && isId(key) && p.id === key && p.areaId === 'courtyard-commons' && safeSummary(p.summary) && isPersonId(p.proposerId) && Array.isArray(p.electorate) && p.electorate.includes(p.proposerId) && Number.isSafeInteger(p.createdAt) && p.createdAt >= 0 && p.createdAt <= s.simMinute && Array.isArray(p.electorate) && (p.electorate.length >= 2 || s.governance && delegatedApproval(p)) && p.electorate.length <= 64 && p.electorate.every((id)=>isPersonId(id)) && new Set(p.electorate).size === p.electorate.length && p.electorate.join('|') === [
            ...p.electorate
        ].sort().join('|') && !!p.votes && typeof p.votes === 'object' && !Array.isArray(p.votes) && Object.keys(p.votes).every((id)=>p.electorate.includes(id) && [
                'YES',
                'NO'
            ].includes(p.votes[id])) && p.status === status(p), 'COMMUNITY_PROPOSAL_INVALID');
        if (housing) {
            valid(typeof p.housingProspectId === 'string' && s.residencyProspects?.items.some((pr)=>pr.id === p.housingProspectId) === true && parseConstructionProposal(p)?.blueprintId === COTTAGE_BLUEPRINT_ID && !!p.positions && typeof p.positions === 'object' && !Array.isArray(p.positions), 'COMMUNITY_POSITION_STATE_INVALID');
            const positions = p.positions;
            valid(Object.entries(positions).every(([id, position])=>s.people[id]?.kind === 'NPC' && position && exact(position, [
                    'minute',
                    'preference',
                    'reason',
                    'costCents',
                    'reserveCents',
                    'balanceCents'
                ]) && own(POSITION_PREFERENCES, position.reason) && POSITION_PREFERENCES[position.reason] === position.preference && integerMinute(position.minute) && position.minute >= p.createdAt && position.minute <= s.simMinute && [
                    position.costCents,
                    position.reserveCents,
                    position.balanceCents
                ].every(integerMinute)) && Object.entries(p.votes).every(([id, vote])=>own(positions, id) && (vote === 'NO' || positions[id].preference === 'BUILD')) && !(p.status === 'APPROVED' && delegatedApproval(p) && Object.keys(positions).length < 2), 'COMMUNITY_POSITION_STATE_INVALID');
        }
    }
}
