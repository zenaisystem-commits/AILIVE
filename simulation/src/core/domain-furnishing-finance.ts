/** Canonical domain furnishing finance; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {Fund} from './domain-furnishings.js';
import {COTTAGE_START_CENTS,cottageMember} from './domain-cottage-state.js';
import {minimumDailyBasket} from './domain-admission-supply.js';
import {COMMISSION_WALLET_SHARE_CENTS} from './local-market-state.js';
import {toolSpent,toolTradeNet,toolServiceNet} from './domain-tool-state.js';
export const day=(minute:number)=>Math.floor(minute/1440);

export const list=(s:DomainStateV2)=>s.furnishings?.orders??[];

export function furnishingSpent(s:DomainStateV2,fund?:Fund,actorId?:string){
 return list(s).reduce((sum,o)=>sum+((!fund||o.fund===fund)&&(!actorId||actorId===o.actorId)?o.priceCents:0),0);
}

/** Before a local market exists, a resident may spend the same per-job share
 * of today's verified earned commissions on personal furnishings. This is a
 * claim on existing household cash, NOT newly created money or a cash wallet.
 * No previous-day allowance carries forward; the food reserve is untouchable. */
export function communityReserve(s:DomainStateV2){
 const mainCount=Object.keys(s.people).length-(s.cottage?.residentId?1:0);
 return (s.cottage&&!s.cottage.residentId?COTTAGE_START_CENTS:0)+
  (minimumDailyBasket(mainCount,s.household!.pricesCents)?.cents??Infinity);
}

export function earnedAllowance(s:DomainStateV2,id:string){
 if(s.localMarket||cottageMember(s,id))return 0;
 const today=day(s.simMinute);
 const earned=(s.livelihood?.completed??[]).filter(r=>r.actorId===id&&day(r.completedAt)===today).length*COMMISSION_WALLET_SHARE_CENTS;
 const spent=list(s).filter(o=>o.actorId===id&&o.fund==='EARNED'&&day(o.orderedAt)===today).reduce((sum,o)=>sum+o.priceCents,0);
 return Math.max(0,Math.min(earned-spent-toolSpent(s,'EARNED',id,today)+toolTradeNet(s,'EARNED',id,today)+toolServiceNet(s,'EARNED',id,today),s.household!.balanceCents-communityReserve(s)));
}
