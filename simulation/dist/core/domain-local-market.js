import { isKnownResident } from './domain-emigration.js';
import { openBuildingMarket } from './domain-market-opening.js';
export { openBuildingMarket } from './domain-market-opening.js';
import { toolSpent, toolTradeNet, toolServiceNet, toolBusy } from './domain-tool-state.js';
import { gardenActorJob } from './domain-garden-state.js';
import { furnishingSpent, communityReserve } from './domain-furnishing-finance.js';
import { WorldError } from './types.js';
import { clone } from './canonical.js';
import { buildingMarketSite } from './construction-catalog.js';
import { constructionBlock, constructionOnDuty } from './domain-construction-worker-policy.js';
import { UNIT_PRICES_CENTS } from './domain-household-rules.js';
import { careActivity } from './domain-house-care.js';
import { runningAction } from './domain-action-state.js';
import { contactBusy } from './domain-contact-activity.js';
import { workshopOnDuty } from './domain-workshop-state.js';
import { marketOnDuty, marketShiftExpires, marketStallAt, marketWallet, effectiveMarketPrice, COMMISSION_WALLET_SHARE_CENTS, MARKET_RECENT_SALES, SELLER_FEE_CENTS, MARKET_SHIFT_MINUTES, RETAIL_MAX_PAYROLL_CENTS, RETAIL_WAGE_CENTS_PER_MINUTE, retailEmploymentSummary } from './local-market-state.js';
const fail = (code)=>{
    throw new WorldError(code, code);
};
const record = (x)=>!!x && typeof x === 'object' && !Array.isArray(x);
const exact = (x, fields)=>record(x) && Object.keys(x).length === fields.length && fields.every((f)=>Object.hasOwn(x, f));
const integer = (x, min = 0, max = Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x) && Number(x) >= min && Number(x) <= max;
const foods = [
    'bread',
    'apple'
];
const isFood = (food)=>food === 'bread' || food === 'apple';
const validFood = (amounts, capacity = Number.MAX_SAFE_INTEGER)=>exact(amounts, [
        ...foods
    ]) && foods.every((food)=>integer(amounts[food], 0, capacity));
