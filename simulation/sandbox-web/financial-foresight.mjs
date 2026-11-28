/** Research-only cash scenarios. No ledger writes, income promises, spending vetoes
 * or authority. Callers supply only the authorized account's detached evidence. */
import {projectFinancialPressure} from './financial-reaction-policy.mjs';
import {projectResourceAwareness} from './resource-awareness.mjs';
import {COMMISSION_WALLET_SHARE_CENTS} from '../dist/core/local-market-state.js';
import {COMMISSION_PAY_CENTS,COMMISSION_MINUTES} from '../dist/core/domain-livelihood.js';
import {FOOD_RELIEF} from '../dist/core/domain-life.js';
const days=[1,3,7];
const money=n=>Number.isSafeInteger(n)&&n>=0;
const unknown=reason=>({status:'UNKNOWN',reason});
// Dues are explicitly hypothetical NEW outflows, not outstanding escrow or paid expenses.
// No canonical recurring-invoice ledger exists in this Alpha.
export function projectCashHorizons({balanceCents,foodScenarios,purchaseCents=0,scenarioDues=[]}={}){
 if(!money(balanceCents)||!money(purchaseCents)||!Array.isArray(foodScenarios)||foodScenarios.length!==3||!Array.isArray(scenarioDues)||scenarioDues.length>128)return unknown('INVALID_EVIDENCE');
 const ids=new Set();
 for(const d of scenarioDues){
  if(!d||typeof d.id!=='string'||!d.id||ids.has(d.id)||d.kind!=='NEW_UNRESERVED_SCENARIO'||!money(d.amountCents)||!money(d.dueInMinutes))return unknown('INVALID_OR_DUPLICATE_DUE');ids.add(d.id);
 }
 const horizons=[];
 for(const [i,day] of days.entries()){
  const f=foodScenarios[i];if(!f||f.days!==day||!money(f.withoutPendingCents)||!money(f.withScheduledCents)||f.withScheduledCents>f.withoutPendingCents)return unknown('INVALID_FOOD_ESTIMATE');
  const dueCents=scenarioDues.filter(d=>d.dueInMinutes<=day*1440).reduce((n,d)=>n+d.amountCents,0);
  const before=balanceCents-dueCents-f.withoutPendingCents,scheduled=balanceCents-dueCents-f.withScheduledCents;
  if(![dueCents,before,scheduled,before-purchaseCents,scheduled-purchaseCents].every(Number.isSafeInteger))return unknown('UNSAFE_TOTAL');
  horizons.push({days:day,scenarioDueCents:dueCents,foodWithoutPendingCents:f.withoutPendingCents,foodWithScheduledCents:f.withScheduledCents,
   cashWithoutPendingCents:before,cashWithScheduledCents:scheduled,afterPurchaseWithoutPendingCents:before-purchaseCents,afterPurchaseWithScheduledCents:scheduled-purchaseCents,
   discretionarySignal:before<0?'BASELINE_SHORTFALL':before-purchaseCents<0?'PURCHASE_CROSSES_RESERVE':'NO_MODELED_SHORTFALL'});
 }
 return {status:'SCENARIOS_ONLY',balanceCents,purchaseCents,currentlyAffordable:purchaseCents<=balanceCents,horizons,expectedIncomeCents:null,incomeAssumedCents:0,obligationCoverage:'HYPOTHETICAL_UNRESERVED_DUES_ONLY'};
}
export function previewHouseholdFinances({life,household,people,cottage=null,minute,purchaseCents=0,scenarioDues=[]}={}){
 if(!money(minute)||!money(household?.reservedCents)||!money(household?.projectReservedCents??0)||!money(household?.spentCents)||!money(household?.projectSpentCents??0))return unknown('INVALID_LEDGER_EVIDENCE');
 if(household.pending?(!money(household.pending.amountCents)||household.pending.amountCents!==household.reservedCents):household.reservedCents!==0)return unknown('UNRECONCILED_FOOD_ESCROW');
 const signal=projectResourceAwareness(life,household,people,cottage,minute);if(!signal)return unknown('MISSING_RESOURCE_EVIDENCE');
 const cheapest=Math.min(...['bread','apple'].map(f=>household.pricesCents[f]/FOOD_RELIEF[f]));
 const stockPoints=['bread','apple'].reduce((n,f)=>n+(signal.ready[f]+signal.depot[f]+signal.cargo[f])*FOOD_RELIEF[f],0);
 const foodScenarios=signal.horizons.map(h=>{
  const withoutPendingCents=Math.ceil(Math.max(0,h.days*signal.dailyPoints-stockPoints)*cheapest);
  const due=signal.pendingDueInMinutes;
  // Due means expected depot arrival, not guaranteed accessible meals.
  return {days:h.days,withoutPendingCents,withScheduledCents:household.pending&&money(due)&&due<=h.days*1440?Math.min(withoutPendingCents,h.foodCostLowerBoundCents):withoutPendingCents};
 });
 const result=projectCashHorizons({balanceCents:household.balanceCents,foodScenarios,purchaseCents,scenarioDues});if(result.status==='UNKNOWN')return result;
 return {...result,scope:'SHARED_HOUSEHOLD',foodEscrowCents:household.reservedCents,projectEscrowCents:household.projectReservedCents??0,foodSpentCents:household.spentCents,projectSpentCents:household.projectSpentCents??0,pendingDueInMinutes:signal.pendingDueInMinutes,readyDays:signal.readyDays,stockDays:signal.stockDays,foodEstimate:'NOMINAL_PRICE_LOWER_BOUND_NOT_ACCESS_OR_FULL_LIVING_COST'};
}
export function previewPersonalFinances({ownWallet,prices,purchaseCents=0,scenarioDues=[]}={}){
 const pressure=projectFinancialPressure(ownWallet?.balanceCents,1,prices);
 if(!pressure||!money(pressure.basketCents))return unknown('MISSING_OWN_WALLET_OR_PRICES');
 const foodScenarios=days.map(day=>({days:day,withoutPendingCents:day*pressure.basketCents,withScheduledCents:day*pressure.basketCents}));
 const result=projectCashHorizons({balanceCents:ownWallet.balanceCents,foodScenarios,purchaseCents,scenarioDues});
 return result.status==='UNKNOWN'?result:{...result,scope:'OWN_WALLET',foodEstimate:'HYPOTHETICAL_SELF_FUNDED_BASKET_NOT_ACTUAL_PERSONAL_EXPENSE',basketCents:pressure.basketCents};
}

