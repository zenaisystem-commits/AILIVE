import { COTTAGE_START_CENTS, FOOD_BATCH, cottageHouse } from './domain-cottage-state.js';
export { COTTAGE_START_CENTS, cottageMember, cottageHouse, cottageEscrow } from './domain-cottage-state.js';
import { furnishingSpent } from './domain-furnishing-finance.js';
import { WorldError } from './types.js';
import { cottageFixtures, COTTAGE_BLUEPRINT_ID } from './construction-catalog.js';
import { DELIVERY_MINUTES, UNIT_PRICES_CENTS } from './domain-household-rules.js';
import { evaluateSeasonWeather } from './domain-weather.js';
const RAIN_PER_DAY = 10;
const TANK_CAPACITY = 24;
const empty = ()=>({
        apple: 0,
        bread: 0
    });
const fail = (code)=>{
    throw new WorldError(code, code);
};
const day = (minute)=>Math.floor(minute / 1440);
const natural = (n)=>Number.isSafeInteger(n) && n >= 0;
const REQUEST_TERM = 180;
export function cottageCapital(s) {
    const c = s.cottage;
    if (!c) return 0;
    return c.balanceCents + furnishingSpent(s, 'COTTAGE') + (c.pending ? FOOD_BATCH * UNIT_PRICES_CENTS[c.pending.food] : 0) + c.delivered.apple * UNIT_PRICES_CENTS.apple + c.delivered.bread * UNIT_PRICES_CENTS.bread;
}
export function publishCottage(s, building) {
    if (building.blueprintId !== COTTAGE_BLUEPRINT_ID) return;
    s.cottage = {
        buildingId: building.id,
        residentId: null,
        foundedAt: null,
        balanceCents: 0,
        earnedCents: 0,
        stock: empty(),
        delivered: empty(),
        pending: null,
        water: 0,
        rainDay: day(s.simMinute),
        collected: 0,
        used: 0
    };
    const { care } = cottageFixtures(building);
    s.localSpace.config.houseProfile.careRooms.push(care);
    const ledger = s.houseCare;
    if (ledger.schemaVersion === 2) ledger.rooms[care.id] = {
        reservation: null,
        session: null
    };
}
export function foundCottage(s, residentId) {
    const c = s.cottage;
    c.residentId = residentId;
    c.foundedAt = s.simMinute;
    c.balanceCents = COTTAGE_START_CENTS;
    s.household.balanceCents -= COTTAGE_START_CENTS;
}
export function prepareCottageAction(s, a) {
    const c = s.cottage, h = s.household;
    if (!c || !h) throw new WorldError('COTTAGE_UNAVAILABLE', 'No completed cottage');
    const canOrder = (food)=>[
            'bread',
            'apple'
        ].includes(food) && !!c.residentId && !c.pending && c.stock[food] <= 2 && h.marketAvailable[food] >= FOOD_BATCH && c.balanceCents >= FOOD_BATCH * UNIT_PRICES_CENTS[food];
    if (a.type === 'COTTAGE_REQUEST') {
        if (s.founderAuthority?.ruleVersion !== 2 || Object.keys(a).length !== 3 || c.residentId !== a.actorId || !s.localSpace?.positions[a.actorId]?.tile || !canOrder(a.food) || c.request && c.request.expiresAt > s.simMinute) fail('COTTAGE_REQUEST_DENIED');
        const request = {
            id: `cottage-request-${s.version + 1}`,
            residentId: a.actorId,
            food: a.food,
            costCents: FOOD_BATCH * UNIT_PRICES_CENTS[a.food],
            expiresAt: s.simMinute + REQUEST_TERM
        };
        return {
            type: 'CottageProcurementRequestedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                request
            }
        };
    }
    if (a.type === 'COTTAGE_REQUEST_CANCEL' || a.type === 'COTTAGE_REQUEST_APPROVE') {
        const r = c.request;
        if (s.founderAuthority?.ruleVersion !== 2 || Object.keys(a).length !== 3 || !r || r.id !== a.requestId || r.residentId !== c.residentId) fail('COTTAGE_REQUEST_DENIED');
        if (a.type === 'COTTAGE_REQUEST_CANCEL') {
            if (a.actorId !== r.residentId) fail('COTTAGE_REQUEST_DENIED');
            return {
                type: 'CottageProcurementCancelledV1',
                actorId: a.actorId,
                affectedIds: [
                    a.actorId
                ],
                visibility: 'PUBLIC',
                payload: {
                    requestId: a.requestId
                }
            };
        }
        if (!s.founderAuthority.founderIds.includes(a.actorId) || a.actorId === r.residentId || (s.founderAuthority.mandates[a.actorId]?.PROCUREMENT ?? -1) <= s.simMinute || !s.localSpace?.positions[a.actorId]?.tile || r.expiresAt <= s.simMinute || !canOrder(r.food) || r.costCents !== FOOD_BATCH * UNIT_PRICES_CENTS[r.food]) fail('COTTAGE_REQUEST_DENIED');
        return {
            type: 'CottageProcurementApprovedV1',
            actorId: a.actorId,
            affectedIds: [
                r.residentId,
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                requestId: r.id,
                food: r.food,
                orderedAt: s.simMinute,
                costCents: r.costCents
            }
        };
    }
    if (a.type === 'COTTAGE_ORDER') {
        if (Object.keys(a).length !== 3 || ![
            'bread',
            'apple'
        ].includes(a.food) || c.residentId !== a.actorId || !s.localSpace?.positions[a.actorId]?.tile || c.pending || c.stock[a.food] > 2 || h.marketAvailable[a.food] < FOOD_BATCH || c.balanceCents < FOOD_BATCH * UNIT_PRICES_CENTS[a.food]) fail('COTTAGE_ORDER_DENIED');
        return {
            type: 'CottageFoodOrderedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                food: a.food,
                orderedAt: s.simMinute
            }
        };
    }
    if (Object.keys(a).length !== 2 || a.actorId !== 'world') fail('COTTAGE_CONTROL_DENIED');
    if (a.type === 'COTTAGE_DELIVER') {
        const p = c.pending;
        if (!p || s.simMinute < p.orderedAt + DELIVERY_MINUTES) throw new WorldError('COTTAGE_DELIVERY_NOT_DUE', 'Delivery is still pending');
        return {
            type: 'CottageFoodDeliveredV1',
            actorId: null,
            affectedIds: [
                c.residentId
            ],
            visibility: 'PUBLIC',
            payload: {
                food: p.food,
                quantity: FOOD_BATCH
            }
        };
    }
    const cycle = day(s.simMinute);
    if (cycle <= c.rainDay) fail('COTTAGE_RAIN_NOT_DUE');
    let perDay = RAIN_PER_DAY;
    if (s.water?.weatherRuleVersion === 1) {
        const wx = evaluateSeasonWeather(s.simMinute, {
            seed: s.personalities.generationSeed
        });
        perDay = wx.weather === 'STORM' ? RAIN_PER_DAY + 5 : wx.weather === 'RAIN' ? RAIN_PER_DAY + 3 : wx.season === 'SUMMER' && wx.weather === 'CLEAR' ? 4 : RAIN_PER_DAY;
    }
    return {
        type: 'CottageWaterCollectedV1',
        actorId: null,
        affectedIds: [],
        visibility: 'PUBLIC',
        payload: {
            cycle,
            quantity: Math.min(TANK_CAPACITY - c.water, (cycle - c.rainDay) * perDay)
        }
    };
}
export function applyCottageAction(s, type, p) {
    const c = s.cottage, h = s.household;
    if (type === 'CottageProcurementRequestedV1') {
        c.request = {
            ...p.request
        };
    } else if (type === 'CottageProcurementCancelledV1') {
        delete c.request;
    } else if (type === 'CottageWaterCollectedV1') {
        c.water += p.quantity;
        c.collected += p.quantity;
        c.rainDay = p.cycle;
    } else if (type === 'CottageFoodOrderedV1' || type === 'CottageProcurementApprovedV1') {
        delete c.request;
        const food = p.food;
        c.pending = {
            food,
            orderedAt: p.orderedAt
        };
        c.balanceCents -= FOOD_BATCH * UNIT_PRICES_CENTS[food];
        h.marketAvailable[food] -= FOOD_BATCH;
    } else {
        const food = p.food;
        c.stock[food] += p.quantity;
        c.delivered[food] += p.quantity;
        c.pending = null;
    }
}
export function validateCottage(s) {
    const c = s.cottage;
    if (!c) return;
    const b = cottageHouse(s);
    if (Object.keys(c).filter((k)=>k !== 'request').sort().join('|') !== 'balanceCents|buildingId|collected|delivered|earnedCents|foundedAt|pending|rainDay|residentId|stock|used|water' || !b || b.blueprintId !== COTTAGE_BLUEPRINT_ID || !s.household || !natural(c.water) || c.water > TANK_CAPACITY || !natural(c.collected) || !natural(c.used) || c.water + c.used !== c.collected || !natural(c.rainDay) || c.rainDay < day(b.builtAt) || c.rainDay > day(s.simMinute) || c.collected > (c.rainDay - day(b.builtAt)) * (s.water?.weatherRuleVersion === 1 ? RAIN_PER_DAY + 5 : RAIN_PER_DAY) || !natural(c.balanceCents) || !natural(c.earnedCents) || cottageCapital(s) !== (c.residentId ? COTTAGE_START_CENTS + c.earnedCents : 0) || (c.residentId === null ? c.foundedAt !== null || c.pending !== null : !s.people[c.residentId] || c.foundedAt === null || c.foundedAt < b.builtAt || c.foundedAt > s.simMinute || !s.residentialHousing?.offers.some((o)=>o.status === 'OCCUPIED' && o.contactId === c.residentId && o.unit.buildingId === c.buildingId && o.answer?.at === c.foundedAt)) || c.request !== undefined && (!c.request || s.founderAuthority?.ruleVersion !== 2 || c.pending || !c.residentId || Object.keys(c.request).length !== 5 || c.request.residentId !== c.residentId || !/^cottage-request-[1-9][0-9]*$/.test(c.request.id) || ![
        'bread',
        'apple'
    ].includes(c.request.food) || c.request.costCents !== FOOD_BATCH * UNIT_PRICES_CENTS[c.request.food] || !natural(c.request.expiresAt) || c.request.expiresAt > s.simMinute + REQUEST_TERM) || c.pending && (![
        'bread',
        'apple'
    ].includes(c.pending.food) || !natural(c.pending.orderedAt) || c.pending.orderedAt < c.foundedAt || c.pending.orderedAt > s.simMinute) || [
        'bread',
        'apple'
    ].some((f)=>!natural(c.stock[f]) || !natural(c.delivered[f]) || c.delivered[f] % FOOD_BATCH !== 0 || c.stock[f] > Math.min(c.delivered[f], FOOD_BATCH + 2))) fail('COTTAGE_STATE_INVALID');
}
