import { isKnownResident } from './domain-emigration.js';
import { cottageMember, cottageHouse } from './domain-cottage-state.js';
import { cottageFixtures } from './construction-catalog.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
const raise = (c)=>{
    throw new WorldError(c, c);
};
const val = (v, min, max)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const keys = (v, ks)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join('|') === ks.sort().join('|');
const clamp = (n)=>Math.min(100, Math.max(0, n));
const durations = {
    TOILET: 3,
    SHOWER: 6
};
export const CARE_WATER_UNITS = Object.freeze({
    TOILET: 1,
    SHOWER: 5
});
export const CARE_REQUEST_THRESHOLDS = Object.freeze({
    TOILET: 73,
    SHOWER: 43
});
const waterUse = CARE_WATER_UNITS;
const BLADDER_POINT_MINUTES = 15, HYGIENE_POINT_MINUTES = 25, SHOWER_RESTORE = 95;
export const careDuration = (kind)=>durations[kind];
export const nominalUtilityWaterPerDay = (residents)=>residents * 1440 * (waterUse.TOILET / (CARE_REQUEST_THRESHOLDS.TOILET * BLADDER_POINT_MINUTES) + waterUse.SHOWER / ((SHOWER_RESTORE - CARE_REQUEST_THRESHOLDS.SHOWER) * HYGIENE_POINT_MINUTES));
function bathroom(s) {
    return s.localSpace?.config.careBathroom ?? null;
}
export function careRooms(s) {
    return s.localSpace?.config?.houseProfile?.careRooms ?? null;
}
export function careActivity(s, personId) {
    const c = s.houseCare;
    if (!c) return null;
    if (c.schemaVersion === 2) {
        for (const [roomId, slot] of Object.entries(c.rooms)){
            if (slot.session?.personId === personId) return {
                roomId,
                kind: slot.session.kind,
                phase: 'IN_USE'
            };
            if (slot.reservation?.personId === personId) return {
                roomId,
                kind: slot.reservation.kind,
                phase: 'RESERVED'
            };
        }
        return null;
    }
    if (c.session?.personId === personId) return {
        roomId: 'shared-bath',
        kind: c.session.kind,
        phase: 'IN_USE'
    };
    if (c.reservation?.personId === personId) return {
        roomId: 'shared-bath',
        kind: c.reservation.kind,
        phase: 'RESERVED'
    };
    return null;
}
export function careClosedRects(s, personId) {
    const c = s.houseCare;
    if (!c) return [];
    if (c.schemaVersion === 2) {
        const rooms = careRooms(s) ?? [];
        return rooms.filter((r)=>{
            const slot = c.rooms[r.id];
            const owner = slot?.session?.personId ?? slot?.reservation?.personId;
            return !!owner && owner !== personId;
        });
    }
    const b = bathroom(s), owner = c.session?.personId ?? c.reservation?.personId;
    return b && owner && owner !== personId ? [
        {
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
            doorId: 'bath-door'
        }
    ] : [];
}
export function careFixture(s, personId) {
    const a = careActivity(s, personId);
    if (!a) return null;
    if (s.houseCare.schemaVersion === 2) return careRooms(s)?.find((r)=>r.id === a.roomId)?.fixtures[a.kind] ?? null;
    const b = bathroom(s);
    return b ? a.kind === 'TOILET' ? b.toilet : b.shower : null;
}
function stationV2(s, personId, room, kind) {
    const pos = s.localSpace?.positions[personId];
    const f = room.fixtures[kind];
    return !!f && !!pos?.tile && pos.tile.x === f.x && pos.tile.y === f.y && !pos.goal && !s.scheduler.agents[personId]?.transit && s.scheduler.agents[personId]?.activity === 'WAIT';
}
function othersInside(s, room, id) {
    return Object.entries(s.localSpace.positions).some(([pid, p])=>pid !== id && p.tile && inside(room, p.tile));
}
function prepareCareV2(s, c, a) {
    const rooms = careRooms(s);
    const c2 = cottageMember(s, a.actorId);
    const waterAvailable = c2?.water ?? c.waterRemaining;
    const building = cottageHouse(s);
    const cottageRoom = building ? cottageFixtures(building).care.id : null;
    const personId = a.type === 'CARE_OBSERVE' ? a.personId : a.actorId;
    const own = Object.entries(c.rooms).find(([, slot])=>slot.session?.personId === personId || slot.reservation?.personId === personId);
    if (a.type === 'CARE_RESERVE') {
        if (!keys(a, [
            'type',
            'actorId',
            'kind',
            'roomId'
        ]) || !Object.hasOwn(durations, a.kind) || !s.people[a.actorId]) raise('CARE_BAD_ACTION');
        const room = rooms.find((r)=>r.id === a.roomId);
        if (!room || !room.fixtures[a.kind] || (c2 ? room.id !== cottageRoom : room.id === cottageRoom)) raise('CARE_BAD_ACTION');
        if (careActivity(s, a.actorId)) raise('CARE_ALREADY_RESERVED');
        const slot = c.rooms[room.id];
        if (slot.session || slot.reservation) raise('CARE_BATH_OCCUPIED');
        if (waterAvailable < waterUse[a.kind]) raise('CARE_WATER_EMPTY');
        if (!s.localSpace?.positions[a.actorId]?.tile || s.localSpace.positions[a.actorId].goal || s.scheduler.agents[a.actorId]?.transit || s.scheduler.agents[a.actorId]?.activity !== 'WAIT') raise('CARE_PERSON_UNAVAILABLE');
        if (othersInside(s, room, a.actorId)) raise('CARE_BATH_OCCUPIED');
        return {
            type: 'HouseCareReservedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: a.kind,
                requestedAt: s.simMinute,
                roomId: room.id
            }
        };
    }
    if (a.type === 'CARE_REVIEW') {
        const hit = Object.entries(c.rooms).sort(([x], [y])=>x.localeCompare(y)).find(([, x])=>x.reservation && s.simMinute >= x.reservation.requestedAt + 120);
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !hit) throw new WorldError('CARE_REVIEW_UNAVAILABLE', 'Reservation not expired');
        const r = hit[1].reservation;
        return {
            type: 'HouseCareReservationExpiredV1',
            actorId: null,
            affectedIds: [
                r.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: r.personId,
                kind: r.kind,
                at: s.simMinute,
                minutes: 0,
                roomId: hit[0]
            }
        };
    }
    if (a.type === 'CARE_START') {
        if (!keys(a, [
            'type',
            'actorId',
            'kind'
        ]) || !Object.hasOwn(durations, a.kind) || !s.people[a.actorId]) raise('CARE_BAD_ACTION');
        if (!own || own[1].session || own[1].reservation?.kind !== a.kind) raise('CARE_BATH_OCCUPIED');
        const room = rooms.find((r)=>r.id === own[0]);
        if (!stationV2(s, a.actorId, room, a.kind)) raise('CARE_NOT_AT_FIXTURE');
        if (waterAvailable < waterUse[a.kind]) raise('CARE_WATER_EMPTY');
        if (othersInside(s, room, a.actorId)) raise('CARE_BATH_OCCUPIED');
        return {
            type: 'HouseCareStartedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: a.kind,
                startedAt: s.simMinute,
                roomId: room.id
            }
        };
    }
    if (a.type === 'CARE_CANCEL') {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || !own) raise('CARE_NOT_OWNER');
        const x = own[1].session ?? own[1].reservation;
        return {
            type: 'HouseCareCancelledV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: x.kind,
                at: s.simMinute,
                minutes: own[1].session?.minutes ?? 0,
                roomId: own[0]
            }
        };
    }
    if (a.type === 'CARE_OBSERVE') {
        if (!keys(a, [
            'type',
            'actorId',
            'personId'
        ]) || a.actorId !== 'world') raise('CARE_BAD_ACTION');
        const hit = Object.entries(c.rooms).find(([, x])=>x.session?.personId === a.personId);
        if (!hit) throw new WorldError('CARE_NOT_ACTIVE', 'No active session');
        const session = hit[1].session, room = rooms.find((r)=>r.id === hit[0]);
        if (s.simMinute <= session.observedAt) raise('CARE_ALREADY_OBSERVED');
        const present = s.simMinute === session.observedAt + 1 && session.minutes < durations[session.kind] && stationV2(s, session.personId, room, session.kind);
        return {
            type: present ? 'HouseCareMinuteConfirmedV1' : 'HouseCareInterruptedV1',
            actorId: null,
            affectedIds: [
                session.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: session.personId,
                kind: session.kind,
                at: s.simMinute,
                minutes: present ? session.minutes + 1 : session.minutes,
                roomId: room.id
            }
        };
    }
    if (a.type === 'CARE_FINISH') {
        if (!keys(a, [
            'type',
            'actorId'
        ])) raise('CARE_NOT_OWNER');
        const hit = Object.entries(c.rooms).find(([, x])=>x.session?.personId === a.actorId);
        if (!hit) throw new WorldError('CARE_NOT_ACTIVE', 'No active session');
        const session = hit[1].session, room = rooms.find((r)=>r.id === hit[0]);
        if (session.minutes < durations[session.kind] || session.observedAt !== s.simMinute || !stationV2(s, a.actorId, room, session.kind)) raise('CARE_NOT_COMPLETE');
        if (waterAvailable < waterUse[session.kind]) raise('CARE_WATER_EMPTY');
        const old = needs(c.residents[a.actorId], s.simMinute);
        return {
            type: 'HouseCareCompletedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: session.kind,
                at: s.simMinute,
                minutes: session.minutes,
                hygieneAfter: session.kind === 'SHOWER' ? Math.max(old.hygiene, SHOWER_RESTORE) : old.hygiene,
                bladderAfter: session.kind === 'TOILET' ? 0 : old.bladder,
                waterConsumed: waterUse[session.kind],
                roomId: room.id
            }
        };
    }
    return raise('CARE_BAD_ACTION');
}
function needs(r, minute) {
    const elapsed = minute - r.atMinute;
    return {
        hygiene: clamp(r.hygieneBase - Math.floor(elapsed / HYGIENE_POINT_MINUTES)),
        bladder: clamp(r.bladderBase + Math.floor(elapsed / BLADDER_POINT_MINUTES))
    };
}
export function careNeeds(s, id) {
    const r = s.houseCare?.residents[id];
    return r ? needs(r, s.simMinute) : null;
}
function station(s, personId, kind) {
    const room = bathroom(s);
    if (!room) throw new WorldError('CARE_UNAVAILABLE', 'No bathroom');
    const pos = s.localSpace?.positions[personId];
    const fixture = kind === 'TOILET' ? room.toilet : room.shower;
    return !!pos?.tile && pos.tile.x === fixture.x && pos.tile.y === fixture.y && !pos.goal && !s.scheduler.agents[personId]?.transit && s.scheduler.agents[personId]?.activity === 'WAIT' && !Object.values(s.officeWork?.leases ?? {}).some((x)=>x.personId === personId);
}
function inside(r, p) {
    return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}
