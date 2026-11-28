/** A5: One read-only, bounded outcome comparison for existing food actions.
 * The source must be the domain-validated lifeState().history; never a model
 * generated memory, unverified belief, rumor or an uncommitted purchase.
 * Nothing here grants new actions, changes nutritional values or world state.
 */
import {FOOD_RELIEF} from '../dist/core/domain-life.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';

export const MEAL_STRATEGY_POLICY_V1=Object.freeze({
 maxAgeMinutes:2*1440, requiredSuccesses:2, maxExaminedRecords:384
});
const validMinute=n=>Number.isSafeInteger(n)&&n>=0;
const foods=Object.keys(FOOD_RELIEF);

/** Source is the canonical life projection. Outcomes are purposely personal:
 * a failure for the chosen food invalidates earlier success until two new
 * successful meals occur. Old snapshots are not silently given more weight.
 */
export function evaluateMealStrategy({personId,simMinute,hunger,history,available,baseline,
  objective='CONSERVE_STRONGER_FOOD',pricesCents=null}={}){
 if(typeof personId!=='string'||!personId||!validMinute(simMinute)||
   !Number.isSafeInteger(hunger)||hunger<0||hunger>100||!Array.isArray(history)||
   !Array.isArray(available)||new Set(available).size!==available.length||
   available.some(food=>!foods.includes(food))||!foods.includes(baseline)||!available.includes(baseline)||
   !['CONSERVE_STRONGER_FOOD','LOWER_PURCHASE_PRICE'].includes(objective)||
   (objective==='LOWER_PURCHASE_PRICE'&&(!pricesCents||foods.some(food=>
    !Number.isSafeInteger(pricesCents[food])||pricesCents[food]<0))))
   throw new TypeError('INVALID_MEAL_STRATEGY_CONTEXT');
 const candidates=available.filter(food=>food!==baseline&&
  (objective==='LOWER_PURCHASE_PRICE'?pricesCents[food]<pricesCents[baseline]:
   FOOD_RELIEF[food]<FOOD_RELIEF[baseline])&&
  // A weaker food is never chosen if current hunger would remain urgent.
  hunger-FOOD_RELIEF[food]<FOOD_POLICY_THRESHOLD_V1)
  .sort((a,b)=>objective==='LOWER_PURCHASE_PRICE'?
   pricesCents[a]-pricesCents[b]||a.localeCompare(b):
   FOOD_RELIEF[a]-FOOD_RELIEF[b]||a.localeCompare(b));
 for(const food of candidates){
  const receipts=[],seenIds=new Set(),seenMinutes=new Set();
  let inspected=0;
  for(let i=history.length-1;i>=0&&inspected<MEAL_STRATEGY_POLICY_V1.maxExaminedRecords;i--){
   const meal=history[i];inspected++;
   if(!meal||meal.kind!=='EAT'||meal.actorId!==personId||meal.food!==food||
      !validMinute(meal.minute)||meal.minute>simMinute||
      simMinute-meal.minute>MEAL_STRATEGY_POLICY_V1.maxAgeMinutes||
      typeof meal.id!=='string'||!meal.id||!Number.isSafeInteger(meal.hungerAfter)||
      meal.hungerAfter<0||meal.hungerAfter>100)continue;
   // No duplicate evidence, including the same simulated minute.
   if(seenIds.has(meal.id)||seenMinutes.has(meal.minute))continue;
   seenIds.add(meal.id);seenMinutes.add(meal.minute);
   if(meal.hungerAfter>=FOOD_POLICY_THRESHOLD_V1)break;
   receipts.push({id:meal.id,minute:meal.minute,hungerAfter:meal.hungerAfter});
   if(receipts.length===MEAL_STRATEGY_POLICY_V1.requiredSuccesses)return {
    policyVersion:1,food,baseline,objective,
    reason:objective==='LOWER_PURCHASE_PRICE'?'LOWER_PRICE_AFTER_OWN_MEALS':'WEAKER_FOOD_CONFIRMED_SUFFICIENT',
    receipts
   };
  }
 }
 return null;
}
