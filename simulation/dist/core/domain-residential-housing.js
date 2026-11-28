import { isKnownResident } from './domain-emigration.js';
import { WorldError } from './types.js';
import { blueprintById, COTTAGE_BLUEPRINT_ID, cottageFixtures } from './construction-catalog.js';
import { cottageHouse, COTTAGE_START_CENTS } from './domain-cottage-state.js';
import { leadershipStyle } from './domain-governance.js';
import { UNIT_PRICES_CENTS } from './domain-household-rules.js';
const HOUSE_UNIT = Object.freeze({
    buildingId: 'main-dwelling',
    roomId: 'room-vacant',
    bedId: 'vacant-bed',
    doorId: 'vacant-door'
});
export const P07_ROOM_SITE = Object.freeze({
    unit: HOUSE_UNIT,
    room: Object.freeze({
        x: 25,
        y: 3,
        w: 10,
        h: 10
    }),
    door: Object.freeze({
        x: 34,
        y: 9
    }),
    bed: Object.freeze({
        x: 28,
        y: 6
    }),
    wardrobe: Object.freeze({
        x: 31,
        y: 4
    })
});
export const ROOM_REPLY_DELAY = 30;
const fault = (code)=>{
    throw new WorldError(code, code);
};
const exact = (v, k)=>Object.keys(v).sort().join('|') === k.sort().join('|');
export function eligibleHousingUnits(s) {
    const c = s.localSpace?.config;
    const { room, door } = P07_ROOM_SITE;
    if (c?.schemaVersion !== 9 || !String(c.houseProfile?.layoutRevision ?? '').endsWith('_P07') || !c.doors.some((d)=>d.id === HOUSE_UNIT.doorId && d.x === door.x && d.y === door.y) || !c.zones.some((z)=>z.contextId === 'home' && room.x >= z.x && room.x + room.w <= z.x + z.w && room.y >= z.y && room.y + room.h <= z.y + z.h) || c.blocked.some((t)=>t.x === door.x - 1 && t.y === door.y)) return [];
    const building = cottageHouse(s);
    return [
        {
            ...HOUSE_UNIT
        },
        ...building?.doorId ? [
            cottageFixtures(building).unit
        ] : []
    ];
}
export function housingSite(s, unit) {
    if (unit.buildingId === HOUSE_UNIT.buildingId) return {
        ...P07_ROOM_SITE,
        contextId: 'home'
    };
    const building = cottageHouse(s);
    if (!building || building.id !== unit.buildingId) return null;
    return {
        ...cottageFixtures(building),
        room: building.footprint,
        door: building.doorTile,
        contextId: 'park'
    };
}
export const liveHousingOffers = (s)=>(s.residentialHousing?.offers ?? []).filter((o)=>o.status === 'HELD' && s.simMinute < o.expiresAt);
export const occupiedHousing = (s)=>(s.residentialHousing?.offers ?? []).filter((o)=>o.status === 'OCCUPIED');
export function supportedHousingProspects(s, { renewAfterDecline = false } = {}) {
    return (s.residencyProspects?.items ?? []).filter((p)=>{
        if (p.status !== 'SUPPORTED' || Object.hasOwn(s.people, p.contactId)) return false;
        const lastDecline = renewAfterDecline ? s.residentialHousing?.offers.filter((o)=>o.prospectId === p.id && o.status === 'DECLINED').at(-1) : null;
        const declinedAt = lastDecline?.answer?.at ?? -1;
        return s.externalVisits?.visits.some((v)=>v.contactId === p.contactId && v.metAt !== null && v.metAt > declinedAt && s.simMinute - v.metAt <= 3 * 1440);
    });
}
export function needsCottage(s, prospectId) {
    if (s.cottage || !s.water || !s.household || s.life?.schemaVersion !== 2 || s.localSpace?.config.schemaVersion !== 9) return false;
    const units = eligibleHousingUnits(s), occupied = occupiedHousing(s);
    return units.length > 0 && units.every((unit)=>occupied.some((o)=>o.unit.bedId === unit.bedId)) && supportedHousingProspects(s, {
        renewAfterDecline: prospectId !== undefined
    }).some((p)=>prospectId === undefined || p.id === prospectId);
}
export function housingBuildFinance(s) {
    const costCents = blueprintById(COTTAGE_BLUEPRINT_ID).costCents + COTTAGE_START_CENTS;
    const reserveCents = UNIT_PRICES_CENTS.bread * Object.keys(s.people).length * (leadershipStyle(s) === 'SUPPLY' ? 3 : 2);
    return {
        costCents,
        reserveCents,
        balanceCents: s.household?.balanceCents ?? 0
    };
}
export function canFundHousingBuild(s) {
    const { costCents, reserveCents, balanceCents } = housingBuildFinance(s);
    return balanceCents >= costCents + reserveCents;
}
export function prepareResidentialHousing(s, a) {
    if (!s.life || !s.scheduler.enabled) fault('HOUSING_UNAVAILABLE');
    if (a.type === 'RESIDENCE_ROOM_OFFER') {
        if (!exact(a, [
            'type',
            'actorId',
            'prospectId',
            'buildingId',
            'roomId'
        ])) fault('HOUSING_INVALID_REQUEST');
        const prospect = s.residencyProspects?.items.find((p)=>p.id === a.prospectId);
        if (!prospect || prospect.status !== 'SUPPORTED' || prospect.sponsorId !== a.actorId || !s.people[a.actorId]) fault('HOUSING_CONSENT_REQUIRED');
        const unit = eligibleHousingUnits(s).find((u)=>u.buildingId === a.buildingId && u.roomId === a.roomId);
        if (!unit) fault('HOUSING_UNIT_NOT_VERIFIED');
        const checkedUnit = unit, checkedProspect = prospect;
        if (occupiedHousing(s).some((o)=>o.contactId === checkedProspect.contactId || o.unit.bedId === checkedUnit.bedId)) fault('HOUSING_UNIT_OCCUPIED');
        const declined = s.residentialHousing?.offers.filter((o)=>o.prospectId === a.prospectId && o.status === 'DECLINED').at(-1);
        if (declined && !s.externalVisits?.visits.some((v)=>v.contactId === checkedProspect.contactId && v.metAt !== null && v.metAt > declined.answer.at)) fault('HOUSING_CONTACT_DECLINED');
        if (liveHousingOffers(s).some((o)=>o.unit.buildingId === checkedUnit.buildingId && o.unit.roomId === checkedUnit.roomId || o.prospectId === checkedProspect.id)) fault('HOUSING_ALREADY_HELD');
        if ((s.residentialHousing?.offers.length ?? 0) >= 24) fault('HOUSING_HISTORY_FULL');
        const offerId = `housing-${checkedProspect.id}-${s.simMinute}`;
        if (s.residentialHousing?.offers.some((o)=>o.id === offerId)) fault('HOUSING_ALREADY_HELD');
        const offer = {
            id: offerId,
            prospectId: checkedProspect.id,
            contactId: checkedProspect.contactId,
            unit: checkedUnit,
            offeredBy: a.actorId,
            offeredAt: s.simMinute,
            expiresAt: s.simMinute + 1440,
            status: 'HELD',
            releasedAt: null
        };
        return {
            type: 'ResidentialRoomOfferedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                offer
            }
        };
    }
    if (!exact(a, [
        'type',
        'actorId',
        'offerId'
    ])) fault('HOUSING_INVALID_REQUEST');
    const offer = liveHousingOffers(s).find((o)=>o.id === a.offerId);
    if (!offer || offer.offeredBy !== a.actorId || !s.people[a.actorId]) fault('HOUSING_RELEASE_DENIED');
    return {
        type: 'ResidentialRoomReleasedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            offerId: offer.id,
            releasedAt: s.simMinute
        }
    };
}
export function applyResidentialHousing(s, type, p) {
    s.residentialHousing ??= {
        schemaVersion: 1,
        offers: []
    };
    if (type === 'ResidentialRoomOfferedV1') s.residentialHousing.offers.push(p.offer);
    else {
        const offer = s.residentialHousing.offers.find((o)=>o.id === p.offerId);
        if (!offer) fault('HOUSING_OFFER_NOT_FOUND');
        offer.status = 'RELEASED';
        offer.releasedAt = p.releasedAt;
    }
}
export function validateResidentialHousing(s) {
    const housing = s.residentialHousing;
    if (!housing) return;
    if (housing.schemaVersion !== 1 || !Array.isArray(housing.offers) || housing.offers.length > 24) fault('HOUSING_LEDGER_INVALID');
    const ids = new Set(), reservedBeds = new Set(), heldProspects = new Set();
    for (const o of housing.offers){
        const prospect = s.residencyProspects?.items.find((p)=>p.id === o.prospectId);
        const unit = eligibleHousingUnits(s).find((u)=>u.buildingId === o.unit?.buildingId && u.roomId === o.unit?.roomId);
        const departedAfterOccupied = o.status === 'RELEASED' && !!o.answer && !!s.emigration?.departed?.[o.contactId];
        const answered = o.status === 'DECLINED' || o.status === 'OCCUPIED' || departedAfterOccupied;
        if (!prospect || prospect.status !== 'SUPPORTED' || !unit || !exact(o.unit, [
            'buildingId',
            'roomId',
            'bedId',
            'doorId'
        ]) || !exact(o, [
            'id',
            'prospectId',
            'contactId',
            'unit',
            'offeredBy',
            'offeredAt',
            'expiresAt',
            'status',
            'releasedAt',
            ...answered ? [
                'answer'
            ] : []
        ]) || Object.entries(unit).some(([k, v])=>o.unit[k] !== v) || o.contactId !== prospect.contactId || o.offeredBy !== prospect.sponsorId || !isKnownResident(s, o.offeredBy) || !Number.isSafeInteger(o.offeredAt) || o.offeredAt < prospect.openedAt || o.offeredAt > s.simMinute || o.expiresAt !== o.offeredAt + 1440 || o.id !== `housing-${o.prospectId}-${o.offeredAt}` || ids.has(o.id) || ![
            'HELD',
            'RELEASED',
            'DECLINED',
            'OCCUPIED'
        ].includes(o.status) || (o.status === 'RELEASED' ? !Number.isSafeInteger(o.releasedAt) || o.releasedAt < o.offeredAt || o.releasedAt > s.simMinute : o.releasedAt !== null) || answered && (!o.answer || !exact(o.answer, [
            'at',
            'reason'
        ]) || !Number.isSafeInteger(o.answer.at) || o.answer.at < o.offeredAt + ROOM_REPLY_DELAY || o.answer.at >= o.expiresAt || o.answer.at > s.simMinute || o.answer.reason !== (o.status === 'OCCUPIED' || departedAfterOccupied ? 'FAMILIAR_CONTACT_AND_PRIVATE_ROOM' : 'NEEDS_MORE_CONTACT'))) fault('HOUSING_LEDGER_INVALID');
        ids.add(o.id);
        if (o.status === 'OCCUPIED' || o.status === 'HELD' && s.simMinute < o.expiresAt) {
            if (reservedBeds.has(unit.bedId) || heldProspects.has(o.prospectId)) fault('HOUSING_DOUBLE_BOOKING');
            reservedBeds.add(unit.bedId);
            heldProspects.add(o.prospectId);
        }
        if (o.status === 'OCCUPIED') {
            const local = s.localSpace?.config;
            if (s.people[o.contactId]?.name !== prospect.name || !local?.privateRooms?.some((r)=>r.personId === o.contactId && r.doorId === unit.doorId) || !s.homeRecovery?.routines.some((r)=>r.personId === o.contactId && r.restLandmarkId === unit.bedId)) fault('HOUSING_OCCUPANCY_INVALID');
        }
    }
}
