/** Canonical domain market supply rules; extracted without changing rules. */
import type {FoodAmounts} from './domain-life.js';
// A small, explicitly modelled off-site production cycle. It creates an offer
// at the external market, never food at the house; purchases still cost money.
export const MARKET_CYCLE_MINUTES=1440;

export const MARKET_DAILY_OUTPUT:Readonly<FoodAmounts>=Object.freeze({bread:12,apple:12});