const at = (tile, point)=>tile?.x === point.x && tile.y === point.y;
function present(s, id) {
    const position = s.localSpace?.positions[id], agent = s.scheduler.agents[id];
    return !!position?.tile && !position.goal && !agent?.transit && agent?.activity === 'WAIT' && !careActivity(s, id) && !contactBusy(s, id) && !runningAction(s, id);
}
function sellerAvailable(s, id) {
    return !constructionOnDuty(s.construction?.project, id) && !constructionBlock(s, id);
}
function paidWorkerAvailable(s, id) {
    return sellerAvailable(s, id) && !toolBusy(s, id) && !workshopOnDuty(s, id) && s.civicGreen?.job?.actorId !== id && !s.furnishings?.orders.some((o)=>o.use?.actorId === id) && s.garden?.cooking?.session?.actorId !== id;
}
export function retailEmploymentOffers(s) {
    if (!s.localMarket || !s.household) return [];
    const day = Math.floor(s.simMinute / 1440), people = Object.keys(s.people), proposals = Object.values(s.communityConsent?.proposals ?? {});
    return Object.entries(s.localMarket.stalls).sort(([a], [b])=>a.localeCompare(b)).flatMap(([stallId, stall])=>{
        const proposal = proposals.filter((p)=>p.summary === retailEmploymentSummary(stallId, day) && p.status === 'APPROVED' && p.electorate.length === people.length && people.every((id)=>p.votes[id] === 'YES')).sort((a, b)=>a.id.localeCompare(b.id))[0];
        if (!proposal) return [];
        const status = stall.employment?.day === day ? 'USED' : stall.shift ? 'SHIFT_ACTIVE' : !stall.stock.bread && !stall.stock.apple ? 'EMPTY' : s.household.balanceCents - RETAIL_MAX_PAYROLL_CENTS < communityReserve(s) ? 'INSUFFICIENT_FUNDS' : 'READY';
        return [
            {
                stallId,
                proposalId: proposal.id,
                day,
                status,
                wageCentsPerMinute: RETAIL_WAGE_CENTS_PER_MINUTE,
                maxMinutes: MARKET_SHIFT_MINUTES,
                maxPayrollCents: RETAIL_MAX_PAYROLL_CENTS
            }
        ];
    });
}
export function marketSellerPresent(s, stallId) {
    const location = marketStallAt(s, stallId), shift = location?.stall.shift;
    if (!location || !shift || shift.openedAt === null || s.simMinute >= marketShiftExpires(shift)) return false;
    return present(s, shift.personId) && (location.stall.employment?.endedAt === null ? paidWorkerAvailable(s, shift.personId) : sellerAvailable(s, shift.personId)) && s.people[shift.personId]?.contextId === location.site.contextId && at(s.localSpace?.positions[shift.personId]?.tile, location.site.seller);
}
export function prepareMarketAction(s, a) {
    if (a.type === 'MARKET_PRICING_ENABLE') {
        if (!exact(a, [
            'type',
            'actorId'
        ]) || a.actorId !== 'world' || !s.localMarket || s.localMarket.dynamicPricing) fail('MARKET_PRICING_ENABLE_INVALID');
        return {
            type: 'MarketPricingEnabledV1',
            actorId: null,
            affectedIds: [],
            visibility: 'INTERNAL',
            payload: {
                action: clone(a),
                dynamicPricing: true
            }
        };
    }
    if (!exact(a, a.type === 'MARKET_BUY' ? [
        'type',
        'actorId',
        'stallId',
        'food'
    ] : a.type === 'MARKET_ACCEPT_EMPLOYMENT' ? [
        'type',
        'actorId',
        'stallId',
        'proposalId'
    ] : [
        'type',
        'actorId',
        'stallId'
    ]) || typeof a.actorId !== 'string' || typeof a.stallId !== 'string' || !s.people[a.actorId] || s.people[a.actorId].kind !== 'NPC') fail('MARKET_INVALID_ACTION');
    const market = s.localMarket, location = marketStallAt(s, a.stallId);
    if (!market || !location || !s.household || s.life?.schemaVersion !== 2) return fail('MARKET_STALL_UNAVAILABLE');
    const { stall, site } = location;
    const position = s.localSpace?.positions[a.actorId];
    if (a.type === 'MARKET_BUY') {
        if (!isFood(a.food)) return fail('MARKET_INVALID_FOOD');
        const sellerId = stall.shift?.personId;
        if (!sellerId || sellerId === a.actorId || !marketSellerPresent(s, a.stallId)) return fail('MARKET_CLOSED');
        if (!present(s, a.actorId) || s.people[a.actorId].contextId !== site.contextId || !at(position?.tile, site.counter) || constructionOnDuty(s.construction?.project, a.actorId) || marketOnDuty(market, a.actorId, s.simMinute) || s.livelihood?.active?.actorId === a.actorId || s.water?.task?.actorId === a.actorId || s.life.supply.task?.actorId === a.actorId || !!gardenActorJob(s.garden, a.actorId)) return fail('MARKET_NOT_AT_COUNTER');
        if (stall.stock[a.food] < 1) return fail('MARKET_OUT_OF_STOCK');
        const inventory = s.life.residents[a.actorId]?.inventory;
        if (!inventory || inventory.bread + inventory.apple >= 4) return fail('MARKET_INVENTORY_FULL');
        const priceCents = effectiveMarketPrice(market, stall, a.food);
        if ((market.wallets[a.actorId]?.balanceCents ?? 0) < priceCents) return fail('MARKET_INSUFFICIENT_FUNDS');
        const receipt = {
            id: `market-sale-${s.version + 1}`,
            stallId: a.stallId,
            buyerId: a.actorId,
            sellerId,
            food: a.food,
            priceCents,
            feeCents: SELLER_FEE_CENTS,
            minute: s.simMinute
        };
        return {
            type: 'MarketSaleCompletedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId,
                sellerId
            ],
            visibility: 'PUBLIC',
            payload: {
                action: clone(a),
                receipt
            }
        };
    }
    let shift = stall.shift;
    if (a.type === 'MARKET_ACCEPT_EMPLOYMENT') {
        const day = Math.floor(s.simMinute / 1440), proposal = s.communityConsent?.proposals?.[a.proposalId];
        if (typeof a.proposalId !== 'string' || !proposal || proposal.status !== 'APPROVED' || proposal.summary !== retailEmploymentSummary(a.stallId, day) || proposal.electorate.length !== Object.keys(s.people).length || !Object.keys(s.people).every((id)=>proposal.votes[id] === 'YES')) return fail('MARKET_EMPLOYMENT_NOT_AUTHORIZED');
        if (stall.employment && stall.employment.day >= day) return fail('MARKET_EMPLOYMENT_ALREADY_USED');
        if (shift || marketOnDuty(market, a.actorId, s.simMinute) || !present(s, a.actorId) || !paidWorkerAvailable(s, a.actorId) || stall.stock.bread + stall.stock.apple === 0) return fail('MARKET_SHIFT_UNAVAILABLE');
        if (s.household.balanceCents - RETAIL_MAX_PAYROLL_CENTS < communityReserve(s)) return fail('MARKET_PAYROLL_FUNDS');
        const employment = {
            proposalId: a.proposalId,
            personId: a.actorId,
            day,
            acceptedAt: s.simMinute,
            endedAt: null,
            paidMinutes: 0,
            reservedCents: RETAIL_MAX_PAYROLL_CENTS,
            totalPaidCents: stall.employment?.totalPaidCents ?? 0
        };
        return {
            type: 'MarketEmploymentAcceptedV1',
            actorId: a.actorId,
            affectedIds: [
                a.actorId
            ],
            visibility: 'PUBLIC',
            payload: {
                action: clone(a),
                employment,
                shift: {
                    personId: a.actorId,
                    acceptedAt: s.simMinute,
                    openedAt: null
                }
            }
        };
    }
    if (a.type === 'MARKET_VOLUNTEER') {
        if (shift || marketOnDuty(market, a.actorId, s.simMinute) || !present(s, a.actorId) || !sellerAvailable(s, a.actorId) || stall.stock.bread + stall.stock.apple === 0) return fail('MARKET_SHIFT_UNAVAILABLE');
        shift = {
            personId: a.actorId,
            acceptedAt: s.simMinute,
            openedAt: null
        };
    } else {
        if (shift?.personId !== a.actorId) return fail('MARKET_SHIFT_NOT_OWNED');
        if (a.type === 'MARKET_START_SHIFT') {
            if (shift.openedAt !== null || s.simMinute >= marketShiftExpires(shift) || !present(s, a.actorId) || (stall.employment?.endedAt === null ? !paidWorkerAvailable(s, a.actorId) : !sellerAvailable(s, a.actorId)) || position?.contextId !== site.contextId || !at(position.tile, site.seller) || stall.stock.bread + stall.stock.apple === 0) return fail('MARKET_SHIFT_CANNOT_OPEN');
            shift = {
                ...shift,
                openedAt: s.simMinute
            };
        } else if (a.type === 'MARKET_END_SHIFT') {
            if (stall.employment?.endedAt === null) {
                return {
                    type: 'MarketEmploymentEndedV1',
                    actorId: a.actorId,
                    affectedIds: [
                        a.actorId
                    ],
                    visibility: 'PUBLIC',
                    payload: {
                        action: clone(a),
                        refundCents: stall.employment.reservedCents
                    }
                };
            }
            shift = null;
        } else return fail('MARKET_INVALID_ACTION');
    }
    return {
        type: 'MarketShiftChangedV1',
        actorId: a.actorId,
        affectedIds: [
            a.actorId
        ],
        visibility: 'PUBLIC',
        payload: {
            action: clone(a),
            shift
        }
    };
}
export function applyMarketEvent(s, type, payload) {
    const market = s.localMarket;
    if (type === 'MarketPricingEnabledV1') {
        market.dynamicPricing = true;
        return;
    }
    const stall = market.stalls[payload.action.stallId];
    if (type === 'MarketEmploymentAcceptedV1') {
        stall.employment = clone(payload.employment);
        stall.shift = clone(payload.shift);
        s.household.balanceCents -= stall.employment.reservedCents;
        return;
    }
    if (type === 'MarketEmploymentEndedV1') {
        s.household.balanceCents += payload.refundCents;
        stall.employment.reservedCents = 0;
        stall.employment.endedAt = s.simMinute;
        stall.shift = null;
        return;
    }
    if (type === 'MarketShiftChangedV1') {
        stall.shift = clone(payload.shift);
        return;
    }
    const sale = clone(payload.receipt);
    const buyer = marketWallet(market, sale.buyerId), seller = marketWallet(market, sale.sellerId);
    stall.stock[sale.food]--;
    stall.sold[sale.food]++;
    if (market.dynamicPricing) stall.revenueCents = (stall.revenueCents ?? 0) + sale.priceCents;
    buyer.balanceCents -= sale.priceCents;
    buyer.spentCents += sale.priceCents;
    buyer.purchases++;
    seller.balanceCents += sale.feeCents;
    seller.serviceCents += sale.feeCents;
    seller.sales++;
    s.household.balanceCents += sale.priceCents - sale.feeCents;
    s.life.residents[sale.buyerId].inventory[sale.food]++;
    market.recentSales.push(sale);
    if (market.recentSales.length > MARKET_RECENT_SALES) market.recentSales.shift();
}
export function accrueRetailPayroll(before, after) {
    if (after.simMinute !== before.simMinute + 1 || !before.localMarket) return;
    for (const [id, stall] of Object.entries(before.localMarket.stalls)){
        const employment = stall.employment;
        if (!employment || employment.endedAt !== null || employment.reservedCents < RETAIL_WAGE_CENTS_PER_MINUTE || !marketSellerPresent(before, id) || stall.stock.bread + stall.stock.apple === 0) continue;
        const next = after.localMarket.stalls[id].employment;
        const wallet = marketWallet(after.localMarket, employment.personId);
        next.paidMinutes++;
        next.reservedCents -= RETAIL_WAGE_CENTS_PER_MINUTE;
        next.totalPaidCents += RETAIL_WAGE_CENTS_PER_MINUTE;
        wallet.wageCents = (wallet.wageCents ?? 0) + RETAIL_WAGE_CENTS_PER_MINUTE;
        wallet.balanceCents += RETAIL_WAGE_CENTS_PER_MINUTE;
    }
}
export function validateLocalMarket(s) {
    const market = s.localMarket;
    const buildings = Object.values(s.construction?.structures ?? {}).flatMap((building)=>{
        const site = buildingMarketSite(building);
        return site ? [
            {
                id: building.id,
                site
            }
        ] : [];
    });
    if (!market) {
        if (buildings.length) fail('MARKET_STATE_MISSING');
        return;
    }
    if (!exact(market, [
        'schemaVersion',
        'stalls',
        'wallets',
        'recentSales',
        ...market.dynamicPricing !== undefined ? [
            'dynamicPricing'
        ] : []
    ]) || market.schemaVersion !== 1 || market.dynamicPricing !== undefined && market.dynamicPricing !== true || !s.household || s.life?.schemaVersion !== 2 || !record(market.stalls) || !record(market.wallets) || !buildings.length || Object.keys(market.stalls).length !== buildings.length || !Array.isArray(market.recentSales) || market.recentSales.length > MARKET_RECENT_SALES) fail('MARKET_STATE_INVALID');
    const life = s.life;
    const assigned = new Set();
    let payroll = 0, trackedRevenue = 0;
    const received = {
        bread: 0,
        apple: 0
    }, sold = {
        bread: 0,
        apple: 0
    };
    for (const { id, site } of buildings){
        const stall = market.stalls[id];
        if (!exact(stall, [
            'stock',
            'received',
            'sold',
            'shift',
            ...stall?.employment ? [
                'employment'
            ] : [],
            ...stall?.revenueCents !== undefined ? [
                'revenueCents'
            ] : []
        ]) || !validFood(stall.stock, site.stockCapacity) || !validFood(stall.received) || !validFood(stall.sold) || stall.revenueCents !== undefined && !integer(stall.revenueCents)) fail('MARKET_STOCK_INVALID');
        if (stall.revenueCents !== undefined) trackedRevenue += stall.revenueCents;
        for (const food of foods){
            if (stall.stock[food] + stall.sold[food] !== stall.received[food]) fail('MARKET_STOCK_CONSERVATION');
            received[food] += stall.received[food];
            sold[food] += stall.sold[food];
        }
        const shift = stall.shift;
        const e = stall.employment;
        if (e) {
            if (!exact(e, [
                'proposalId',
                'personId',
                'day',
                'acceptedAt',
                'endedAt',
                'paidMinutes',
                'reservedCents',
                'totalPaidCents'
            ]) || typeof e.proposalId !== 'string' || !s.people[e.personId] || !integer(e.acceptedAt, 0, s.simMinute) || e.day !== Math.floor(e.acceptedAt / 1440) || !integer(e.paidMinutes, 0, MARKET_SHIFT_MINUTES) || !integer(e.totalPaidCents, e.paidMinutes * RETAIL_WAGE_CENTS_PER_MINUTE) || e.totalPaidCents % RETAIL_WAGE_CENTS_PER_MINUTE !== 0 || !integer(e.reservedCents, 0, RETAIL_MAX_PAYROLL_CENTS) || (e.endedAt === null ? shift?.personId !== e.personId || shift.acceptedAt !== e.acceptedAt || e.reservedCents !== RETAIL_MAX_PAYROLL_CENTS - e.paidMinutes * RETAIL_WAGE_CENTS_PER_MINUTE || (shift.openedAt === null ? e.paidMinutes !== 0 : e.paidMinutes > s.simMinute - shift.openedAt) : !integer(e.endedAt, e.acceptedAt, s.simMinute) || e.reservedCents !== 0)) fail('MARKET_EMPLOYMENT_INVALID');
            payroll += e.totalPaidCents;
        }
        if (shift !== null) {
            if (!exact(shift, [
                'personId',
                'acceptedAt',
                'openedAt'
            ]) || !s.people[shift.personId] || !integer(shift.acceptedAt, 0, s.simMinute) || shift.openedAt !== null && !integer(shift.openedAt, shift.acceptedAt, Math.min(s.simMinute, marketShiftExpires({
                ...shift,
                openedAt: null
            }) - 1))) fail('MARKET_SHIFT_INVALID');
            if (s.simMinute < marketShiftExpires(shift)) {
                if (assigned.has(shift.personId)) fail('MARKET_DUPLICATE_SHIFT');
                assigned.add(shift.personId);
            }
        }
    }
    const totalSales = sold.bread + sold.apple;
    const totalPrice = sold.bread * UNIT_PRICES_CENTS.bread + sold.apple * UNIT_PRICES_CENTS.apple;
    let commission = 0, spent = 0, purchases = 0, sales = 0, wages = 0;
    for (const [id, wallet] of Object.entries(market.wallets)){
        if (!isKnownResident(s, id) || !exact(wallet, [
            'balanceCents',
            'commissionCents',
            'serviceCents',
            'spentCents',
            'sales',
            'purchases',
            ...wallet.wageCents !== undefined ? [
                'wageCents'
            ] : []
        ]) || !Object.values(wallet).every((value)=>integer(value)) || wallet.balanceCents !== wallet.commissionCents + wallet.serviceCents + (wallet.wageCents ?? 0) - wallet.spentCents - furnishingSpent(s, 'PERSONAL', id) - toolSpent(s, 'PERSONAL', id) + toolTradeNet(s, 'PERSONAL', id) + toolServiceNet(s, 'PERSONAL', id) || wallet.commissionCents % COMMISSION_WALLET_SHARE_CENTS !== 0 || wallet.serviceCents !== wallet.sales * SELLER_FEE_CENTS) fail('MARKET_WALLET_INVALID');
        wages += wallet.wageCents ?? 0;
        commission += wallet.commissionCents;
        spent += wallet.spentCents;
        purchases += wallet.purchases;
        sales += wallet.sales;
    }
    if (wages !== payroll) fail('MARKET_PAYROLL_ACCOUNTING_INVALID');
    if (foods.some((food)=>received[food] > life.supply.delivered[food]) || commission > (s.livelihood?.earnedCents ?? 0) || (!market.dynamicPricing ? spent !== totalPrice : spent < Math.floor(totalPrice * 0.75) || spent > Math.ceil(totalPrice * 1.5) || trackedRevenue > spent) || purchases !== totalSales || sales !== totalSales || market.recentSales.length !== Math.min(totalSales, MARKET_RECENT_SALES)) fail('MARKET_ACCOUNTING_INVALID');
    let lastSeq = 0, lastMinute = 0;
    for (const sale of market.recentSales){
        const seq = typeof sale?.id === 'string' ? /^market-sale-([1-9][0-9]*)$/.exec(sale.id) : null;
        const base = isFood(sale.food) ? UNIT_PRICES_CENTS[sale.food] : 0;
        const priceOk = market.dynamicPricing ? integer(sale.priceCents, Math.floor(base * 0.75), Math.ceil(base * 1.5)) : sale.priceCents === base;
        if (!seq || !integer(Number(seq[1]), lastSeq + 1, s.version) || !exact(sale, [
            'id',
            'stallId',
            'buyerId',
            'sellerId',
            'food',
            'priceCents',
            'feeCents',
            'minute'
        ]) || !market.stalls[sale.stallId] || sale.buyerId === sale.sellerId || !market.wallets[sale.buyerId]?.purchases || !market.wallets[sale.sellerId]?.sales || !isFood(sale.food) || !priceOk || sale.feeCents !== SELLER_FEE_CENTS || !integer(sale.minute, lastMinute, s.simMinute)) fail('MARKET_RECEIPT_INVALID');
        lastSeq = Number(seq[1]);
        lastMinute = sale.minute;
    }
}
