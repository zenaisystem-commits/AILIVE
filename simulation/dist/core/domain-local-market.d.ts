export { openBuildingMarket } from './domain-market-opening.js';
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { FoodKind } from './domain-life.js';
export type MarketAction = {
    type: 'MARKET_VOLUNTEER' | 'MARKET_START_SHIFT' | 'MARKET_END_SHIFT';
    actorId: string;
    stallId: string;
} | {
    type: 'MARKET_ACCEPT_EMPLOYMENT';
    actorId: string;
    stallId: string;
    proposalId: string;
} | {
    type: 'MARKET_BUY';
    actorId: string;
    stallId: string;
    food: FoodKind;
};
export declare function retailEmploymentOffers(s: DomainStateV2): {
    stallId: string;
    proposalId: string;
    day: number;
    status: string;
    wageCentsPerMinute: number;
    maxMinutes: number;
    maxPayrollCents: number;
}[];
export declare function marketSellerPresent(s: DomainStateV2, stallId: string): boolean;
export declare function prepareMarketAction(s: DomainStateV2, a: MarketAction): Change;
export declare function applyMarketEvent(s: DomainStateV2, type: string, payload: Record<string, any>): void;
export declare function accrueRetailPayroll(before: DomainStateV2, after: DomainStateV2): void;
export declare function validateLocalMarket(s: DomainStateV2): void;
