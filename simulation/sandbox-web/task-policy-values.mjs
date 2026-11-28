/** Shared monetary work motive: proposals only, no account writes. */
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {projectFinancialPressure} from './financial-reaction-policy.mjs';
import {previewPersonalIncome} from './financial-foresight.mjs';
export const LIVELIHOOD_START_LIMIT_CENTS=59000;
export function paidWorkMotivation(household,market,personId,cottage=null,{adaptive=false,residentCount=0,livelihood=null,simMinute=null,incomePilot=false}={}){
 const cash=cottage?.residentId===personId?cottage.balanceCents:household.balanceCents;
 const legacy=()=>({eligible:cottage?.residentId===personId?cash<7200:cash<=LIVELIHOOD_START_LIMIT_CENTS||!!market&&(market.wallets[personId]?.balanceCents??0)<UNIT_PRICES_CENTS.bread,
  pressure:Math.min(18,Math.max(0,Math.floor((LIVELIHOOD_START_LIMIT_CENTS-cash)/1000))),reason:'PAID_WORK_AVAILABLE'});
 if(!adaptive||cottage?.residentId===personId)return legacy();
 const shared=projectFinancialPressure(cash,residentCount,household.pricesCents);
 const own=projectFinancialPressure(market?.wallets?.[personId]?.balanceCents??0,1,household.pricesCents);
 if(shared?.daysOfBasket==null||own?.basketCents==null)return legacy();
 const shortfall=Math.max(0,7-shared.daysOfBasket);
 const hasReceipt=Number.isSafeInteger(simMinute)&&Array.isArray(livelihood?.completed)&&livelihood.completed.some(r=>r.actorId===personId&&Math.floor(r.completedAt/1440)===Math.floor(simMinute/1440));
 // Before a market opens, a daily claim is NOT a personal savings account.
 // A personal earning opportunity is distinct from household insolvency.
 const personal=market?!!market.wallets?.[personId]&&own.daysOfBasket<1:Number.isSafeInteger(simMinute)&&Array.isArray(livelihood?.completed)&&!hasReceipt;
 const income=incomePilot&&market?.wallets?.[personId]?previewPersonalIncome({ownWallet:{balanceCents:market.wallets[personId].balanceCents},prices:household.pricesCents}):null;
 if(shortfall===0&&income?.status==='CONDITIONAL_ONLY'&&income.shortfallCents>0)return {eligible:true,pressure:income.preferenceBonus,reason:'PAID_WORK_PERSONAL_RESERVE_PILOT'};
 return {eligible:shortfall>0||personal,pressure:Math.min(18,Math.ceil(shortfall/7*18)),
  reason:shortfall>0?'PAID_WORK_HOUSEHOLD_RESERVE':personal?'PAID_WORK_PERSONAL_OPPORTUNITY':'PAID_WORK_NOT_NEEDED'};
}
export function hasReasonForPaidWork(household,market,personId,cottage=null,options){return paidWorkMotivation(household,market,personId,cottage,options).eligible;}
