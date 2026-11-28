/** Deterministic planning estimates, not another inventory or account.
 * Shared food only: privately carried food and market stock cannot be assumed
 * available to everyone. The domain's broader order ceiling remains binding. */
import {FOOD_RELIEF,HUNGER_POINT_MINUTES} from '../dist/core/domain-life.js';
import {activeDeliveryDelay,MARKET_DAILY_OUTPUT} from '../dist/core/domain-household.js';
import {projectFinancialPressure} from './financial-reaction-policy.mjs';
const foods=['bread','apple'];
const nonnegative=v=>Number.isSafeInteger(v)&&v>=0;
const points=stock=>foods.reduce((n,f)=>n+stock[f]*FOOD_RELIEF[f],0);
export function projectResourceAwareness(life,household,people,cottage=null,minute=null){
 if(!life?.supply||!household||!Array.isArray(people))return null;
 const count=people.filter(p=>p.id!==cottage?.residentId).length;
 const financial=projectFinancialPressure(household.balanceCents,count,household.pricesCents);
 if(!financial)return null;
 const ready={},depot={},cargo={},pending={};
 for(const f of foods){
  ready[f]=life.fridge?.stock?.[f];depot[f]=life.supply.remaining?.[f];
  cargo[f]=life.supply.task?.phase==='DELIVER'&&life.supply.task.food===f?life.supply.task.quantity:0;
  pending[f]=household.pending?.food===f?household.pending.quantity:0;
  if(![ready[f],depot[f],cargo[f],pending[f]].every(nonnegative))return null;
 }
 const dailyPoints=count*1440/HUNGER_POINT_MINUTES;
 const readyPoints=points(ready),stockPoints=readyPoints+points(depot)+points(cargo),pendingPoints=points(pending);
 const plannedPoints=stockPoints+pendingPoints;
 const days=financial.daysOfBasket;
 // Smaller purchases when cash is scarce. Ready stock and depot stock are
 // deliberately separate: a depot surplus cannot satisfy an immediate meal.
 const targetDays=days===null?1:days<3?1:3;
 const targetPoints=dailyPoints*targetDays;
 const gap=Math.max(0,targetPoints-plannedPoints);
 const availablePrices=foods.map(f=>household.pricesCents[f]/FOOD_RELIEF[f]);
 // Price-based lower bound only; no future wages, personal inventory, garden,
 // shipping delays or price changes are assumed in the estimate.
 const cheapest=Math.min(...availablePrices);
 const horizons=[1,3,7].map(d=>{
  const uncoveredPoints=Math.max(0,d*dailyPoints-plannedPoints);
  const foodCostLowerBoundCents=Math.ceil(uncoveredPoints*cheapest);
  return {days:d,uncoveredPoints,foodCostLowerBoundCents,cashAfterFoodLowerBoundCents:household.balanceCents-foodCostLowerBoundCents};
 });
 const due=household.pending?(activeDeliveryDelay(household)?.deliverAfter??household.pending.deliverAt):null;
 return {kind:'NOMINAL_SHARED_FOOD_V1',residentCount:count,dailyPoints,ready,depot,cargo,pending,
  readyDays:readyPoints/dailyPoints,stockDays:stockPoints/dailyPoints,includingPendingDays:plannedPoints/dailyPoints,
  pendingDueInMinutes:Number.isFinite(due)&&Number.isFinite(minute)?Math.max(0,due-minute):null,
  financial,targetDays,targetPoints,gapPoints:gap,logisticsNeeded:readyPoints<dailyPoints/2&&stockPoints>readyPoints,
  financialPressure:days===null?'UNKNOWN':days<1?'CRITICAL':days<3?'TIGHT':'NORMAL',
  horizons,marketDailyCapacityPoints:points(MARKET_DAILY_OUTPUT),expectedIncomeCents:null};
}
/** An offer remains subject to the existing domain ceiling, price, stock and
 * funds. Sort by price per unit of relief, not the raw count of each food. */
export function rankResourcePurchases(signal,options,prices){
 if(!signal||signal.gapPoints<=0)return [];
 return options.filter(o=>o.onHand<=o.threshold&&o.available>0&&o.affordable>0)
  .map(o=>({...o,quantity:Math.min(12,o.available,o.affordable,Math.ceil(signal.gapPoints/FOOD_RELIEF[o.food]))}))
  .filter(o=>o.quantity>0)
  .sort((a,b)=>prices[a.food]/FOOD_RELIEF[a.food]-prices[b.food]/FOOD_RELIEF[b.food]||a.food.localeCompare(b.food));
}

/** Research-only coordination preference. Preserve eligible offers, quantities,
 * canonical admission and total-gap calculation. No promise that a pending
 * delivery reaches a current collector in time. No dietary necessity inferred.
 */
export function preferCoordinatedPurchases(signal, ranked, prices, task){
 if(!signal||!Array.isArray(ranked)||ranked.length<2||task?.phase!=='COLLECT'||
  !foods.includes(task.food)||signal.financialPressure!=='NORMAL')return ranked;
 const first=ranked[0],candidate=ranked.find(o=>o.food===task.food);
 if(!candidate||candidate===first||!foods.includes(first.food))return ranked;
 const f=candidate.food,other=first.food;
 const stock=food=>signal.ready[food]+signal.depot[food]+signal.cargo[food]+signal.pending[food];
 const values=[signal.ready[f],signal.ready[other],stock(f),stock(other),prices[f],prices[other],candidate.quantity,signal.financial?.balanceCents,signal.financial?.basketCents];
 if(!values.every(nonnegative)||prices[f]===0||prices[other]===0||candidate.quantity===0||!signal.financial.basketCents)return ranked;
 // An empty ready slot alone is not a reason to buy. Require a material
 // imbalance in nominal relief and an existing collection commitment.
 if(signal.ready[f]!==0||signal.ready[other]===0||stock(f)>=4||stock(other)*FOOD_RELIEF[other]<2*stock(f)*FOOD_RELIEF[f])return ranked;
 // At most 20% premium per relief point, and keep three days of cash reserve.
 if(prices[f]*FOOD_RELIEF[other]*100>prices[other]*FOOD_RELIEF[f]*120||
   signal.financial.balanceCents-candidate.quantity*prices[f]<3*signal.financial.basketCents)return ranked;
 return [candidate,...ranked.filter(o=>o!==candidate)];
}
