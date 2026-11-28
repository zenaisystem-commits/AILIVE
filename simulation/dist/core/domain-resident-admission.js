import { WorldError } from './types.js';
import { admissionSupply } from './domain-admission-supply.js';
import { EXTERNAL_CONTACTS, VISITOR_ENTRY_TILE, visitorIsActive } from './domain-external-visits.js';
import { eligibleHousingUnits, housingSite, liveHousingOffers, occupiedHousing, P07_ROOM_SITE, ROOM_REPLY_DELAY } from './domain-residential-housing.js';
import { generateDomainPersonalities } from './portable-personality.js';
import { initialDomainMemory } from './domain-memory.js';
import { initialLocalSpace } from './domain-local-space.js';
import { findTilePath } from './local-navigation.js';
import { newLifeResident } from './domain-life.js';
import { newCareResident } from './domain-house-care.js';
import { propertyProfile } from './domain-property.js';
import { foundCottage } from './domain-cottage.js';
import { COTTAGE_START_CENTS } from './domain-cottage-state.js';
import { minimumDailyBasket } from './domain-admission-supply.js';
import { nominalUtilityWaterPerDay } from './domain-house-care.js';
const ARRIVAL_CONTEXT = 'park';
const tileKey = ({ x, y }) => `${x},${y}`;
const sameTile = (a, b) => a.x === b.x && a.y === b.y;
const inside = (r, p) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
function canAssignRoom(s, offer) {
    const local = s.localSpace;
    const site = housingSite(s, offer.unit);
    if (!site)
        return false;
    const { bed, room, wardrobe } = site;
    const unit = eligibleHousingUnits(s).find(u => u.buildingId === offer.unit.buildingId && u.roomId === offer.unit.roomId);
    if (unit?.bedId !== offer.unit.bedId || occupiedHousing(s).some(o => o.unit.bedId === unit.bedId) ||
        local.config.privateRooms?.some(r => r.doorId === offer.unit.doorId) ||
        local.config.autonomy.landmarks.some(m => m.id === offer.unit.bedId) ||
        (site.contextId === 'home' && !local.config.blocked.some(p => sameTile(p, wardrobe))) ||
        !local.config.zones.some(r => r.contextId === ARRIVAL_CONTEXT && inside(r, VISITOR_ENTRY_TILE)))
        return false;
    // Check the entry and the room before transferring access. A visitor or
    // resident currently on either cannot be displaced by this transaction.
    if (Object.values(local.positions).some(p => p.tile && (inside(room, p.tile) || sameTile(p.tile, VISITOR_ENTRY_TILE)) ||
        p.goal && inside(room, p.goal)) ||
        s.externalVisits?.visits.some(v => v.tile && sameTile(v.tile, VISITOR_ENTRY_TILE)))
        return false;
    const blocked = new Set(local.config.blocked.map(tileKey));
    for (const door of local.config.doors)
        if (door.id !== unit.doorId && !local.doors[door.id])
            blocked.add(tileKey(door));
    for (const r of local.config.privateRooms ?? [])
        for (let y = r.y; y < r.y + r.h; y++)
            for (let x = r.x; x < r.x + r.w; x++)
                blocked.add(tileKey({ x, y }));
    return !!findTilePath({ width: local.config.width, height: local.config.height, blocked }, VISITOR_ENTRY_TILE, bed);
}
function evaluateRoomOffer(s, offer) {
    if (s.simMinute < offer.offeredAt + ROOM_REPLY_DELAY || Object.hasOwn(s.people, offer.contactId))
        return null;
    const care = s.houseCare;
    if (s.life?.schemaVersion !== 2 || care?.schemaVersion !== 2 || !s.property || !s.memory || !s.homeRecovery?.routines.length ||
        !s.localSpace?.config.privateRooms || !s.scheduler.enabled || s.actions || s.officeWork || s.socialVisits || s.worldInteractions)
        return null;
    const prospect = s.residencyProspects?.items.find(p => p.id === offer.prospectId);
    const contact = EXTERNAL_CONTACTS.find(c => c.id === offer.contactId);
    if (!contact || prospect?.status !== 'SUPPORTED' || prospect.contactId !== contact.id ||
        prospect.sponsorId !== offer.offeredBy || prospect.electorate.length !== Object.keys(s.people).length ||
        !prospect.electorate.every(id => Object.hasOwn(s.people, id) && prospect.votes[id] === 'YES'))
        return null;
    const visits = s.externalVisits?.visits.filter(v => v.contactId === contact.id) ?? [];
    if (!visits.some(v => v.id === prospect.visitId && v.answer === 'ACCEPTED' && v.metAt !== null && v.status === 'LEFT') ||
        visits.some(visitorIsActive))
        return null;
    const minute = s.simMinute % 1440;
    if (minute < Math.max(480, contact.availableFrom) || minute >= Math.min(1200, contact.availableUntil))
        return null;
    const { traits } = generateDomainPersonalities([{ id: contact.id }], s.personalities.generationSeed).profiles[0];
    const meetings = visits.filter(v => v.metAt !== null && v.answer === 'ACCEPTED');
    // A wary contact wants more than one encounter before committing to a move.
    // A stale acquaintance can renew their interest through another visit.
    const familiar = meetings.length >= (traits.uncertaintyTolerance < 4 ? 2 : 1) &&
        meetings.some(v => s.simMinute - v.metAt <= 3 * 1440);
    if (!familiar)
        return { offerId: offer.id, contactId: contact.id, answer: { at: s.simMinute, reason: 'NEEDS_MORE_CONTACT' } };
    if (offer.unit.buildingId === P07_ROOM_SITE.unit.buildingId) {
        const supply = admissionSupply(s);
        if (supply?.phase !== 'MEASURED' || supply.blockers.length)
            return null;
    }
    else {
        const c = s.cottage, h = s.household;
        const reserve = h && minimumDailyBasket(Object.keys(s.people).length, h.pricesCents);
        if (!c || c.residentId || c.water < Math.ceil(nominalUtilityWaterPerDay(1)) ||
            !h || !reserve || h.balanceCents < reserve.cents + COTTAGE_START_CENTS)
            return null;
    }
    if (!canAssignRoom(s, offer))
        return null;
    return { offerId: offer.id, contactId: contact.id, answer: { at: s.simMinute, reason: 'FAMILIAR_CONTACT_AND_PRIVATE_ROOM' } };
}
export function roomDecisionDue(s) {
    for (const offer of liveHousingOffers(s)) {
        const decision = evaluateRoomOffer(s, offer);
        if (decision)
            return decision;
    }
    return null;
}
export function prepareRoomDecision(s, a) {
    if (a.actorId !== 'world' || Object.keys(a).sort().join('|') !== 'actorId|offerId|type')
        throw new WorldError('HOUSING_RESPONSE_DENIED', 'A room reply belongs to the outside contact');
    const offer = liveHousingOffers(s).find(o => o.id === a.offerId);
    const decision = offer && evaluateRoomOffer(s, offer);
    if (!offer || !decision)
        throw new WorldError('HOUSING_RESPONSE_NOT_DUE', 'No verified decision is due for this offer');
    const accepted = decision.answer.reason === 'FAMILIAR_CONTACT_AND_PRIVATE_ROOM';
    return { type: accepted ? 'ResidentAdmittedV1' : 'ResidentialRoomDeclinedV1', actorId: null, visibility: 'PUBLIC',
        affectedIds: accepted ? [decision.contactId, offer.offeredBy] : [offer.offeredBy],
        payload: { ...decision, ...(accepted ? { unit: offer.unit, arrival: VISITOR_ENTRY_TILE } : {}) } };
}
/** One reducer invocation installs the person and their dependent registries.
 * The caller adds their normal scheduler tasks before validation and commit. */
