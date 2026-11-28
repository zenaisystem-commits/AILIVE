/** Canonical domain household rules; extracted without changing rules. */
import type { FoodAmounts } from './domain-life.js';
import type { HouseholdState } from './domain-household.js';
export declare const UNIT_PRICES_CENTS: Readonly<FoodAmounts>;
export declare const DELIVERY_MINUTES = 90;
export declare function activeDeliveryDelay(h: HouseholdState | undefined | null): import("./domain-household.js").DeliveryDelay | null;