/** Experimental preference, not a spending limit. Only detached own-wallet evidence.
 * A hypothetical self-funded food basket is not an actual personal obligation.
 * A fixed soft penalty is intentionally not a personality trait or learned belief. */
export function discretionaryPurchasePreference({ownWallet,prices,product}={}){
 if(product?.kind!=='decoration'||product.affordanceActive!==false||!money(product.priceCents))return {penalty:0,reason:'OUTSIDE_OPTIONAL_DECORATION'};
 const forecast=previewPersonalFinances({ownWallet,prices,purchaseCents:product.priceCents});
 if(forecast.status==='UNKNOWN')return {penalty:0,reason:'UNKNOWN_EVIDENCE'};
 if(!forecast.currentlyAffordable)return {penalty:0,reason:'AFFORDABILITY_EXTERNAL'};
 const signal=forecast.horizons.find(h=>h.days===3).discretionarySignal;
 return {penalty:signal==='NO_MODELED_SHORTFALL'?0:8,reason:signal};
}

/** Conditional single-commission scenario for an existing own market wallet.
 * Never treats the gross commission or a future payment as available cash. */
export function previewPersonalIncome({ownWallet,prices}={}){
 const forecast=previewPersonalFinances({ownWallet,prices});
 if(forecast.status==='UNKNOWN')return forecast;
 const reserveCents=forecast.horizons.find(h=>h.days===3).foodWithoutPendingCents;
 const balanceCents=forecast.balanceCents;
 const after=balanceCents+COMMISSION_WALLET_SHARE_CENTS;
 if(!Number.isSafeInteger(after))return unknown('UNSAFE_TOTAL');
 const shortfallCents=Math.max(0,reserveCents-balanceCents);
 return {status:'CONDITIONAL_ONLY',balanceCents,reserveCents,shortfallCents,
  personalPayCents:COMMISSION_WALLET_SHARE_CENTS,otherAccountPayCents:COMMISSION_PAY_CENTS-COMMISSION_WALLET_SHARE_CENTS,
  requiredWorkMinutes:COMMISSION_MINUTES,conditionalBalanceCents:after,
  conditionalShortfallCents:Math.max(0,reserveCents-after),incomeAssumedCents:0,
  preferenceBonus:Math.min(6,Math.ceil(6*shortfallCents/reserveCents))};
}
