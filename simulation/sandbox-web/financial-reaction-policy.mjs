/** Read-only affordability signal, not another account or a spending permission.
 * Personal market wallets are real money; earned daily claims are not savings.
 * The existing domain basket is reused as a provisional one-day planning target.
 */
import {minimumDailyBasket} from '../dist/core/domain-admission-supply.js';
export function projectFinancialPressure(balanceCents,people,prices){
 if(!Number.isSafeInteger(balanceCents)||balanceCents<0||!Number.isSafeInteger(people)||people<1||!prices||!['bread','apple'].every(k=>Number.isSafeInteger(prices[k])&&prices[k]>0))return null;
 const basket=minimumDailyBasket(people,prices);
 if(!basket||basket.cents<=0)return {balanceCents,basketCents:null,discretionaryCents:null,daysOfBasket:null};
 return {balanceCents,basketCents:basket.cents,discretionaryCents:Math.max(0,balanceCents-basket.cents),daysOfBasket:balanceCents/basket.cents};
}
/** Optional purchases only. No hidden access to other residents' wallets.
 * Missing evidence keeps legacy behavior; domain authorization still applies.
 */
export function discretionaryFurnitureBudget(world,actorId,budget){
 const wallet=world.localMarketState?.()?.wallets?.[actorId];
 if(!wallet)return budget;
 const signal=projectFinancialPressure(wallet.balanceCents,1,world.householdState?.()?.pricesCents);
 return signal?.discretionaryCents==null?budget:Math.min(budget,signal.discretionaryCents);
}
