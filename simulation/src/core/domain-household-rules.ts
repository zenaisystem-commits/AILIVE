/** Canonical domain household rules; extracted without changing rules. */
import type {FoodAmounts} from './domain-life.js';
import type {HouseholdState} from './domain-household.js';
export const UNIT_PRICES_CENTS:Readonly<FoodAmounts>=Object.freeze({bread:225,apple:120});

export const DELIVERY_MINUTES=90;

export function activeDeliveryDelay(h:HouseholdState|undefined|null){
 return h?.deliveryDelay&&h.pending?.id===h.deliveryDelay.orderId?h.deliveryDelay:null;
}
