import { isKnownResident } from './domain-emigration.js';
import { WorldError } from './types.js';
import { findTilePath, tileIsOpen } from './local-navigation.js';
import { occupiedHousing } from './domain-residential-housing.js';
export const EXTERNAL_CONTACTS = Object.freeze([
    {
        id: 'tessa',
        name: 'Tessa',
        knownBy: 'lea',
        availableFrom: 0,
        availableUntil: 1440
    },
    {
        id: 'emil',
        name: 'Emil',
        knownBy: 'jonas',
        availableFrom: 480,
        availableUntil: 1080
    },
    {
        id: 'aylin',
        name: 'Aylin',
        knownBy: 'mia',
        availableFrom: 600,
        availableUntil: 1260
    }
]);
const fail = (code)=>{
    throw new WorldError(code, code);
};
const entry = {
    x: 77,
    y: 39
}, meeting = {
    x: 68,
    y: 39
};
const same = (a, b)=>a.x === b.x && a.y === b.y;
export const VISITOR_ENTRY_TILE = Object.freeze({
    ...entry
});
export const VISITOR_MEETING_TILE = Object.freeze({
    ...meeting
});
export const EXTERNAL_VISIT_WAIT_MINUTES = 90;
export const LEGACY_VISIT_STAY_MINUTES = 15;
export const EXTERNAL_VISIT_STAY_MINUTES = 60;
export const visitorIsActive = (v)=>v.status !== 'LEFT' && v.status !== 'DECLINED';
function grid(s) {
    const c = s.localSpace?.config;
    if (!c || c.schemaVersion !== 9 || !String(c.houseProfile?.layoutRevision ?? '').endsWith('_P07')) fail('EXTERNAL_VISITS_UNSUPPORTED_LAYOUT');
    return {
        width: c.width,
        height: c.height,
        blocked: new Set(c.blocked.map((p)=>`${p.x},${p.y}`))
    };
}
function route(s, from, to) {
    const g = grid(s);
    if (!tileIsOpen(g, from) || !tileIsOpen(g, to)) fail('VISITOR_ROUTE_BLOCKED');
    const path = findTilePath(g, from, to);
    if (!path || path.some((tile)=>!s.localSpace.config.zones.some((z)=>z.contextId === 'park' && tile.x >= z.x && tile.x < z.x + z.w && tile.y >= z.y && tile.y < z.y + z.h))) fail('VISITOR_ROUTE_BLOCKED');
    return path;
}
function active(s) {
    return s.externalVisits?.visits.find(visitorIsActive) ?? null;
}
function canMeet(s, v) {
    const tile = s.localSpace?.positions[v.inviterId]?.tile;
    return !!tile && !!v.tile && Math.abs(tile.x - v.tile.x) + Math.abs(tile.y - v.tile.y) <= 2;
}
function guestDecision(s, v) {
    const contact = EXTERNAL_CONTACTS.find((c)=>c.id === v.contactId);
    const at = s.simMinute % 1440;
    const meetings = (s.externalVisits?.visits ?? []).filter((x)=>x.contactId === v.contactId && x.id !== v.id && x.metAt !== null).length;
    const start = Math.max(0, contact.availableFrom - Math.min(60, meetings * 15));
    const end = Math.min(1440, contact.availableUntil + Math.min(60, meetings * 15));
    return at >= start && at < end ? {
        answer: 'ACCEPTED',
        reason: meetings ? 'KNOWN_POSITIVE_MEETING' : 'AVAILABLE_FOR_VISIT'
    } : {
        answer: 'DECLINED',
        reason: 'CONTACT_HAS_OTHER_PLANS'
    };
}
export function prepareExternalVisit(s, a, legacyInvite = false) {
    if (!s.life || !s.localSpace) fail('EXTERNAL_VISITS_UNSUPPORTED_WORLD');
    grid(s);
    if (a.type === 'EXTERNAL_VISIT_MEET') {
        if (Object.keys(a).sort().join('|') !== 'actorId|type|visitId') fail('VISITOR_INVALID_MEETING');
        const visit = s.externalVisits?.visits.find((x)=>x.id === a.visitId);
        const actor = s.localSpace.positions[a.actorId];
        if (!visit || visit.answer !== 'ACCEPTED' || ![
            'WAITING',
            'MET'
        ].includes(visit.status) || !visit.tile || !s.people[a.actorId] || !s.scheduler.agents[a.actorId] || a.actorId === visit.inviterId || visit.peerMeetings?.[a.actorId] !== undefined || !actor?.tile || Math.abs(actor.tile.x - visit.tile.x) + Math.abs(actor.tile.y - visit.tile.y) > 2) fail('VISITOR_MEETING_NOT_CONFIRMED');
        return {
            type: 'ExternalVisitorPeerMetV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                visitId: visit.id,
                residentId: a.actorId,
                contactId: visit.contactId,
                at: s.simMinute
            }
        };
    }
    if (a.type === 'EXTERNAL_VISIT_INVITE') {
        const contact = EXTERNAL_CONTACTS.find((x)=>x.id === a.contactId);
        if (!contact || occupiedHousing(s).some((o)=>o.contactId === contact.id) || contact.knownBy !== a.actorId || !s.people[a.actorId] || !s.scheduler.agents[a.actorId]) fail('VISITOR_CONTACT_UNAVAILABLE');
        if (active(s)) fail('VISITOR_ALREADY_PENDING');
        if ((s.externalVisits?.visits.length ?? 0) >= 12) fail('VISITOR_HISTORY_LIMIT');
        if (s.externalVisits?.visits.some((v)=>v.contactId === contact.id && s.simMinute - v.invitedAt < 1440)) fail('VISITOR_COOLDOWN');
        route(s, entry, meeting);
        const visit = {
            id: `visit-${contact.id}-${s.simMinute}`,
            contactId: contact.id,
            name: contact.name,
            inviterId: a.actorId,
            status: 'INVITED',
            invitedAt: s.simMinute,
            arrivesAt: s.simMinute + 30,
            tile: null,
            metAt: null,
            leftAt: null
        };
        if (!legacyInvite) {
            visit.answer = 'PENDING';
            visit.answeredAt = null;
            visit.answerReason = null;
        }
        return {
            type: legacyInvite ? 'ExternalVisitorInvitedV1' : 'ExternalVisitorInvitedV2',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                visit
            }
        };
    }
    const v = active(s);
    if (!v) fail('NO_PENDING_EXTERNAL_VISIT');
    if (v.status === 'INVITED' && v.answer === 'PENDING') {
        if (s.simMinute < v.invitedAt + 5) fail('VISITOR_RESPONSE_NOT_YET_DUE');
        const response = guestDecision(s, v);
        return {
            type: 'ExternalVisitorRespondedV1',
            actorId: null,
            affectedIds: [
                v.inviterId
            ],
            visibility: 'PUBLIC',
            payload: {
                visitId: v.id,
                status: response.answer,
                answeredAt: s.simMinute,
                reason: response.reason
            }
        };
    }
    let status = v.status, tile = v.tile, metAt = v.metAt, leftAt = v.leftAt;
    if (status === 'INVITED' || status === 'ACCEPTED') {
        if (s.simMinute < v.arrivesAt) fail('VISITOR_NOT_YET_DUE');
        if (v.answer === 'PENDING') fail('VISITOR_RESPONSE_REQUIRED');
        status = 'WALKING_IN';
        tile = {
            ...entry
        };
    } else if (status === 'WALKING_IN') {
        const path = route(s, tile, meeting);
        if (path.length > 1) tile = path[1];
        if (same(tile, meeting)) status = 'WAITING';
    } else if (status === 'WAITING') {
        if (canMeet(s, v)) {
            status = 'MET';
            metAt = s.simMinute;
        } else if (s.simMinute >= v.arrivesAt + EXTERNAL_VISIT_WAIT_MINUTES) status = 'WALKING_OUT';
        else fail('VISITOR_WAITING');
    } else if (status === 'MET') {
        if (!visitStayDue(s, v)) fail('VISITOR_MEETING_IN_PROGRESS');
        status = 'WALKING_OUT';
    } else if (status === 'WALKING_OUT') {
        const path = route(s, tile, entry);
        if (path.length > 1) tile = path[1];
        if (same(tile, entry)) {
            status = 'LEFT';
            leftAt = s.simMinute;
            tile = null;
        }
    } else fail('VISITOR_ALREADY_LEFT');
    return {
        type: v.answer === undefined ? 'ExternalVisitorAdvancedV1' : 'ExternalVisitorAdvancedV2',
        actorId: null,
        affectedIds: [
            v.inviterId
        ],
        visibility: 'PUBLIC',
        payload: {
            visitId: v.id,
            status,
            tile,
            metAt,
            leftAt
        }
    };
}
export function visitStayDue(s, v) {
    if (v.status !== 'MET' || v.metAt === null) return false;
    const minStay = LEGACY_VISIT_STAY_MINUTES;
    if (s.simMinute < v.metAt + minStay) return false;
    const maxStay = v.answer === undefined ? LEGACY_VISIT_STAY_MINUTES : EXTERNAL_VISIT_STAY_MINUTES;
    if (s.simMinute >= v.metAt + maxStay) return true;
    const recentMeeting = Object.values(v.peerMeetings ?? {}).some((at)=>s.simMinute < at + 15);
    if (recentMeeting) return false;
    const prospects = s.residencyProspects?.items ?? [];
    const rejectedOrOpen = prospects.some((p)=>p.contactId === v.contactId && (p.status === 'INTERESTED' || p.status === 'REJECTED'));
    const hasApproachingPeer = Object.keys(s.people).some((actorId)=>{
        if (actorId === v.inviterId || v.peerMeetings?.[actorId] !== undefined) return false;
        const pos = s.localSpace?.positions[actorId];
        if (!pos?.tile) return false;
        const traits = s.personalities?.profiles?.find((p)=>p.personId === actorId)?.traits;
        const curiosity = (traits?.curiosity ?? 0) + (traits?.initiative ?? 0) + (traits?.uncertaintyTolerance ?? 0) - (traits?.quietPreference ?? 0);
        if (curiosity < 5 && !rejectedOrOpen) return false;
        if (pos.contextId === 'park') return true;
        if (pos.goal && Math.abs(pos.goal.x - VISITOR_MEETING_TILE.x) + Math.abs(pos.goal.y - VISITOR_MEETING_TILE.y) <= 12) return true;
        const dist = Math.abs(pos.tile.x - VISITOR_MEETING_TILE.x) + Math.abs(pos.tile.y - VISITOR_MEETING_TILE.y);
        if (dist <= 45) return true;
        if (pos.goal) {
            const goalDist = Math.abs(pos.goal.x - VISITOR_MEETING_TILE.x) + Math.abs(pos.goal.y - VISITOR_MEETING_TILE.y);
            if (goalDist < dist) return true;
        }
        return false;
    });
    return !hasApproachingPeer;
}
export function externalVisitDue(s) {
    const v = active(s);
    if (!v) return false;
    if (v.status === 'INVITED') return s.simMinute >= (v.answer === 'PENDING' ? v.invitedAt + 5 : v.arrivesAt);
    if (v.status === 'ACCEPTED') return s.simMinute >= v.arrivesAt;
    if (v.status === 'WAITING') return canMeet(s, v) || s.simMinute >= v.arrivesAt + EXTERNAL_VISIT_WAIT_MINUTES;
    if (v.status === 'MET') return visitStayDue(s, v);
    return v.status === 'WALKING_IN' || v.status === 'WALKING_OUT';
}
export function applyExternalVisit(s, type, p) {
    s.externalVisits ??= {
        schemaVersion: 1,
        visits: []
    };
    if (type === 'ExternalVisitorInvitedV1' || type === 'ExternalVisitorInvitedV2') s.externalVisits.visits.push(p.visit);
    else if (type === 'ExternalVisitorPeerMetV1') {
        const visit = s.externalVisits.visits.find((v)=>v.id === p.visitId);
        if (!visit || visit.contactId !== p.contactId || visit.peerMeetings?.[p.residentId] !== undefined) fail('VISITOR_MEETING_INVALID_RECEIPT');
        visit.peerMeetings ??= {};
        visit.peerMeetings[p.residentId] = p.at;
    } else {
        const v = s.externalVisits.visits.find((v)=>v.id === p.visitId);
        if (!v) fail('VISITOR_NOT_FOUND');
        if (type === 'ExternalVisitorRespondedV1') {
            v.status = p.status;
            v.answer = p.status;
            v.answeredAt = p.answeredAt;
            v.answerReason = p.reason;
        } else {
            v.status = p.status;
            v.tile = p.tile;
            v.metAt = p.metAt;
            v.leftAt = p.leftAt;
        }
    }
}
export function validateExternalVisits(s) {
    const ledger = s.externalVisits;
    if (!ledger) return;
    if (ledger.schemaVersion !== 1 || !Array.isArray(ledger.visits) || ledger.visits.length > 12 || ledger.visits.filter(visitorIsActive).length > 1) fail('INVALID_VISITOR_LEDGER');
    const ids = new Set();
    const admitted = new Set(occupiedHousing(s).map((o)=>o.contactId));
    for (const v of ledger.visits){
        const contact = EXTERNAL_CONTACTS.find((c)=>c.id === v.contactId);
        const statusValid = [
            'INVITED',
            'ACCEPTED',
            'DECLINED',
            'WALKING_IN',
            'WAITING',
            'MET',
            'WALKING_OUT',
            'LEFT'
        ].includes(v.status);
        const old = v.answer === undefined;
        const answerValid = old ? ![
            'ACCEPTED',
            'DECLINED'
        ].includes(v.status) && v.answeredAt === undefined && v.answerReason === undefined : [
            'PENDING',
            'ACCEPTED',
            'DECLINED'
        ].includes(v.answer) && (v.answer === 'PENDING' ? v.status === 'INVITED' && v.answeredAt === null && v.answerReason === null : Number.isSafeInteger(v.answeredAt) && v.answeredAt >= v.invitedAt + 5 && v.answeredAt <= s.simMinute && (v.answer === 'DECLINED' ? v.status === 'DECLINED' : ![
            'INVITED',
            'DECLINED'
        ].includes(v.status)) && [
            'AVAILABLE_FOR_VISIT',
            'KNOWN_POSITIVE_MEETING',
            'CONTACT_HAS_OTHER_PLANS'
        ].includes(v.answerReason));
        const peerValid = v.peerMeetings === undefined || v.peerMeetings !== null && !Array.isArray(v.peerMeetings) && typeof v.peerMeetings === 'object' && Object.entries(v.peerMeetings).every(([residentId, at])=>residentId !== v.inviterId && isKnownResident(s, residentId) && Number.isSafeInteger(at) && at >= v.arrivesAt && at <= s.simMinute);
        if (ids.has(v.id) || !contact || v.id !== `visit-${v.contactId}-${v.invitedAt}` || v.name !== contact.name || v.inviterId !== contact.knownBy || !isKnownResident(s, v.inviterId) || !Number.isSafeInteger(v.invitedAt) || v.invitedAt > s.simMinute || v.arrivesAt !== v.invitedAt + 30 || !statusValid || !answerValid || !peerValid || admitted.has(v.contactId) && visitorIsActive(v) || [
            'INVITED',
            'ACCEPTED',
            'DECLINED',
            'LEFT'
        ].includes(v.status) !== (v.tile === null) || v.tile !== null && !tileIsOpen(grid(s), v.tile) || (v.status === 'MET' || v.metAt !== null) && (!Number.isSafeInteger(v.metAt) || v.metAt < v.arrivesAt || v.metAt > s.simMinute) || (v.status === 'LEFT' ? !Number.isSafeInteger(v.leftAt) || v.leftAt <= v.invitedAt || v.tile !== null : v.leftAt !== null)) fail('INVALID_VISITOR_LEDGER');
        if (v.tile !== null && !s.localSpace.config.zones.some((z)=>z.contextId === 'park' && v.tile.x >= z.x && v.tile.x < z.x + z.w && v.tile.y >= z.y && v.tile.y < z.y + z.h)) fail('INVALID_VISITOR_POSITION');
        ids.add(v.id);
    }
}
