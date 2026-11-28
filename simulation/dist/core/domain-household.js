import { isKnownResident } from './domain-emigration.js';
import { MARKET_CYCLE_MINUTES, MARKET_DAILY_OUTPUT } from './domain-market-supply-rules.js';
export { MARKET_CYCLE_MINUTES, MARKET_DAILY_OUTPUT } from './domain-market-supply-rules.js';
import { UNIT_PRICES_CENTS, DELIVERY_MINUTES, activeDeliveryDelay } from './domain-household-rules.js';
export { UNIT_PRICES_CENTS, DELIVERY_MINUTES, activeDeliveryDelay } from './domain-household-rules.js';
import { gardenExportIncome } from './domain-garden-state.js';
import { toolSpent, toolServiceEscrow } from './domain-tool-state.js';
import { furnishingSpent } from './domain-furnishing-finance.js';
import { cottageCapital } from './domain-cottage.js';
import { cottageEscrow, cottageMember } from './domain-cottage-state.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { marketFoodStock, marketWalletTotal, marketPayrollEscrow } from './local-market-state.js';
export const START_BUDGET_CENTS = 60000;
export const MARKET_OPENING = Object.freeze({
    bread: 96,
    apple: 96
});
export const DELIVERY_DELAY_MINUTES = 60;
export const MARKET_CAPACITY = Object.freeze({
    bread: 96,
    apple: 96
});
export const HOUSEHOLD_ARCHIVE_AT = 384;
const fail = (code)=>{
    throw new WorldError(code, code);
};
const safe = (v, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v) && Number(v) >= min && Number(v) <= max;
const amounts = (v)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join() === 'apple,bread' && safe(v.apple) && safe(v.bread);
const exact = (v, keys)=>!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && Object.keys(v).every((k)=>keys.includes(k));
const food = (f)=>f === 'bread' || f === 'apple';
const active = (s)=>s.localSpace?.config.schemaVersion === 9 && !!s.localSpace.config.houseProfile?.foodDepot && s.life?.schemaVersion === 2;
const orderFields = [
    'id',
    'orderedBy',
    'food',
    'quantity',
    'amountCents',
    'orderedAt',
    'deliverAt'
];
const zero = ()=>({
        bread: 0,
        apple: 0
    });
