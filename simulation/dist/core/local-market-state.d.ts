import type { FoodAmounts, FoodKind } from './domain-life.js';
export declare const COMMISSION_WALLET_SHARE_CENTS = 800;
export declare const SELLER_FEE_CENTS = 25;
export declare const MARKET_SHIFT_WALK_MINUTES = 90;
export declare const MARKET_SHIFT_MINUTES = 90;
export declare const MARKET_ROLE_SALES = 3;
export declare const RETAIL_WAGE_CENTS_PER_MINUTE = 15;
export declare const RETAIL_MAX_PAYROLL_CENTS: number;
export declare const retailEmploymentSummary: (stallId: string, day: number) => string;
export interface RetailEmployment {
    proposalId: string;
    personId: string;
    day: number;
    acceptedAt: number;
    endedAt: number | null;
    paidMinutes: number;
    reservedCents: number;
    totalPaidCents: number;
}
export declare const MARKET_RECENT_SALES = 24;
export declare const MARKET_RESTOCK_AT = 2;
export declare const MARKET_CARGO_DELAY_MINUTES = 120;
export interface MarketWallet {
    balanceCents: number;
    commissionCents: number;
    serviceCents: number;
    wageCents?: number;
    spentCents: number;
    sales: number;
    purchases: number;
}
export interface MarketShift {
    personId: string;
    acceptedAt: number;
    openedAt: number | null;
}
export interface MarketStall {
    stock: FoodAmounts;
    received: FoodAmounts;
    sold: FoodAmounts;
    shift: MarketShift | null;
    employment?: RetailEmployment;
}
export interface MarketSale {
    id: string;
    stallId: string;
    buyerId: string;
    sellerId: string;
    food: FoodKind;
    priceCents: number;
    feeCents: number;
    minute: number;
}
export interface LocalMarketState {
    schemaVersion: 1;
    stalls: Record<string, MarketStall>;
    wallets: Record<string, MarketWallet>;
    recentSales: MarketSale[];
}
export declare function emptyStall(): MarketStall;
export declare function marketWallet(market: LocalMarketState, personId: string): MarketWallet;
export declare function marketWalletTotal(market?: LocalMarketState | null): number;
export declare function marketPayrollEscrow(market?: LocalMarketState | null): number;
export declare function marketFoodStock(market: LocalMarketState | null | undefined, food: FoodKind): number;
export declare function marketShiftExpires(shift: MarketShift): number;
export declare function marketOnDuty(market: LocalMarketState | undefined | null, personId: string, minute: number): boolean;
export declare function marketStallAt(world: {
    localMarket?: LocalMarketState;
    construction?: {
        structures: Record<string, {
            blueprintId: string;
            footprint: {
                x: number;
                y: number;
            };
        }>;
    };
}, stallId: string): {
    stall: MarketStall;
    site: {
        contextId: "park";
        stockCapacity: number;
        seller: {
            x: number;
            y: number;
        };
        counter: {
            x: number;
            y: number;
        };
        delivery: {
            x: number;
            y: number;
        };
    };
} | null;
