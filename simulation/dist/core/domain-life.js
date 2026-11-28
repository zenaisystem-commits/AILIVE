import { isKnownResident } from './domain-emigration.js';
import { FOOD_RELIEF } from './domain-food-relief.js';
export { FOOD_RELIEF } from './domain-food-relief.js';
import { clamp, hungerAt } from './domain-life-needs.js';
export { HUNGER_POINT_MINUTES, lifeHunger } from './domain-life-needs.js';
import { cottageMember, cottageHouse } from './domain-cottage-state.js';
import { cottageFixtures } from './construction-catalog.js';
import { applyToolWear, supplyBasketWear } from './domain-tool-state.js';
import { careActivity } from './domain-house-care.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { activeDeliveryDelay } from './domain-household-rules.js';
import { FOOD_POLICY_THRESHOLD_V1 } from './life-policy.js';
import { MARKET_CARGO_DELAY_MINUTES, MARKET_RESTOCK_AT, marketFoodStock, marketOnDuty, marketStallAt } from './local-market-state.js';
export const FOOD_OFFER_TTL_MINUTES = 15;
export const LIFE_ARCHIVE_AT = 384;
export const LIFE_ARCHIVE_BATCH = 256;
export const lifeReceiptCount = (l)=>(l.archived?.count ?? 0) + l.history.length;
const empty = ()=>({
        bread: 0,
        apple: 0
    });
const stock = ()=>({
        bread: 4,
        apple: 4
    });