export function applyRoomDecision(s, type, p) {
    const offer = s.residentialHousing.offers.find(o => o.id === p.offerId);
    offer.answer = { ...p.answer };
    offer.status = type === 'ResidentAdmittedV1' ? 'OCCUPIED' : 'DECLINED';
    if (offer.status !== 'OCCUPIED')
        return;
    const id = offer.contactId;
    const prospect = s.residencyProspects.items.find(row => row.id === offer.prospectId);
    const person = { id, name: prospect.name, kind: 'NPC', contextId: ARRIVAL_CONTEXT };
    s.people[id] = person;
    s.personalities.profiles.push(generateDomainPersonalities([{ id }], s.personalities.generationSeed).profiles[0]);
    const memory = s.memory;
    const freshMemory = initialDomainMemory(memory.config, [person]);
    memory.byNpc[id] = freshMemory.byNpc[id];
    if (memory.development && freshMemory.development)
        memory.development[id] = freshMemory.development[id];
    const { bed, room, wardrobe, contextId } = housingSite(s, offer.unit);
    if (contextId === 'park')
        foundCottage(s, id);
    const local = s.localSpace, config = local.config;
    const spawn = { personId: id, contextId, ...bed };
    config.spawns.push(spawn);
    config.privateRooms.push({ personId: id, doorId: offer.unit.doorId, ...room });
    config.autonomy.landmarks.push({ id: offer.unit.bedId, contextId, purpose: 'REST', ...bed });
    config.houseProfile.wardrobes[id] = { ...wardrobe };
    local.doors[offer.unit.doorId] = true;
    const freshLocal = initialLocalSpace({ ...config, spawns: [spawn] });
    local.positions[id] = { contextId: ARRIVAL_CONTEXT, tile: { ...VISITOR_ENTRY_TILE }, goal: null };
    if (local.navigationFailures)
        local.navigationFailures[id] = freshLocal.navigationFailures[id];
    local.perceptions[id] = freshLocal.perceptions[id];
    local.moods[id] = freshLocal.moods[id];
    local.socialClaims[id] = freshLocal.socialClaims[id];
    local.locationReports[id] = freshLocal.locationReports[id];
    local.claimReactions[id] = freshLocal.claimReactions[id];
    const { restStartMinute, restEndMinute } = s.homeRecovery.routines[0];
    s.homeRecovery.routines.push({ personId: id, homeContextId: contextId, restLandmarkId: offer.unit.bedId,
        restStartMinute, restEndMinute });
    const property = propertyProfile(s);
    s.property.storages[`wardrobe-${id}`] = property.storages[`wardrobe-${id}`];
    s.property.items[`kit-${id}`] = property.items[`kit-${id}`];
    s.life.residents[id] = newLifeResident(id, s.simMinute);
    s.houseCare.residents[id] = newCareResident(id, s.simMinute);
}
