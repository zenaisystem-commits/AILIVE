export { MARKET_CYCLE_MINUTES, MARKET_DAILY_OUTPUT } from './domain-market-supply-rules.js';
export { UNIT_PRICES_CENTS, DELIVERY_MINUTES, activeDeliveryDelay } from './domain-household-rules.js';
/** One household budget and a finite outside-market contract in the canonical WorldStore.
 * No separate money database, fake wages, or instant fridge replenishment.
 * Existing worlds opt in via a journalled opening event; world identity is unchanged.
 */
import type { DomainStateV2 } from './domain-v2.js';
import type { Change } from './types.js';
import type { FoodKind, FoodAmounts } from './domain-life.js';
export declare const START_BUDGET_CENTS = 60000;
export declare const MARKET_OPENING: Readonly<FoodAmounts>;
export declare const DELIVERY_DELAY_MINUTES = 60;
export declare const MARKET_CAPACITY: Readonly<FoodAmounts>;
export declare const HOUSEHOLD_ARCHIVE_AT = 384;
export interface MarketProduction {
    lastCycle: number;
    cycles: number;
    produced: FoodAmounts;
}
export interface DeliveryDelay {
    orderId: string;
    noticedAt: number;
    deliverAfter: number;
}
export interface HouseholdOrder {
    id: string;
    orderedBy: string;
    food: FoodKind;
    quantity: number;
    amountCents: number;
    orderedAt: number;
    deliverAt: number;
}
export interface HouseholdRecord extends HouseholdOrder {
    kind: 'ORDERED' | 'DELIVERED' | 'CANCELLED';
    minute: number;
}
export interface HouseholdState {
    schemaVersion: 1;
    currency: 'EUR';
    openingBudgetCents: number;
    balanceCents: number;
    reservedCents: number;
    spentCents: number;
    pricesCents: FoodAmounts;
    marketOpening: FoodAmounts;
    marketAvailable: FoodAmounts;
    marketReserved: FoodAmounts;
    delivered: FoodAmounts;
    pending: HouseholdOrder | null;
    history: HouseholdRecord[];
    /** P2d project escrow/spend; absent in all pre-construction household journals. */
    projectReservedCents?: number;
    projectSpentCents?: number;
    /** Absent in pre-P2c journals; added only by the first verified market cycle. */
    marketProduction?: MarketProduction;
    deliveryDelay?: DeliveryDelay;
    archived?: {
        orders: number;
        delivered: FoodAmounts;
        spentCents: number;
    };
}
export type HouseholdAction = {
    type: 'HOUSEHOLD_OPEN';
    actorId: 'world';
} | {
    type: 'HOUSEHOLD_ORDER';
    actorId: string;
    food: FoodKind;
    quantity: number;
} | {
    type: 'HOUSEHOLD_DELIVER' | 'HOUSEHOLD_CANCEL' | 'HOUSEHOLD_MARKET_SUPPLY' | 'HOUSEHOLD_DELAY_DELIVERY' | 'HOUSEHOLD_ARCHIVE';
    actorId: 'world';
};
export declare function prepareHouseholdAction(s: DomainStateV2, a: HouseholdAction, legacyOrder?: boolean): Change;
export declare function applyHouseholdEvent(s: DomainStateV2, type: string, p: Record<string, any>): void;
export declare function validateHousehold(s: DomainStateV2): void;