const fail = (code)=>{
    throw new WorldError(code, code);
};
const record = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const exact = (v, k)=>record(v) && Object.keys(v).length === k.length && Object.keys(v).every((x)=>k.includes(x));
const integer = (v, min, max)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const kind = (v)=>v === 'bread' || v === 'apple';
const id = (v)=>typeof v === 'string' && /^(food|offer)-[A-Za-z0-9_-]{6,72}$/.test(v);
export function newLifeResident(id, minute) {
    let h = 2166136261;
    for (const c of id)h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return {
        hungerBase: 57 + (h >>> 0) % 27,
        atMinute: minute,
        inventory: empty()
    };
}
function pantryFor(s) {
    const c = s.localSpace?.config;
    if (c?.schemaVersion !== 9 || !s.scheduler.enabled) return null;
    const places = c.autonomy?.landmarks ?? [];
    const hp = c.houseProfile?.pantry;
    const house = places.find((p)=>p.id === 'house-pantry' && p.contextId === 'cafe' && (hp ? p.x === hp.x && p.y === hp.y : p.x === 44 && p.y === 8));
    if (house) return {
        profileId: 'house-at-courtyard-pantry-v1',
        id: 'house-fridge',
        contextId: 'cafe',
        x: house.x,
        y: house.y
    };
    const office = places.find((p)=>p.id === 'lounge-kitchen' && p.contextId === 'home' && p.x === 17 && p.y === 8);
    if (office) return {
        profileId: 'architecture-office-pantry-v1',
        id: 'office-fridge',
        contextId: 'home',
        x: office.x,
        y: office.y
    };
    return null;
}
function resident(s, actorId) {
    const r = s.life?.residents[actorId];
    if (!r || s.people[actorId]?.kind !== 'NPC') fail('LIFE_UNKNOWN_PERSON');
    return r;
}
function atTile(s, id) {
    const p = s.localSpace?.positions[id];
    if (!p?.tile || p.goal || s.scheduler.agents[id]?.transit || careActivity(s, id)?.phase === 'IN_USE' || Object.values(s.officeWork?.leases ?? {}).some((l)=>l.personId === id)) fail('LIFE_PERSON_UNAVAILABLE');
    return p.tile;
}
function near(a, b) {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;
}
export function householdFridge(s, id) {
    const c = cottageMember(s, id), building = cottageHouse(s);
    return c && building ? {
        id: `${building.id}-vorrat`,
        contextId: 'park',
        ...cottageFixtures(building).pantry,
        stock: c.stock
    } : s.life.fridge;
}
function atFridge(s, id) {
    const p = atTile(s, id);
    const fridge = householdFridge(s, id);
    if (!near(p, fridge) || s.people[id].contextId !== fridge.contextId) fail('LIFE_NOT_AT_FRIDGE');
}
function pair(s, a, b) {
    if (a === b || !near(atTile(s, a), atTile(s, b))) fail('LIFE_PEOPLE_NOT_TOGETHER');
}
function free(s) {
    if (!s.life) fail('LIFE_NOT_OPEN');
    if (s.life.history.length >= 1024) fail('LIFE_HISTORY_FULL');
}
const receiptExists = (l, receiptId)=>l.history.some((e)=>e.id === receiptId) || !!l.archived?.receiptIds.includes(receiptId);
export const foodAidOfferId = (requestId)=>requestId.replace(/^food-request-/, 'offer-aid-');
export const foodAidRefusalId = (requestId)=>requestId.replace(/^food-request-/, 'food-refusal-');
export const foodAidMealId = (requestId)=>requestId.replace(/^food-request-/, 'food-aid-meal-');
function aidPair(s, a, b) {
    const from = atTile(s, a), to = atTile(s, b);
    if (a === b || s.people[a].contextId !== s.people[b].contextId || !near(from, to)) fail('LIFE_PEOPLE_NOT_TOGETHER');
}
function socialArchiveEvidence(previous, removed, atMinute) {
    const all = [
        ...previous,
        ...removed
    ].filter((e)=>e.kind === 'ACCEPT' || e.kind === 'DECLINE' || e.kind === 'OFFER' && e.minute >= atMinute - 90);
    const byPair = new Map();
    return all.reverse().filter((e)=>{
        if (e.kind === 'OFFER') return e.minute >= atMinute - 90;
        const key = `${e.otherId}:${e.actorId}`, n = byPair.get(key) ?? 0;
        byPair.set(key, n + 1);
        return n < 3;
    }).reverse();
}
function entry(s, r) {
    return {
        type: 'LifeFoodChangedV1',
        actorId: r.actorId,
        affectedIds: [
            r.actorId,
            ...r.otherId ? [
                r.otherId
            ] : []
        ],
        visibility: 'INTERNAL',
        payload: {
            entry: r
        }
    };
}
export function prepareLifeAction(s, a) {
    if (a.type === 'LIFE_OPEN') {
        const pantry = pantryFor(s);
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !pantry) fail('LIFE_UNAVAILABLE');
        if (s.life) fail('LIFE_ALREADY_OPEN');
        const residents = Object.fromEntries(Object.keys(s.people).sort().map((id)=>[
                id,
                newLifeResident(id, s.simMinute)
            ]));
        const hasDepot = !!s.localSpace?.config?.houseProfile?.foodDepot;
        const depot = s.localSpace?.config?.houseProfile?.foodDepot;
        if (hasDepot && (!depot || !exact(depot, [
            'x',
            'y',
            'contextId',
            'opening'
        ]) || !integer(depot.x, 1, 78) || !integer(depot.y, 1, 43) || depot.contextId !== 'park' || !exact(depot.opening, [
            'bread',
            'apple'
        ]) || !integer(depot.opening.bread, 0, 500) || !integer(depot.opening.apple, 0, 500))) fail('LIFE_SUPPLY_CONFIG_INVALID');
        const base = {
            profileId: pantry.profileId,
            fridge: {
                id: pantry.id,
                contextId: pantry.contextId,
                x: pantry.x,
                y: pantry.y,
                stock: stock()
            },
            openingStock: stock(),
            consumed: empty(),
            residents,
            offers: {},
            history: []
        };
        const payload = hasDepot ? {
            ...base,
            schemaVersion: 2,
            supply: {
                schemaVersion: 1,
                depot: {
                    id: 'hof-vorrat',
                    x: depot.x,
                    y: depot.y,
                    contextId: 'park'
                },
                opening: clone(depot.opening),
                remaining: clone(depot.opening),
                delivered: empty(),
                task: null,
                history: []
            }
        } : {
            ...base,
            schemaVersion: 1
        };
        return {
            type: 'LifeOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload
        };
    }
    if (!s.life) fail('LIFE_NOT_OPEN');
    if (a.type === 'LIFE_ARCHIVE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world') fail('LIFE_ARCHIVE_DENIED');
        const l = s.life, supply = l.schemaVersion === 2 ? l.supply : null;
        const pending = Object.values(s.cognition?.intentLedger?.pending ?? {}).filter((e)=>e.kind === 'EAT' || e.kind === 'PANTRY');
        const recentLocal = l.history.findIndex((e)=>e.kind === 'AID_REQUEST' && e.id.startsWith('food-request-local-') && e.minute >= s.simMinute - 15);
        const oldest = Math.min(...pending.map((e)=>e.lifeSeenAt), recentLocal < 0 ? Infinity : (l.archived?.count ?? 0) + recentLocal);
        const foodCount = l.history.length >= LIFE_ARCHIVE_AT ? Math.min(LIFE_ARCHIVE_BATCH, Math.max(0, oldest - (l.archived?.count ?? 0))) : 0;
        const supplyCount = supply && supply.history.length >= LIFE_ARCHIVE_AT ? Math.min(LIFE_ARCHIVE_BATCH, supply.history.length) : 0;
        const offerList = Object.values(l.offers).sort((a, b)=>b.createdAt - a.createdAt || a.id.localeCompare(b.id));
        const protectedOffers = new Set(offerList.filter((o)=>o.status === 'PENDING').map((o)=>o.id));
        for (const personId of Object.keys(l.residents)){
            for (const o of offerList.filter((o)=>o.from === personId || o.to === personId).slice(0, 24))protectedOffers.add(o.id);
        }
        const offerIds = offerList.length > 96 ? offerList.filter((o)=>!protectedOffers.has(o.id)).map((o)=>o.id) : [];
        if (!foodCount && !supplyCount && !offerIds.length) fail('LIFE_ARCHIVE_NOT_READY');
        return {
            type: 'LifeHistoryArchivedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                foodCount,
                supplyCount,
                offerIds
            }
        };
    }
    free(s);
    if (a.type.startsWith('LIFE_SUPPLY_')) {
        const l = s.life;
        if (l?.schemaVersion !== 2 || !s.localSpace?.config?.houseProfile?.foodDepot) fail('LIFE_SUPPLY_UNAVAILABLE');
        const supply = l.supply, task = supply.task;
        if (!s.people[a.actorId] || s.people[a.actorId].kind !== 'NPC') fail('LIFE_UNKNOWN_PERSON');
        const receipt = {
            id: `food-supply-${s.version + 1}`,
            kind: 'ASSIGNED',
            actorId: a.actorId,
            food: task?.food ?? 'bread',
            quantity: 0,
            minute: s.simMinute
        };
        if (a.type === 'LIFE_SUPPLY_ASSIGN') {
            const market = typeof a.marketId === 'string' ? marketStallAt(s, a.marketId) : null;
            if (!exact(a, [
                'type',
                'actorId',
                'food',
                ...a.marketId === undefined ? [] : [
                    'marketId'
                ]
            ]) || !kind(a.food) || task || supply.remaining[a.food] < 1 || s.water?.task?.actorId === a.actorId || careActivity(s, a.actorId) || marketOnDuty(s.localMarket, a.actorId, s.simMinute) || (a.marketId === undefined ? l.fridge.stock[a.food] > 3 : !market || market.stall.stock[a.food] > MARKET_RESTOCK_AT || l.fridge.stock[a.food] <= 3)) fail('LIFE_SUPPLY_NOT_NEEDED');
            atTile(s, a.actorId);
            receipt.food = a.food;
            if (a.marketId !== undefined) receipt.marketId = a.marketId;
        } else {
            const basketId = a.type === 'LIFE_SUPPLY_PICKUP' ? a.basketId : undefined;
            const toFridge = a.type === 'LIFE_SUPPLY_DEPOSIT' && a.toFridge === true;
            if (!exact(a, [
                'type',
                'actorId',
                ...toFridge ? [
                    'toFridge'
                ] : [],
                ...basketId !== undefined ? [
                    'basketId'
                ] : []
            ]) || !task || task.actorId !== a.actorId) fail('LIFE_SUPPLY_NOT_ASSIGNED');
            const current = task;
            receipt.food = current.food;
            const market = current.marketId === undefined ? null : marketStallAt(s, current.marketId);
            if (a.type === 'LIFE_SUPPLY_PICKUP') {
                if (current.phase !== 'COLLECT' || s.people[a.actorId].contextId !== supply.depot.contextId || !near(atTile(s, a.actorId), supply.depot) || supply.remaining[current.food] < 1) fail('LIFE_SUPPLY_NOT_AT_DEPOT');
                receipt.kind = 'PICKED_UP';
                receipt.quantity = Math.min(4, supply.remaining[current.food]);
                if (basketId !== undefined) {
                    if (s.localSpace?.config.autonomy?.basketSupply !== 1 || current.marketId !== undefined || cottageMember(s, a.actorId) || typeof basketId !== 'string' || !supplyBasketWear(s, a.actorId, basketId)) fail('LIFE_SUPPLY_BASKET_UNAVAILABLE');
                    receipt.quantity = Math.min(8, supply.remaining[current.food], 40 - l.fridge.stock[current.food]);
                    if (receipt.quantity <= 4) fail('LIFE_SUPPLY_BASKET_NO_GAIN');
                    receipt.basketId = basketId;
                }
                if (market && l.fridge.stock[current.food] > 3) {
                    receipt.marketId = current.marketId;
                    receipt.quantity = Math.min(receipt.quantity, market.site.stockCapacity - market.stall.stock[current.food]);
                }
            } else if (a.type === 'LIFE_SUPPLY_DEPOSIT') {
                if (current.phase !== 'DELIVER' || current.pickedAt === null || s.simMinute <= current.pickedAt || toFridge && (!market || l.fridge.stock[current.food] > 3 && s.simMinute - current.pickedAt < MARKET_CARGO_DELAY_MINUTES)) return fail('LIFE_SUPPLY_INVALID_DELIVERY');
                if (market && !toFridge) {
                    const tile = atTile(s, a.actorId), { delivery, contextId, stockCapacity } = market.site;
                    if (s.people[a.actorId].contextId !== contextId || tile.x !== delivery.x || tile.y !== delivery.y || market.stall.stock[current.food] + current.quantity > stockCapacity) fail('LIFE_SUPPLY_NOT_AT_MARKET');
                    receipt.marketId = current.marketId;
                } else {
                    if (l.fridge.stock[current.food] + current.quantity > 40) fail('LIFE_SUPPLY_INVALID_DELIVERY');
                    if (current.basketId !== undefined) {
                        if (s.people[a.actorId].contextId !== l.fridge.contextId || !near(atTile(s, a.actorId), l.fridge)) fail('LIFE_NOT_AT_FRIDGE');
                    } else atFridge(s, a.actorId);
                }
                receipt.kind = 'DELIVERED';
                receipt.quantity = current.quantity;
                if (current.basketId !== undefined) receipt.basketId = current.basketId;
            } else if (a.type === 'LIFE_SUPPLY_RELEASE') {
                if (current.phase !== 'COLLECT' || s.simMinute - current.startedAt < 120) fail('LIFE_SUPPLY_RELEASE_NOT_DUE');
                receipt.kind = 'RELEASED';
                if (current.marketId !== undefined) receipt.marketId = current.marketId;
            } else fail('LIFE_SUPPLY_INVALID_ACTION');
        }
        return {
            type: 'LifeSupplyChangedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: receipt.kind === 'DELIVERED' && receipt.marketId ? 'PUBLIC' : 'INTERNAL',
            payload: {
                action: clone(a),
                entry: receipt
            }
        };
    }
    if (a.type === 'LIFE_TAKE') {
        if (!exact(a, [
            'type',
            'actorId',
            'food',
            'receiptId'
        ]) || !kind(a.food) || !id(a.receiptId) || !a.receiptId.startsWith('food-')) fail('LIFE_INVALID_ACTION');
        const r = resident(s, a.actorId);
        atFridge(s, a.actorId);
        if (householdFridge(s, a.actorId).stock[a.food] < 1) fail('LIFE_FOOD_EMPTY');
        if (r.inventory.bread + r.inventory.apple >= 4) fail('LIFE_INVENTORY_FULL');
        if (receiptExists(s.life, a.receiptId)) fail('LIFE_RECEIPT_EXISTS');
        return entry(s, {
            id: a.receiptId,
            kind: 'TAKE',
            actorId: a.actorId,
            otherId: null,
            food: a.food,
            minute: s.simMinute,
            hungerAfter: null
        });
    }
    if (a.type === 'LIFE_EAT') {
        if (!exact(a, [
            'type',
            'actorId',
            'food',
            'receiptId'
        ]) || !kind(a.food) || !id(a.receiptId) || !a.receiptId.startsWith('food-')) fail('LIFE_INVALID_ACTION');
        const r = resident(s, a.actorId);
        atTile(s, a.actorId);
        if (r.inventory[a.food] < 1) fail('LIFE_NOT_OWNED');
        if (receiptExists(s.life, a.receiptId)) fail('LIFE_RECEIPT_EXISTS');
        return entry(s, {
            id: a.receiptId,
            kind: 'EAT',
            actorId: a.actorId,
            otherId: null,
            food: a.food,
            minute: s.simMinute,
            hungerAfter: clamp(hungerAt(r, s.simMinute) - FOOD_RELIEF[a.food])
        });
    }
    if (a.type === 'LIFE_AID_REQUEST_LOCAL' || a.type === 'LIFE_AID_ANSWER_LOCAL') {
        const life = s.life;
        if (life.profileId !== 'house-at-courtyard-pantry-v1') return fail('LIFE_AID_UNAVAILABLE');
        if (a.type === 'LIFE_AID_REQUEST_LOCAL') {
            if (!exact(a, [
                'type',
                'actorId',
                'helperId',
                'food'
            ]) || !kind(a.food)) fail('LIFE_INVALID_ACTION');
            const requester = resident(s, a.actorId);
            resident(s, a.helperId);
            aidPair(s, a.actorId, a.helperId);
            if (hungerAt(requester, s.simMinute) < FOOD_POLICY_THRESHOLD_V1 || requester.inventory.bread + requester.inventory.apple > 0 || life.history.some((e)=>e.kind === 'AID_REQUEST' && e.actorId === a.actorId && e.minute >= s.simMinute - 15) || Object.values(life.offers).some((o)=>o.to === a.actorId && o.status === 'PENDING' && (o.expiresAt === undefined || s.simMinute < o.expiresAt))) fail('LIFE_AID_UNAVAILABLE');
            const requestId = `food-request-local-${s.version + 1}`;
            if (receiptExists(life, requestId) || receiptExists(life, foodAidOfferId(requestId)) || receiptExists(life, foodAidRefusalId(requestId))) fail('LIFE_AID_UNAVAILABLE');
            const request = {
                id: requestId,
                kind: 'AID_REQUEST',
                actorId: a.actorId,
                otherId: a.helperId,
                food: a.food,
                minute: s.simMinute,
                hungerAfter: null
            };
            return {
                ...entry(s, request),
                type: 'LifeFoodAidChangedV1',
                payload: {
                    action: clone(a),
                    entry: request
                }
            };
        }
        if (!exact(a, [
            'type',
            'actorId',
            'requestId',
            'response'
        ]) || ![
            'OFFER',
            'DECLINE'
        ].includes(a.response)) fail('LIFE_INVALID_ACTION');
        const request = life.history.find((e)=>e.kind === 'AID_REQUEST' && e.id === a.requestId && e.id.startsWith('food-request-local-'));
        if (!request || request.otherId !== a.actorId || s.simMinute >= request.minute + 10 || receiptExists(life, foodAidOfferId(a.requestId)) || receiptExists(life, foodAidRefusalId(a.requestId))) return fail('LIFE_AID_REQUEST_NOT_OPEN');
        aidPair(s, a.actorId, request.actorId);
        if (a.response === 'DECLINE') {
            const result = entry(s, {
                id: foodAidRefusalId(request.id),
                kind: 'AID_REFUSED',
                actorId: a.actorId,
                otherId: request.actorId,
                food: request.food,
                minute: s.simMinute,
                hungerAfter: null
            });
            return {
                ...result,
                type: 'LifeFoodAidChangedV1',
                payload: {
                    ...result.payload,
                    action: clone(a)
                }
            };
        }
        const giver = resident(s, a.actorId), receiver = resident(s, request.actorId), offerId = foodAidOfferId(request.id);
        if (giver.inventory[request.food] < 1) fail('LIFE_NOT_OWNED');
        if (receiver.inventory.bread + receiver.inventory.apple > 0 || hungerAt(receiver, s.simMinute) < FOOD_POLICY_THRESHOLD_V1) fail('LIFE_AID_UNAVAILABLE');
        if (Object.keys(life.offers).length >= 128) fail('LIFE_OFFERS_FULL');
        if (Object.values(life.offers).some((o)=>o.status === 'PENDING' && (o.from === a.actorId || o.to === request.actorId))) fail('LIFE_AID_UNAVAILABLE');
        const result = entry(s, {
            id: offerId,
            kind: 'OFFER',
            actorId: a.actorId,
            otherId: request.actorId,
            food: request.food,
            minute: s.simMinute,
            hungerAfter: null
        });
        return {
            ...result,
            type: 'LifeFoodOfferChangedV2',
            payload: {
                ...result.payload,
                action: clone(a)
            }
        };
    }
    if (a.type === 'LIFE_AID_REQUEST' || a.type === 'LIFE_AID_ANSWER' || a.type === 'LIFE_AID_RECEIVE') {
        const delay = activeDeliveryDelay(s.household);
        if (!delay || s.simMinute >= delay.deliverAfter) return fail('LIFE_AID_UNAVAILABLE');
        const life = s.life;
        if (a.type === 'LIFE_AID_REQUEST') {
            if (!exact(a, [
                'type',
                'actorId',
                'helperId',
                'food'
            ]) || !kind(a.food)) fail('LIFE_INVALID_ACTION');
            const requester = resident(s, a.actorId);
            resident(s, a.helperId);
            aidPair(s, a.actorId, a.helperId);
            if (hungerAt(requester, s.simMinute) < FOOD_POLICY_THRESHOLD_V1 || requester.inventory.bread + requester.inventory.apple > 0 || life.history.some((e)=>e.kind === 'AID_REQUEST' && e.actorId === a.actorId && e.minute >= s.simMinute - 15)) fail('LIFE_AID_UNAVAILABLE');
            const request = {
                id: `food-request-${s.version + 1}`,
                kind: 'AID_REQUEST',
                actorId: a.actorId,
                otherId: a.helperId,
                food: a.food,
                minute: s.simMinute,
                hungerAfter: null
            };
            return {
                ...entry(s, request),
                type: 'LifeFoodAidChangedV1',
                payload: {
                    action: clone(a),
                    entry: request
                }
            };
        }
        if (!exact(a, [
            'type',
            'actorId',
            'requestId',
            'response'
        ])) fail('LIFE_INVALID_ACTION');
        const request = life.history.find((e)=>e.kind === 'AID_REQUEST' && e.id === a.requestId && !e.id.startsWith('food-request-local-'));
        if (a.type === 'LIFE_AID_RECEIVE') {
            const offerId = foodAidOfferId(a.requestId), offer = life.offers[offerId];
            if (!request || request.actorId !== a.actorId || !request.otherId || request.minute < s.simMinute - 10 || !offer || offer.from !== request.otherId || offer.to !== a.actorId || offer.kind !== request.food) return fail('LIFE_AID_REQUEST_NOT_OPEN');
            aidPair(s, a.actorId, offer.from);
            const outcome = prepareLifeAction(s, {
                type: 'LIFE_RESPOND',
                actorId: a.actorId,
                offerId,
                response: a.response
            });
            return {
                ...outcome,
                type: 'LifeFoodAidChangedV1',
                payload: {
                    ...outcome.payload,
                    action: clone(a)
                }
            };
        }
        if (![
            'OFFER',
            'DECLINE'
        ].includes(a.response)) fail('LIFE_INVALID_ACTION');
        if (!request || request.otherId !== a.actorId || request.minute < s.simMinute - 10 || receiptExists(life, foodAidOfferId(a.requestId)) || receiptExists(life, foodAidRefusalId(a.requestId))) return fail('LIFE_AID_REQUEST_NOT_OPEN');
        aidPair(s, a.actorId, request.actorId);
        const outcome = a.response === 'OFFER' ? prepareLifeAction(s, {
            type: 'LIFE_OFFER',
            actorId: a.actorId,
            recipientId: request.actorId,
            food: request.food,
            offerId: foodAidOfferId(request.id)
        }) : entry(s, {
            id: foodAidRefusalId(request.id),
            kind: 'AID_REFUSED',
            actorId: a.actorId,
            otherId: request.actorId,
            food: request.food,
            minute: s.simMinute,
            hungerAfter: null
        });
        return {
            ...outcome,
            type: 'LifeFoodAidChangedV1',
            payload: {
                ...outcome.payload,
                action: clone(a)
            }
        };
    }
    if (a.type === 'LIFE_OFFER' || a.type === 'LIFE_OFFER_TIMED') {
        if (!exact(a, [
            'type',
            'actorId',
            'recipientId',
            'food',
            'offerId'
        ]) || !kind(a.food) || !id(a.offerId) || !a.offerId.startsWith('offer-')) fail('LIFE_INVALID_ACTION');
        const r = resident(s, a.actorId);
        resident(s, a.recipientId);
        if (a.offerId.startsWith('offer-aid-local-') && receiptExists(s.life, a.offerId.replace(/^offer-aid-/, 'food-request-'))) fail('LIFE_INVALID_ACTION');
        if (a.type === 'LIFE_OFFER_TIMED') {
            if (a.offerId.startsWith('offer-aid-')) fail('LIFE_INVALID_ACTION');
            aidPair(s, a.actorId, a.recipientId);
        } else pair(s, a.actorId, a.recipientId);
        if (r.inventory[a.food] < 1) fail('LIFE_NOT_OWNED');
        if (Object.hasOwn(s.life.offers, a.offerId) || receiptExists(s.life, a.offerId)) fail('LIFE_OFFER_EXISTS');
        if (Object.keys(s.life.offers).length >= 128) fail('LIFE_OFFERS_FULL');
        const result = entry(s, {
            id: a.offerId,
            kind: 'OFFER',
            actorId: a.actorId,
            otherId: a.recipientId,
            food: a.food,
            minute: s.simMinute,
            hungerAfter: null
        });
        return a.type === 'LIFE_OFFER_TIMED' ? {
            ...result,
            type: 'LifeFoodOfferChangedV2',
            payload: {
                ...result.payload,
                action: clone(a)
            }
        } : result;
    }
    if (a.type === 'LIFE_EXPIRE_OFFER' || a.type === 'LIFE_WITHDRAW_OFFER') {
        if (!exact(a, [
            'type',
            'actorId',
            'offerId'
        ]) || !id(a.offerId)) fail('LIFE_INVALID_ACTION');
        const o = s.life.offers[a.offerId];
        if (!o || o.status !== 'PENDING' || o.from !== a.actorId || o.expiresAt === undefined || (a.type === 'LIFE_EXPIRE_OFFER' ? s.simMinute < o.expiresAt : s.simMinute >= o.expiresAt)) return fail('LIFE_OFFER_NOT_AVAILABLE');
        resident(s, a.actorId);
        const outcome = a.type === 'LIFE_EXPIRE_OFFER' ? 'EXPIRE' : 'WITHDRAW';
        const result = entry(s, {
            id: `${o.id}:${outcome}`,
            kind: outcome,
            actorId: o.from,
            otherId: o.to,
            food: o.kind,
            minute: s.simMinute,
            hungerAfter: null
        });
        return {
            ...result,
            type: 'LifeFoodOfferChangedV2',
            payload: {
                ...result.payload,
                action: clone(a)
            }
        };
    }
    if (a.type === 'LIFE_RESPOND') {
        if (!exact(a, [
            'type',
            'actorId',
            'offerId',
            'response'
        ]) || !id(a.offerId) || ![
            'ACCEPT',
            'DECLINE'
        ].includes(a.response)) fail('LIFE_INVALID_ACTION');
        const offer = s.life.offers[a.offerId];
        if (!offer || offer.status !== 'PENDING' || offer.to !== a.actorId || offer.expiresAt !== undefined && s.simMinute >= offer.expiresAt) fail('LIFE_OFFER_NOT_AVAILABLE');
        resident(s, a.actorId);
        if (a.response === 'ACCEPT') {
            if (offer.expiresAt !== undefined) aidPair(s, offer.from, offer.to);
            else pair(s, offer.from, offer.to);
            if (resident(s, offer.from).inventory[offer.kind] < 1) fail('LIFE_OFFER_STOCK_MISSING');
            const inv = resident(s, offer.to).inventory;
            if (inv.bread + inv.apple >= 4) fail('LIFE_INVENTORY_FULL');
        }
        const result = entry(s, {
            id: `${a.offerId}:${a.response}`,
            kind: a.response,
            actorId: a.actorId,
            otherId: offer.from,
            food: offer.kind,
            minute: s.simMinute,
            hungerAfter: null
        });
        return offer.expiresAt !== undefined ? {
            ...result,
            type: 'LifeFoodOfferChangedV2',
            payload: {
                ...result.payload,
                action: clone(a)
            }
        } : result;
    }
    return fail('LIFE_INVALID_ACTION');
}
export function applyLifeEvent(s, type, p) {
    if (type === 'LifeOpenedV1') {
        s.life = clone(p);
        return;
    }
    if (type === 'LifeHistoryArchivedV1') {
        const l = s.life;
        if (p.foodCount) {
            const removed = l.history.splice(0, p.foodCount), previous = l.archived;
            l.archived = {
                count: (previous?.count ?? 0) + removed.length,
                lastMinute: removed.at(-1).minute,
                receiptIds: [
                    ...previous?.receiptIds ?? [],
                    ...removed.map((r)=>r.id)
                ],
                socialEvidence: socialArchiveEvidence(previous?.socialEvidence ?? [], removed, s.simMinute)
            };
        }
        if (p.supplyCount && l.schemaVersion === 2) {
            const removed = l.supply.history.splice(0, p.supplyCount), previous = l.supply.archived;
            const archived = {
                count: (previous?.count ?? 0) + removed.length,
                lastMinute: removed.at(-1).minute,
                picked: clone(previous?.picked ?? empty()),
                delivered: clone(previous?.delivered ?? empty())
            };
            for (const r of removed){
                if (r.kind === 'PICKED_UP') archived.picked[r.food] += r.quantity;
                if (r.kind === 'DELIVERED') archived.delivered[r.food] += r.quantity;
            }
            l.supply.archived = archived;
        }
        for (const id of p.offerIds)delete l.offers[id];
        return;
    }
    if (type === 'LifeSupplyChangedV1') {
        const l = s.life, supply = l.supply, r = p.entry;
        if (r.kind === 'ASSIGNED') supply.task = {
            actorId: r.actorId,
            food: r.food,
            phase: 'COLLECT',
            quantity: 0,
            startedAt: r.minute,
            pickedAt: null,
            ...r.marketId === undefined ? {} : {
                marketId: r.marketId
            }
        };
        else if (r.kind === 'PICKED_UP') {
            if (r.basketId !== undefined) {
                const wear = supplyBasketWear(s, r.actorId, r.basketId);
                if (!wear) throw new WorldError('LIFE_SUPPLY_BASKET_UNAVAILABLE', 'LIFE_SUPPLY_BASKET_UNAVAILABLE');
                applyToolWear(s, wear);
                supply.task.basketId = r.basketId;
            }
            supply.remaining[r.food] -= r.quantity;
            supply.task.phase = 'DELIVER';
            supply.task.quantity = r.quantity;
            supply.task.pickedAt = r.minute;
            if (r.marketId === undefined) delete supply.task.marketId;
        } else if (r.kind === 'DELIVERED') {
            if (r.marketId !== undefined) {
                const stall = s.localMarket.stalls[r.marketId];
                stall.stock[r.food] += r.quantity;
                stall.received[r.food] += r.quantity;
            } else l.fridge.stock[r.food] += r.quantity;
            supply.delivered[r.food] += r.quantity;
            supply.task = null;
        } else if (r.kind === 'RELEASED') supply.task = null;
        supply.history.push(clone(r));
        return;
    }
    const r = p.entry, l = s.life;
    if (r.kind === 'TAKE') {
        householdFridge(s, r.actorId).stock[r.food]--;
        l.residents[r.actorId].inventory[r.food]++;
    } else if (r.kind === 'EAT') {
        l.residents[r.actorId].inventory[r.food]--;
        l.consumed[r.food]++;
        l.residents[r.actorId].hungerBase = r.hungerAfter;
        l.residents[r.actorId].atMinute = r.minute;
    } else if (r.kind === 'OFFER') l.offers[r.id] = {
        id: r.id,
        from: r.actorId,
        to: r.otherId,
        kind: r.food,
        status: 'PENDING',
        createdAt: r.minute,
        resolvedAt: null,
        ...type === 'LifeFoodOfferChangedV2' ? {
            expiresAt: r.minute + FOOD_OFFER_TTL_MINUTES
        } : {}
    };
    else if (r.kind === 'ACCEPT' || r.kind === 'DECLINE' || r.kind === 'EXPIRE' || r.kind === 'WITHDRAW') {
        const offer = l.offers[r.id.split(':')[0]];
        offer.status = r.kind === 'ACCEPT' ? 'ACCEPTED' : r.kind === 'EXPIRE' ? 'EXPIRED' : r.kind === 'WITHDRAW' ? 'WITHDRAWN' : 'DECLINED';
        offer.resolvedAt = r.minute;
        if (r.kind === 'ACCEPT') {
            l.residents[offer.from].inventory[r.food]--;
            l.residents[offer.to].inventory[r.food]++;
        }
    }
    l.history.push(clone(r));
}
function validCargoBasket(s, t) {
    const id = t.basketId, i = s.property?.items[id];
    return !!i && i.kind === 'basket' && i.quantity === 1 && i.location.kind === 'CARRIED' && i.location.id === t.actorId && s.property?.maintenance?.roots[id]?.kind === 'basket';
}
export function validateLife(s) {
    const l = s.life;
    if (!l) return;
    const pantry = pantryFor(s);
    if (!pantry || !exact(l, l.schemaVersion === 2 ? [
        'schemaVersion',
        'profileId',
        'fridge',
        'openingStock',
        'consumed',
        'residents',
        'offers',
        'history',
        'supply',
        ...l.archived ? [
            'archived'
        ] : []
    ] : [
        'schemaVersion',
        'profileId',
        'fridge',
        'openingStock',
        'consumed',
        'residents',
        'offers',
        'history',
        ...l.archived ? [
            'archived'
        ] : []
    ]) || ![
        1,
        2
    ].includes(l.schemaVersion) || l.schemaVersion === 2 !== !!s.localSpace?.config?.houseProfile?.foodDepot || l.profileId !== pantry.profileId || !exact(l.fridge, [
        'id',
        'contextId',
        'x',
        'y',
        'stock'
    ]) || l.fridge.id !== pantry.id || l.fridge.contextId !== pantry.contextId || l.fridge.x !== pantry.x || l.fridge.y !== pantry.y || !exact(l.openingStock, [
        'bread',
        'apple'
    ]) || !exact(l.consumed, [
        'bread',
        'apple'
    ]) || !exact(l.fridge.stock, [
        'bread',
        'apple'
    ]) || !record(l.residents) || !record(l.offers) || !Array.isArray(l.history) || l.history.length > 1024 || l.archived !== undefined && !exact(l.archived, [
        'count',
        'lastMinute',
        'receiptIds',
        'socialEvidence'
    ])) fail('LIFE_STATE_INVALID');
    if (l.archived) {
        const a = l.archived;
        if (!integer(a.count, 1, Number.MAX_SAFE_INTEGER) || !integer(a.lastMinute, 0, s.simMinute) || !Array.isArray(a.receiptIds) || a.receiptIds.length !== a.count || new Set(a.receiptIds).size !== a.count || a.receiptIds.some((x)=>typeof x !== 'string' || !id(x) && !/^offer-[A-Za-z0-9_-]{6,72}:(ACCEPT|DECLINE|EXPIRE|WITHDRAW)$/.test(x)) || !Array.isArray(a.socialEvidence) || a.socialEvidence.some((r)=>!a.receiptIds.includes(r.id) || ![
                'OFFER',
                'ACCEPT',
                'DECLINE'
            ].includes(r.kind) || !integer(r.minute, 0, a.lastMinute))) fail('LIFE_ARCHIVE_INVALID');
        if (l.history.length && l.history[0].minute < a.lastMinute) fail('LIFE_ARCHIVE_INVALID');
    }
    if (l.openingStock.bread !== 4 || l.openingStock.apple !== 4 || Object.keys(l.residents).sort().join('|') !== Object.keys(s.people).sort().join('|') || Object.keys(l.offers).length > 128) fail('LIFE_STATE_INVALID');
    const totals = empty();
    for (const id of Object.keys(l.residents)){
        const r = l.residents[id];
        if (!exact(r, [
            'hungerBase',
            'atMinute',
            'inventory'
        ]) || !integer(r.hungerBase, 0, 100) || !integer(r.atMinute, 0, s.simMinute) || !exact(r.inventory, [
            'bread',
            'apple'
        ])) fail('LIFE_RESIDENT_INVALID');
        for (const food of [
            'bread',
            'apple'
        ]){
            if (!integer(r.inventory[food], 0, 4)) fail('LIFE_INVENTORY_INVALID');
            totals[food] += r.inventory[food];
        }
        if (r.inventory.bread + r.inventory.apple > 4) fail('LIFE_INVENTORY_INVALID');
    }
    for (const food of [
        'bread',
        'apple'
    ]){
        const supplied = l.schemaVersion === 2 ? l.supply.delivered[food] : 0;
        if (!integer(l.fridge.stock[food], 0, l.schemaVersion === 2 ? 40 : 4) || !integer(l.consumed[food], 0, Number.MAX_SAFE_INTEGER) || totals[food] + l.fridge.stock[food] + (s.cottage?.stock[food] ?? 0) + l.consumed[food] + marketFoodStock(s.localMarket, food) !== l.openingStock[food] + supplied + (s.cottage?.delivered[food] ?? 0)) fail('LIFE_CONSERVATION_BROKEN');
    }
    for (const [id, o] of Object.entries(l.offers))if (!exact(o, [
        'id',
        'from',
        'to',
        'kind',
        'status',
        'createdAt',
        'resolvedAt',
        ...o.expiresAt === undefined ? [] : [
            'expiresAt'
        ]
    ]) || o.id !== id || !id.startsWith('offer-') || !isKnownResident(s, o.from) || !isKnownResident(s, o.to) || o.from === o.to || !kind(o.kind) || ![
        'PENDING',
        'ACCEPTED',
        'DECLINED',
        'EXPIRED',
        'WITHDRAWN'
    ].includes(o.status) || (o.expiresAt === undefined ? [
        'EXPIRED',
        'WITHDRAWN'
    ].includes(o.status) : !integer(o.expiresAt, 0, Number.MAX_SAFE_INTEGER) || o.expiresAt !== o.createdAt + FOOD_OFFER_TTL_MINUTES || (o.status === 'EXPIRED' ? o.resolvedAt === null || o.resolvedAt < o.expiresAt : o.resolvedAt !== null && o.resolvedAt >= o.expiresAt)) || !integer(o.createdAt, 0, s.simMinute) || o.resolvedAt !== null && !integer(o.resolvedAt, o.createdAt, s.simMinute) || o.status === 'PENDING' !== (o.resolvedAt === null)) fail('LIFE_OFFER_INVALID');
    if (l.schemaVersion === 2) {
        const supply = l.supply, cfg = s.localSpace?.config?.houseProfile?.foodDepot;
        if (!supply || !exact(supply, [
            'schemaVersion',
            'depot',
            'opening',
            'remaining',
            'delivered',
            'task',
            'history',
            ...supply.archived ? [
                'archived'
            ] : []
        ]) || supply.schemaVersion !== 1 || !exact(supply.depot, [
            'id',
            'x',
            'y',
            'contextId'
        ]) || supply.depot.id !== 'hof-vorrat' || !cfg || supply.depot.x !== cfg.x || supply.depot.y !== cfg.y || supply.depot.contextId !== 'park' || !Array.isArray(supply.history) || supply.history.length > 1024 || supply.archived !== undefined && !exact(supply.archived, [
            'count',
            'lastMinute',
            'picked',
            'delivered'
        ])) fail('LIFE_SUPPLY_STATE_INVALID');
        for (const food of [
            'bread',
            'apple'
        ]){
            if (!exact(supply.opening, [
                'bread',
                'apple'
            ]) || !exact(supply.remaining, [
                'bread',
                'apple'
            ]) || !exact(supply.delivered, [
                'bread',
                'apple'
            ]) || !integer(supply.opening[food], 0, 500) || supply.opening[food] !== cfg.opening[food] || !integer(supply.remaining[food], 0, 500) || !integer(supply.delivered[food], 0, Number.MAX_SAFE_INTEGER) || supply.opening[food] + (s.household?.delivered[food] ?? 0) !== supply.remaining[food] + supply.delivered[food] + (supply.task?.phase === 'DELIVER' && supply.task.food === food ? supply.task.quantity : 0)) fail('LIFE_SUPPLY_CONSERVATION');
        }
        const t = supply.task;
        if (t && (!exact(t, [
            'actorId',
            'food',
            'phase',
            'quantity',
            'startedAt',
            'pickedAt',
            ...t.marketId === undefined ? [] : [
                'marketId'
            ],
            ...t.basketId === undefined ? [] : [
                'basketId'
            ]
        ]) || t.basketId !== undefined && (s.localSpace?.config.autonomy?.basketSupply !== 1 || t.marketId !== undefined || t.phase !== 'DELIVER' || t.quantity <= 4 || !validCargoBasket(s, t)) || t.marketId !== undefined && (typeof t.marketId !== 'string' || !marketStallAt(s, t.marketId)) || !s.people[t.actorId] || !kind(t.food) || ![
            'COLLECT',
            'DELIVER'
        ].includes(t.phase) || !integer(t.quantity, t.phase === 'DELIVER' ? 1 : 0, t.basketId === undefined ? 4 : 8) || !integer(t.startedAt, 0, s.simMinute) || (t.phase === 'COLLECT' ? t.quantity !== 0 || t.pickedAt !== null : t.pickedAt === null || !integer(t.pickedAt, t.startedAt, s.simMinute)))) fail('LIFE_SUPPLY_TASK_INVALID');
        const arch = supply.archived;
        if (arch && (!integer(arch.count, 1, Number.MAX_SAFE_INTEGER) || !integer(arch.lastMinute, 0, s.simMinute) || !exact(arch.picked, [
            'bread',
            'apple'
        ]) || !exact(arch.delivered, [
            'bread',
            'apple'
        ]) || ![
            'bread',
            'apple'
        ].every((f)=>integer(arch.picked[f], 0, Number.MAX_SAFE_INTEGER) && integer(arch.delivered[f], 0, Number.MAX_SAFE_INTEGER)))) fail('LIFE_SUPPLY_ARCHIVE_INVALID');
        const ids = new Set();
        let last = arch?.lastMinute ?? 0;
        for (const r of supply.history){
            if (!exact(r, [
                'id',
                'kind',
                'actorId',
                'food',
                'quantity',
                'minute',
                ...r.marketId === undefined ? [] : [
                    'marketId'
                ],
                ...r.basketId === undefined ? [] : [
                    'basketId'
                ]
            ]) || r.basketId !== undefined && (s.localSpace?.config.autonomy?.basketSupply !== 1 || r.marketId !== undefined || typeof r.basketId !== 'string' || s.property?.maintenance?.roots[r.basketId]?.kind !== 'basket' || ![
                'PICKED_UP',
                'DELIVERED'
            ].includes(r.kind) || r.quantity <= 4) || r.marketId !== undefined && (typeof r.marketId !== 'string' || !marketStallAt(s, r.marketId)) || ids.has(r.id) || !/^food-supply-[0-9]+$/.test(r.id) || !isKnownResident(s, r.actorId) || !kind(r.food) || ![
                'ASSIGNED',
                'PICKED_UP',
                'DELIVERED',
                'RELEASED'
            ].includes(r.kind) || !integer(r.quantity, r.kind === 'PICKED_UP' || r.kind === 'DELIVERED' ? 1 : 0, r.kind === 'PICKED_UP' || r.kind === 'DELIVERED' ? r.basketId === undefined ? 4 : 8 : 0) || !integer(r.minute, last, s.simMinute)) fail('LIFE_SUPPLY_HISTORY_INVALID');
            ids.add(r.id);
            last = r.minute;
        }
        for (const food of [
            'bread',
            'apple'
        ]){
            if ((arch?.picked[food] ?? 0) + supply.history.filter((r)=>r.food === food && r.kind === 'PICKED_UP').reduce((n, r)=>n + r.quantity, 0) !== supply.opening[food] + (s.household?.delivered[food] ?? 0) - supply.remaining[food] || (arch?.delivered[food] ?? 0) + supply.history.filter((r)=>r.food === food && r.kind === 'DELIVERED').reduce((n, r)=>n + r.quantity, 0) !== supply.delivered[food]) fail('LIFE_SUPPLY_HISTORY_BALANCE');
        }
    }
    const receipts = new Set(l.archived?.receiptIds ?? []);
    for (const r of l.history){
        if (!exact(r, [
            'id',
            'kind',
            'actorId',
            'otherId',
            'food',
            'minute',
            'hungerAfter'
        ]) || typeof r.id !== 'string' || receipts.has(r.id) || ![
            'TAKE',
            'EAT',
            'OFFER',
            'ACCEPT',
            'DECLINE',
            'AID_REQUEST',
            'AID_REFUSED',
            'EXPIRE',
            'WITHDRAW'
        ].includes(r.kind) || !isKnownResident(s, r.actorId) || !kind(r.food) || !integer(r.minute, 0, s.simMinute) || r.otherId !== null && !isKnownResident(s, r.otherId) || (r.kind === 'EAT' ? !integer(r.hungerAfter, 0, 100) : r.hungerAfter !== null)) fail('LIFE_RECORD_INVALID');
        receipts.add(r.id);
    }
}
