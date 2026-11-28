import { buildingMarketSite } from './construction-catalog.js';
import { UNIT_PRICES_CENTS } from './domain-household-rules.js';
export const COMMISSION_WALLET_SHARE_CENTS = 800;
export const SELLER_FEE_CENTS = 25;
export const MARKET_SHIFT_WALK_MINUTES = 90;
export const MARKET_SHIFT_MINUTES = 90;
export const MARKET_ROLE_SALES = 3;
export const RETAIL_WAGE_CENTS_PER_MINUTE = 15;
export const RETAIL_MAX_PAYROLL_CENTS = RETAIL_WAGE_CENTS_PER_MINUTE * MARKET_SHIFT_MINUTES;
export const retailEmploymentSummary = (stallId, day)=>`Arbeitsstelle|v1|${stallId}|${day}|${RETAIL_WAGE_CENTS_PER_MINUTE}|${MARKET_SHIFT_MINUTES}`;
export const MARKET_RECENT_SALES = 24;
export const MARKET_RESTOCK_AT = 2;
export const MARKET_CARGO_DELAY_MINUTES = 120;
export function dynamicMarketUnitPrice(basePriceCents, stock, targetStock = 6) {
    const ratio = stock / Math.max(1, targetStock);
    let factor = 1.0;
    if (ratio < 0.5) factor = 1 + (0.5 - ratio) / 0.5 * 0.5;
    else if (ratio > 1.25) factor = 1 - Math.min(1, (ratio - 1.25) / 1.25) * 0.25;
    return Math.max(1, Math.round(basePriceCents * (Math.round(factor * 1000) / 1000)));
}
export function effectiveMarketPrice(market, stall, food) {
    const base = UNIT_PRICES_CENTS[food];
    if (!market?.dynamicPricing || !stall) return base;
    return dynamicMarketUnitPrice(base, stall.stock[food] ?? 0, 6);
}
const emptyFood = ()=>({
        bread: 0,
        apple: 0
    });
export function emptyStall() {
    return {
        stock: emptyFood(),
        received: emptyFood(),
        sold: emptyFood(),
        shift: null
    };
}
export function marketWallet(market, personId) {
    return market.wallets[personId] ??= {
        balanceCents: 0,
        commissionCents: 0,
        serviceCents: 0,
        spentCents: 0,
        sales: 0,
        purchases: 0
    };
}
export function marketWalletTotal(market) {
    return Object.values(market?.wallets ?? {}).reduce((total, wallet)=>total + wallet.balanceCents, 0);
}
export function marketPayrollEscrow(market) {
    return Object.values(market?.stalls ?? {}).reduce((total, stall)=>total + (stall.employment?.reservedCents ?? 0), 0);
}
export function marketFoodStock(market, food) {
    return Object.values(market?.stalls ?? {}).reduce((total, stall)=>total + stall.stock[food], 0);
}
export function marketShiftExpires(shift) {
    return shift.openedAt === null ? shift.acceptedAt + MARKET_SHIFT_WALK_MINUTES : shift.openedAt + MARKET_SHIFT_MINUTES;
}
export function marketOnDuty(market, personId, minute) {
    return Object.values(market?.stalls ?? {}).some(({ shift })=>shift?.personId === personId && minute < marketShiftExpires(shift));
}
export function marketStallAt(world, stallId) {
    const stall = world.localMarket?.stalls[stallId], building = world.construction?.structures[stallId];
    const site = building && buildingMarketSite(building);
    return stall && site ? {
        stall,
        site
    } : null;
}