export function newCareResident(id, simMinute) {
    const h = [
        ...id
    ].reduce((sum, ch)=>sum + ch.charCodeAt(0), 0);
    return {
        hygieneBase: 48 + h % 17,
        bladderBase: 60 + h % 23,
        atMinute: simMinute
    };
}
export function prepareCareAction(s, a) {
    if (a.type === 'CARE_OPEN') {
        const multi = careRooms(s);
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !bathroom(s) && !multi || s.houseCare || !s.scheduler.enabled) raise('CARE_CANNOT_OPEN');
        const residents = Object.fromEntries(Object.keys(s.people).sort().map((id)=>[
                id,
                newCareResident(id, s.simMinute)
            ]));
        if (multi) return {
            type: 'HouseCareOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                schemaVersion: 2,
                waterRemaining: 80,
                waterUsed: 0,
                residents,
                rooms: Object.fromEntries(multi.map((r)=>[
                        r.id,
                        {
                            reservation: null,
                            session: null
                        }
                    ])),
                history: []
            }
        };
        return {
            type: 'HouseCareOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                schemaVersion: 1,
                waterRemaining: 80,
                waterUsed: 0,
                residents,
                reservation: null,
                session: null,
                history: []
            }
        };
    }
    const c0 = s.houseCare;
    if (!c0) throw new WorldError('CARE_NOT_OPEN', 'Care not initialized');
    if (c0.schemaVersion === 2) return prepareCareV2(s, c0, a);
    const c = c0;
    if (a.type === 'CARE_RESERVE') {
        if (!keys(a, [
            'type',
            'actorId',
            'kind'
        ]) || !Object.hasOwn(durations, a.kind) || !s.people[a.actorId]) raise('CARE_BAD_ACTION');
        if (c.session || c.reservation) raise('CARE_BATH_OCCUPIED');
        if (c.waterRemaining < waterUse[a.kind]) raise('CARE_WATER_EMPTY');
        if (!s.localSpace?.positions[a.actorId]?.tile || s.localSpace.positions[a.actorId].goal || s.scheduler.agents[a.actorId]?.transit || s.scheduler.agents[a.actorId]?.activity !== 'WAIT') raise('CARE_PERSON_UNAVAILABLE');
        const room = bathroom(s);
        if (Object.entries(s.localSpace.positions).some(([id, p])=>id !== a.actorId && p.tile && inside(room, p.tile))) raise('CARE_BATH_OCCUPIED');
        return {
            type: 'HouseCareReservedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: a.kind,
                requestedAt: s.simMinute
            }
        };
    }
    if (a.type === 'CARE_REVIEW') {
        const reservation = c.reservation;
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !reservation || s.simMinute < reservation.requestedAt + 120) throw new WorldError('CARE_REVIEW_UNAVAILABLE', 'Reservation not expired');
        return {
            type: 'HouseCareReservationExpiredV1',
            actorId: null,
            affectedIds: [
                reservation.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: reservation.personId,
                kind: reservation.kind,
                at: s.simMinute,
                minutes: 0
            }
        };
    }
    if (a.type === 'CARE_START') {
        if (!keys(a, [
            'type',
            'actorId',
            'kind'
        ]) || !Object.hasOwn(durations, a.kind) || !s.people[a.actorId]) raise('CARE_BAD_ACTION');
        if (c.session || c.reservation && (c.reservation.personId !== a.actorId || c.reservation.kind !== a.kind)) raise('CARE_BATH_OCCUPIED');
        if (!station(s, a.actorId, a.kind)) raise('CARE_NOT_AT_FIXTURE');
        if (c.waterRemaining < waterUse[a.kind]) raise('CARE_WATER_EMPTY');
        const room = bathroom(s);
        if (Object.entries(s.localSpace.positions).some(([id, p])=>id !== a.actorId && p.tile && inside(room, p.tile))) raise('CARE_BATH_OCCUPIED');
        return {
            type: 'HouseCareStartedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: a.kind,
                startedAt: s.simMinute
            }
        };
    }
    if (a.type === 'CARE_CANCEL' && !c.session && c.reservation) {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== c.reservation.personId) raise('CARE_NOT_OWNER');
        return {
            type: 'HouseCareCancelledV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: c.reservation.kind,
                at: s.simMinute,
                minutes: 0
            }
        };
    }
    const session = c.session;
    if (!session) throw new WorldError('CARE_NOT_ACTIVE', 'No active session');
    if (a.type === 'CARE_OBSERVE') {
        if (!keys(a, [
            'type',
            'actorId',
            'personId'
        ]) || a.actorId !== 'world' || a.personId !== session.personId) raise('CARE_BAD_ACTION');
        if (s.simMinute <= session.observedAt) raise('CARE_ALREADY_OBSERVED');
        const present = s.simMinute === session.observedAt + 1 && session.minutes < durations[session.kind] && station(s, session.personId, session.kind);
        return {
            type: present ? 'HouseCareMinuteConfirmedV1' : 'HouseCareInterruptedV1',
            actorId: null,
            affectedIds: [
                session.personId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: session.personId,
                kind: session.kind,
                at: s.simMinute,
                minutes: present ? session.minutes + 1 : session.minutes
            }
        };
    }
    if (a.type === 'CARE_CANCEL') {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== session.personId) raise('CARE_NOT_OWNER');
        return {
            type: 'HouseCareCancelledV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: session.kind,
                at: s.simMinute,
                minutes: session.minutes
            }
        };
    }
    if (a.type === 'CARE_FINISH') {
        if (!keys(a, [
            'type',
            'actorId'
        ]) || a.actorId !== session.personId) raise('CARE_NOT_OWNER');
        if (session.minutes < durations[session.kind] || session.observedAt !== s.simMinute || !station(s, a.actorId, session.kind)) raise('CARE_NOT_COMPLETE');
        if (c.waterRemaining < waterUse[session.kind]) raise('CARE_WATER_EMPTY');
        const old = needs(c.residents[a.actorId], s.simMinute);
        return {
            type: 'HouseCareCompletedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                personId: a.actorId,
                kind: session.kind,
                at: s.simMinute,
                minutes: session.minutes,
                hygieneAfter: session.kind === 'SHOWER' ? Math.max(old.hygiene, SHOWER_RESTORE) : old.hygiene,
                bladderAfter: session.kind === 'TOILET' ? 0 : old.bladder,
                waterConsumed: waterUse[session.kind]
            }
        };
    }
    return raise('CARE_BAD_ACTION');
}
export function applyCareEvent(s, type, p) {
    if (type === 'HouseCareOpenedV1') {
        s.houseCare = clone(p);
        return;
    }
    const c2 = s.houseCare;
    if (c2.schemaVersion === 2) {
        const slot = c2.rooms[p.roomId];
        if (type === 'HouseCareReservedV1') {
            slot.reservation = {
                personId: p.personId,
                kind: p.kind,
                requestedAt: p.requestedAt
            };
            return;
        }
        if (type === 'HouseCareStartedV1') {
            slot.reservation = null;
            slot.session = {
                personId: p.personId,
                kind: p.kind,
                startedAt: p.startedAt,
                observedAt: p.startedAt,
                minutes: 0
            };
            return;
        }
        if (type === 'HouseCareMinuteConfirmedV1') {
            slot.session.minutes = p.minutes;
            slot.session.observedAt = p.at;
            return;
        }
        const x = slot.session ?? slot.reservation;
        if (type === 'HouseCareCompletedV1') {
            const cottage = cottageMember(s, p.personId);
            if (cottage) {
                cottage.water -= p.waterConsumed;
                cottage.used += p.waterConsumed;
            } else {
                c2.waterRemaining -= p.waterConsumed;
                c2.waterUsed += p.waterConsumed;
            }
            c2.residents[p.personId] = {
                hygieneBase: p.hygieneAfter,
                bladderBase: p.bladderAfter,
                atMinute: p.at
            };
        }
        c2.history.push({
            id: `${p.roomId}-${x.personId}-${'startedAt' in x ? x.startedAt : x.requestedAt}-${x.kind}`,
            personId: x.personId,
            kind: x.kind,
            result: type === 'HouseCareCompletedV1' ? 'COMPLETED' : type === 'HouseCareCancelledV1' ? 'CANCELLED' : 'INTERRUPTED',
            minute: p.at,
            minutes: p.minutes
        });
        slot.session = null;
        slot.reservation = null;
        return;
    }
    const c = s.houseCare;
    if (type === 'HouseCareReservedV1') {
        c.reservation = {
            personId: p.personId,
            kind: p.kind,
            requestedAt: p.requestedAt
        };
        return;
    }
    if (type === 'HouseCareStartedV1') {
        c.reservation = null;
        c.session = {
            personId: p.personId,
            kind: p.kind,
            startedAt: p.startedAt,
            observedAt: p.startedAt,
            minutes: 0
        };
        return;
    }
    if (type === 'HouseCareMinuteConfirmedV1') {
        c.session.minutes = p.minutes;
        c.session.observedAt = p.at;
        return;
    }
    const x = c.session ?? c.reservation;
    if (type === 'HouseCareCompletedV1') {
        c.waterRemaining -= p.waterConsumed;
        c.waterUsed += p.waterConsumed;
        c.residents[p.personId] = {
            hygieneBase: p.hygieneAfter,
            bladderBase: p.bladderAfter,
            atMinute: p.at
        };
    }
    c.history.push({
        id: `${x.personId}-${'startedAt' in x ? x.startedAt : x.requestedAt}-${x.kind}`,
        personId: x.personId,
        kind: x.kind,
        result: type === 'HouseCareCompletedV1' ? 'COMPLETED' : type === 'HouseCareCancelledV1' ? 'CANCELLED' : 'INTERRUPTED',
        minute: p.at,
        minutes: p.minutes
    });
    c.session = null;
    c.reservation = null;
}
function validateCareV2(s, c) {
    const rooms = careRooms(s);
    if (!rooms || !keys(c, [
        'schemaVersion',
        'waterRemaining',
        'waterUsed',
        'residents',
        'rooms',
        'history'
    ]) || !val(c.waterRemaining, 0, 80) || !val(c.waterUsed, 0, Number.MAX_SAFE_INTEGER) || c.waterRemaining + c.waterUsed !== 80 + (s.water?.deposited ?? 0) || !keys(c.residents, Object.keys(s.people)) || !keys(c.rooms, rooms.map((r)=>r.id)) || !Array.isArray(c.history)) raise('CARE_STATE_INVALID');
    const holders = new Set();
    for (const [id, slot] of Object.entries(c.rooms)){
        if (!keys(slot, [
            'reservation',
            'session'
        ]) || slot.reservation && slot.session) raise('CARE_RESERVATION_INVALID');
        const x = slot.session ?? slot.reservation;
        if (!x) continue;
        const room = rooms.find((r)=>r.id === id);
        if (!s.people[x.personId] || !room.fixtures[x.kind] || holders.has(x.personId)) raise('CARE_RESERVATION_INVALID');
        holders.add(x.personId);
        if (slot.session && (!val(slot.session.minutes, 0, durations[slot.session.kind]) || slot.session.observedAt - slot.session.startedAt !== slot.session.minutes)) raise('CARE_STATE_INVALID');
    }
    const receipts = new Set();
    let water = 0, cottageWater = 0;
    for (const e of c.history){
        if (receipts.has(e.id) || !isKnownResident(s, e.personId) || !Object.hasOwn(durations, e.kind)) raise('CARE_HISTORY_INVALID');
        receipts.add(e.id);
        if (e.result === 'COMPLETED') {
            if (s.cottage?.residentId === e.personId && e.minute >= s.cottage.foundedAt) cottageWater += waterUse[e.kind];
            else water += waterUse[e.kind];
        }
    }
    if (water !== c.waterUsed || cottageWater !== (s.cottage?.used ?? 0)) raise('CARE_WATER_CONSERVATION');
}
export function validateCare(s) {
    const c0 = s.houseCare;
    if (!c0) return;
    if (c0.schemaVersion === 2) return validateCareV2(s, c0);
    const c = c0;
    if (!bathroom(s) || !keys(c, [
        'schemaVersion',
        'waterRemaining',
        'waterUsed',
        'residents',
        'reservation',
        'session',
        'history'
    ]) || c.schemaVersion !== 1 || !val(c.waterRemaining, 0, 80) || !val(c.waterUsed, 0, Number.MAX_SAFE_INTEGER) || c.waterRemaining + c.waterUsed !== 80 + (s.water?.deposited ?? 0) || !keys(c.residents, Object.keys(s.people)) || !Array.isArray(c.history)) raise('CARE_STATE_INVALID');
    for (const r of Object.values(c.residents))if (!keys(r, [
        'hygieneBase',
        'bladderBase',
        'atMinute'
    ]) || !val(r.hygieneBase, 0, 100) || !val(r.bladderBase, 0, 100) || !val(r.atMinute, 0, s.simMinute)) raise('CARE_STATE_INVALID');
    const reservation = c.reservation;
    if (reservation) {
        if (!keys(reservation, [
            'personId',
            'kind',
            'requestedAt'
        ]) || !s.people[reservation.personId] || !Object.hasOwn(durations, reservation.kind) || !val(reservation.requestedAt, 0, s.simMinute) || !!c.session) raise('CARE_RESERVATION_INVALID');
    }
    const x = c.session;
    if (x) {
        if (!keys(x, [
            'personId',
            'kind',
            'startedAt',
            'observedAt',
            'minutes'
        ]) || !s.people[x.personId] || !Object.hasOwn(durations, x.kind) || !val(x.startedAt, 0, s.simMinute) || !val(x.observedAt, x.startedAt, s.simMinute) || !val(x.minutes, 0, durations[x.kind]) || x.observedAt - x.startedAt !== x.minutes) raise('CARE_STATE_INVALID');
    }
    const receipts = new Set();
    let water = 0;
    for (const e of c.history){
        if (!keys(e, [
            'id',
            'personId',
            'kind',
            'result',
            'minute',
            'minutes'
        ]) || typeof e.id !== 'string' || receipts.has(e.id) || !isKnownResident(s, e.personId) || !Object.hasOwn(durations, e.kind) || ![
            'COMPLETED',
            'CANCELLED',
            'INTERRUPTED'
        ].includes(e.result) || !val(e.minute, 0, s.simMinute) || !val(e.minutes, 0, durations[e.kind])) raise('CARE_HISTORY_INVALID');
        receipts.add(e.id);
        if (e.result === 'COMPLETED') water += waterUse[e.kind];
    }
    if (water !== c.waterUsed) raise('CARE_WATER_CONSERVATION');
}