function orderValid(s, o) {
    if (!o || typeof o !== 'object' || !orderFields.every((k)=>Object.hasOwn(o, k))) return false;
    const r = o;
    return /^household-order-[0-9]+$/.test(r.id) && isKnownResident(s, r.orderedBy) && food(r.food) && safe(r.quantity, 1, 12) && r.amountCents === r.quantity * UNIT_PRICES_CENTS[r.food] && safe(r.orderedAt, 0, s.simMinute) && r.deliverAt === r.orderedAt + DELIVERY_MINUTES;
}
export function prepareHouseholdAction(s, a, legacyOrder = false) {
    if (!active(s)) fail('HOUSEHOLD_UNAVAILABLE');
    if (a.type === 'HOUSEHOLD_OPEN') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || s.household) fail('HOUSEHOLD_ALREADY_OPEN');
        const initial = {
            schemaVersion: 1,
            currency: 'EUR',
            openingBudgetCents: START_BUDGET_CENTS,
            balanceCents: START_BUDGET_CENTS,
            reservedCents: 0,
            spentCents: 0,
            pricesCents: clone(UNIT_PRICES_CENTS),
            marketOpening: clone(MARKET_OPENING),
            marketAvailable: clone(MARKET_OPENING),
            marketReserved: zero(),
            delivered: zero(),
            pending: null,
            history: []
        };
        return {
            type: 'HouseholdOpenedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                state: initial
            }
        };
    }
    const h = s.household;
    if (!h) return fail('HOUSEHOLD_NOT_OPEN');
    const life = s.life;
    if (a.type === 'HOUSEHOLD_ARCHIVE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || h.history.length < HOUSEHOLD_ARCHIVE_AT) fail('HOUSEHOLD_ARCHIVE_NOT_DUE');
        const completed = h.history.filter((r)=>r.kind !== 'ORDERED' && r.id !== h.deliveryDelay?.orderId).slice(0, 128);
        const archived = clone(h.archived ?? {
            orders: 0,
            delivered: zero(),
            spentCents: 0
        });
        archived.orders += completed.length;
        for (const r of completed)if (r.kind === 'DELIVERED') {
            archived.delivered[r.food] += r.quantity;
            archived.spentCents += r.amountCents;
        }
        return {
            type: 'HouseholdHistoryArchivedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                orderIds: completed.map((r)=>r.id),
                archived
            }
        };
    }
    if (a.type === 'HOUSEHOLD_MARKET_SUPPLY') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world') fail('HOUSEHOLD_INVALID_ACTION');
        const cycle = Math.floor(s.simMinute / MARKET_CYCLE_MINUTES);
        if (cycle < 1 || cycle <= (h.marketProduction?.lastCycle ?? 0)) fail('HOUSEHOLD_MARKET_CYCLE_NOT_DUE');
        const amounts = zero();
        for (const f of [
            'bread',
            'apple'
        ]){
            amounts[f] = Math.min(MARKET_DAILY_OUTPUT[f], Math.max(0, MARKET_CAPACITY[f] - h.marketAvailable[f] - h.marketReserved[f] - cottageEscrow(s, f)));
        }
        if (amounts.bread + amounts.apple === 0) fail('HOUSEHOLD_MARKET_FULL');
        return {
            type: 'HouseholdMarketSuppliedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                cycle,
                amounts
            }
        };
    }
    if (h.history.length >= 512) fail('HOUSEHOLD_HISTORY_FULL');
    if (a.type === 'HOUSEHOLD_ORDER') {
        if (!exact(a, [
            'type',
            'actorId',
            'food',
            'quantity'
        ]) || !food(a.food) || !safe(a.quantity, 1, 12) || !s.people[a.actorId] || cottageMember(s, a.actorId) || h.pending || s.scheduler.agents[a.actorId]?.transit || !s.localSpace?.positions[a.actorId]?.tile) fail('HOUSEHOLD_ORDER_NOT_AVAILABLE');
        const f = a.food, qty = a.quantity, total = a.quantity * UNIT_PRICES_CENTS[f];
        const carried = life.supply.task?.phase === 'DELIVER' && life.supply.task.food === f ? life.supply.task.quantity : 0;
        const separateHousehold = !legacyOrder && !!s.cottage?.residentId;
        const residentStock = Object.entries(life.residents).reduce((n, [id, r])=>n + (separateHousehold && cottageMember(s, id) ? 0 : r.inventory[f]), 0);
        const onHand = life.fridge.stock[f] + life.supply.remaining[f] + carried + residentStock + marketFoodStock(s.localMarket, f);
        if (onHand > 52) fail('HOUSEHOLD_SUPPLY_SUFFICIENT');
        if (h.marketAvailable[f] < qty) fail('HOUSEHOLD_MARKET_EMPTY');
        if (h.balanceCents < total) fail('HOUSEHOLD_INSUFFICIENT_FUNDS');
        const order = {
            id: `household-order-${s.version + 1}`,
            orderedBy: a.actorId,
            food: f,
            quantity: qty,
            amountCents: total,
            orderedAt: s.simMinute,
            deliverAt: s.simMinute + DELIVERY_MINUTES
        };
        return {
            type: separateHousehold ? 'HouseholdOrderedV2' : 'HouseholdOrderedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'INTERNAL',
            payload: {
                order
            }
        };
    }
    if (!exact(a, [
        'type',
        'actorId'
    ]) || a.actorId !== 'world' || !h.pending) return fail('HOUSEHOLD_NO_PENDING_ORDER');
    const pending = h.pending;
    if (a.type === 'HOUSEHOLD_DELAY_DELIVERY') {
        if (h.deliveryDelay) fail('HOUSEHOLD_DELAY_NOT_AVAILABLE');
        return {
            type: 'HouseholdDeliveryDelayedV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                orderId: pending.id,
                noticedAt: s.simMinute,
                deliverAfter: Math.max(s.simMinute, pending.deliverAt) + DELIVERY_DELAY_MINUTES
            }
        };
    }
    if (a.type === 'HOUSEHOLD_DELIVER') {
        if (s.simMinute < (activeDeliveryDelay(h)?.deliverAfter ?? pending.deliverAt)) fail('HOUSEHOLD_DELIVERY_NOT_DUE');
        if (life.supply.remaining[pending.food] + pending.quantity > 500) fail('HOUSEHOLD_DEPOT_CAPACITY');
    } else if (a.type !== 'HOUSEHOLD_CANCEL') fail('HOUSEHOLD_INVALID_ACTION');
    return {
        type: a.type === 'HOUSEHOLD_DELIVER' ? 'HouseholdDeliveredV1' : 'HouseholdCancelledV1',
        actorId: null,
        affectedIds: [],
        visibility: 'INTERNAL',
        payload: {
            orderId: pending.id
        }
    };
}
export function applyHouseholdEvent(s, type, p) {
    if (type === 'HouseholdOpenedV1') {
        s.household = clone(p.state);
        return;
    }
    const h = s.household;
    if (type === 'HouseholdHistoryArchivedV1') {
        const ids = new Set(p.orderIds);
        h.history = h.history.filter((r)=>!ids.has(r.id));
        h.archived = clone(p.archived);
        return;
    }
    if (type === 'HouseholdDeliveryDelayedV1') {
        h.deliveryDelay = {
            orderId: p.orderId,
            noticedAt: p.noticedAt,
            deliverAfter: p.deliverAfter
        };
        return;
    }
    if (type === 'HouseholdMarketSuppliedV1') {
        const previous = h.marketProduction ?? {
            lastCycle: 0,
            cycles: 0,
            produced: zero()
        };
        h.marketProduction = {
            lastCycle: p.cycle,
            cycles: previous.cycles + 1,
            produced: {
                bread: previous.produced.bread + p.amounts.bread,
                apple: previous.produced.apple + p.amounts.apple
            }
        };
        for (const f of [
            'bread',
            'apple'
        ])h.marketAvailable[f] += p.amounts[f];
        return;
    }
    if (type === 'HouseholdOrderedV1' || type === 'HouseholdOrderedV2') {
        const o = clone(p.order);
        h.pending = o;
        h.balanceCents -= o.amountCents;
        h.reservedCents += o.amountCents;
        h.marketAvailable[o.food] -= o.quantity;
        h.marketReserved[o.food] += o.quantity;
        h.history.push({
            ...o,
            kind: 'ORDERED',
            minute: s.simMinute
        });
        return;
    }
    const o = h.pending;
    h.pending = null;
    h.reservedCents -= o.amountCents;
    h.marketReserved[o.food] -= o.quantity;
    if (type === 'HouseholdDeliveredV1') {
        h.spentCents += o.amountCents;
        h.delivered[o.food] += o.quantity;
        s.life.supply.remaining[o.food] += o.quantity;
        h.history.push({
            ...o,
            kind: 'DELIVERED',
            minute: s.simMinute
        });
    } else {
        h.balanceCents += o.amountCents;
        h.marketAvailable[o.food] += o.quantity;
        h.history.push({
            ...o,
            kind: 'CANCELLED',
            minute: s.simMinute
        });
    }
}
export function validateHousehold(s) {
    const h = s.household;
    if (!h) return;
    if (!active(s) || !exact(h, [
        'schemaVersion',
        'currency',
        'openingBudgetCents',
        'balanceCents',
        'reservedCents',
        'spentCents',
        'pricesCents',
        'marketOpening',
        'marketAvailable',
        'marketReserved',
        'delivered',
        'pending',
        'history',
        ...h.projectReservedCents !== undefined ? [
            'projectReservedCents'
        ] : [],
        ...h.projectSpentCents !== undefined ? [
            'projectSpentCents'
        ] : [],
        ...h.marketProduction ? [
            'marketProduction'
        ] : [],
        ...h.deliveryDelay ? [
            'deliveryDelay'
        ] : [],
        ...h.archived ? [
            'archived'
        ] : []
    ]) || h.schemaVersion !== 1 || h.currency !== 'EUR' || h.openingBudgetCents !== START_BUDGET_CENTS || !amounts(h.pricesCents) || !amounts(h.marketOpening) || !amounts(h.marketAvailable) || !amounts(h.marketReserved) || !amounts(h.delivered) || !Array.isArray(h.history) || h.history.length > 512 || !safe(h.balanceCents, 0, START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) || !safe(h.reservedCents, 0, START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) || !safe(h.spentCents, 0, START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) || h.projectReservedCents !== undefined && !safe(h.projectReservedCents, 0, START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) || h.projectSpentCents !== undefined && !safe(h.projectSpentCents, 0, START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) || h.balanceCents + h.reservedCents + (h.projectReservedCents ?? 0) + h.spentCents + (h.projectSpentCents ?? 0) + (s.water?.catchment?.costCents ?? 0) + cottageCapital(s) + marketWalletTotal(s.localMarket) + marketPayrollEscrow(s.localMarket) + toolServiceEscrow(s) + furnishingSpent(s, 'PERSONAL') + furnishingSpent(s, 'COMMUNITY') + furnishingSpent(s, 'EARNED') + toolSpent(s) !== START_BUDGET_CENTS + (s.livelihood?.earnedCents ?? 0) + gardenExportIncome(s.garden)) fail('HOUSEHOLD_BALANCE_INVALID');
    if (h.archived && (!exact(h.archived, [
        'orders',
        'delivered',
        'spentCents'
    ]) || !safe(h.archived.orders, 1) || !amounts(h.archived.delivered) || h.archived.delivered.bread + h.archived.delivered.apple > 12 * h.archived.orders || h.archived.spentCents !== h.archived.delivered.bread * UNIT_PRICES_CENTS.bread + h.archived.delivered.apple * UNIT_PRICES_CENTS.apple)) fail('HOUSEHOLD_ARCHIVE_INVALID');
    if (h.marketProduction) {
        const m = h.marketProduction;
        if (!exact(m, [
            'lastCycle',
            'cycles',
            'produced'
        ]) || !safe(m.lastCycle, 1, Math.floor(s.simMinute / MARKET_CYCLE_MINUTES)) || !safe(m.cycles, 1, m.lastCycle) || !amounts(m.produced) || [
            'bread',
            'apple'
        ].some((f)=>m.produced[f] > m.cycles * MARKET_DAILY_OUTPUT[f])) fail('HOUSEHOLD_MARKET_PRODUCTION_INVALID');
    }
    for (const f of [
        'bread',
        'apple'
    ]){
        if (h.pricesCents[f] !== UNIT_PRICES_CENTS[f] || h.marketOpening[f] !== MARKET_OPENING[f] || h.marketAvailable[f] + h.marketReserved[f] + h.delivered[f] + cottageEscrow(s, f) + (s.cottage?.delivered[f] ?? 0) !== h.marketOpening[f] + (h.marketProduction?.produced[f] ?? 0) || h.marketAvailable[f] + h.marketReserved[f] + cottageEscrow(s, f) > MARKET_CAPACITY[f]) fail('HOUSEHOLD_MARKET_CONSERVATION');
    }
    if (h.pending !== null && (!exact(h.pending, orderFields) || !orderValid(s, h.pending))) fail('HOUSEHOLD_PENDING_INVALID');
    const unique = new Set();
    const orders = new Map();
    const delivered = clone(h.archived?.delivered ?? zero());
    let spent = h.archived?.spentCents ?? 0, last = 0;
    for (const r of h.history){
        if (!exact(r, [
            ...orderFields,
            'kind',
            'minute'
        ]) || !orderValid(s, r) || ![
            'ORDERED',
            'DELIVERED',
            'CANCELLED'
        ].includes(r.kind) || !safe(r.minute, last, s.simMinute) || r.minute < r.orderedAt) fail('HOUSEHOLD_HISTORY_INVALID');
        last = r.minute;
        const key = r.id;
        if (r.kind === 'ORDERED') {
            if (orders.has(key)) fail('HOUSEHOLD_DUPLICATE_ORDER');
            orders.set(key, r);
        } else {
            const original = orders.get(key);
            if (!original || unique.has(key) || orderFields.some((k)=>r[k] !== original[k]) || r.kind === 'DELIVERED' && r.minute < (h.deliveryDelay?.orderId === r.id ? h.deliveryDelay.deliverAfter : r.deliverAt)) fail('HOUSEHOLD_INVALID_COMPLETION');
            unique.add(key);
            if (r.kind === 'DELIVERED') {
                delivered[r.food] += r.quantity;
                spent += r.amountCents;
            }
        }
    }
    if (h.deliveryDelay) {
        const delay = h.deliveryDelay, order = orders.get(delay.orderId);
        if (!exact(delay, [
            'orderId',
            'noticedAt',
            'deliverAfter'
        ]) || !order || !safe(delay.noticedAt, order.orderedAt, s.simMinute) || delay.deliverAfter !== Math.max(delay.noticedAt, order.deliverAt) + DELIVERY_DELAY_MINUTES) fail('HOUSEHOLD_DELAY_INVALID');
    }
    const open = [
        ...orders.values()
    ].filter((o)=>!unique.has(o.id));
    if (open.length > 1 || open.length === 0 !== (h.pending === null) || h.pending && open[0]?.id !== h.pending.id || h.reservedCents !== (h.pending?.amountCents ?? 0) || h.spentCents !== spent) fail('HOUSEHOLD_ORDER_BALANCE_INVALID');
    for (const f of [
        'bread',
        'apple'
    ]){
        if (delivered[f] !== h.delivered[f] || h.marketReserved[f] !== (h.pending?.food === f ? h.pending.quantity : 0)) fail('HOUSEHOLD_STOCK_BALANCE_INVALID');
    }
}
