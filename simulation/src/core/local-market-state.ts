import {buildingMarketSite} from './construction-catalog.js';
import {UNIT_PRICES_CENTS} from './domain-household-rules.js';
import type {FoodAmounts,FoodKind} from './domain-life.js';

export const COMMISSION_WALLET_SHARE_CENTS=800;
export const SELLER_FEE_CENTS=25;
export const MARKET_SHIFT_WALK_MINUTES=90;
export const MARKET_SHIFT_MINUTES=90;
export const MARKET_ROLE_SALES=3;
// A consent-backed, single-day retail employment offer. Legacy shifts remain
// commission-only. The existing commission is an additional sales bonus.
export const RETAIL_WAGE_CENTS_PER_MINUTE=15;
export const RETAIL_MAX_PAYROLL_CENTS=RETAIL_WAGE_CENTS_PER_MINUTE*MARKET_SHIFT_MINUTES;
export const retailEmploymentSummary=(stallId:string,day:number)=>`Arbeitsstelle|v1|${stallId}|${day}|${RETAIL_WAGE_CENTS_PER_MINUTE}|${MARKET_SHIFT_MINUTES}`;
export interface RetailEmployment {
 proposalId:string;personId:string;day:number;acceptedAt:number;endedAt:number|null;
 paidMinutes:number;reservedCents:number;totalPaidCents:number;
}
export const MARKET_RECENT_SALES=24;
export const MARKET_RESTOCK_AT=2;
export const MARKET_CARGO_DELAY_MINUTES=120;

export interface MarketWallet {
 balanceCents:number;commissionCents:number;serviceCents:number;wageCents?:number;spentCents:number;sales:number;purchases:number;
}
export interface MarketShift {personId:string;acceptedAt:number;openedAt:number|null;}
export interface MarketStall {
 stock:FoodAmounts;received:FoodAmounts;sold:FoodAmounts;shift:MarketShift|null;employment?:RetailEmployment;revenueCents?:number;
}
export interface MarketSale {
 id:string;stallId:string;buyerId:string;sellerId:string;food:FoodKind;
 priceCents:number;feeCents:number;minute:number;
}
export interface LocalMarketState {
 schemaVersion:1;stalls:Record<string,MarketStall>;wallets:Record<string,MarketWallet>;recentSales:MarketSale[];dynamicPricing?:boolean;
}

/** Bounded deterministic dynamic market price in integer cents ([0.75x, 1.5x]). */
export function dynamicMarketUnitPrice(basePriceCents:number,stock:number,targetStock=6):number{
 const ratio=stock/Math.max(1,targetStock);
 let factor=1.0;
 if(ratio<0.5)factor=1+((0.5-ratio)/0.5)*0.5;
 else if(ratio>1.25)factor=1-Math.min(1,(ratio-1.25)/1.25)*0.25;
 return Math.max(1,Math.round(basePriceCents*(Math.round(factor*1000)/1000)));
}
export function effectiveMarketPrice(market:LocalMarketState|null|undefined,stall:MarketStall|null|undefined,food:FoodKind):number{
 const base=UNIT_PRICES_CENTS[food];
 if(!market?.dynamicPricing||!stall)return base;
 return dynamicMarketUnitPrice(base,stall.stock[food]??0,6);
}

const emptyFood=():FoodAmounts=>({bread:0,apple:0});
export function emptyStall():MarketStall{
 return {stock:emptyFood(),received:emptyFood(),sold:emptyFood(),shift:null};
}
export function marketWallet(market:LocalMarketState,personId:string){
 return market.wallets[personId]??={balanceCents:0,commissionCents:0,serviceCents:0,spentCents:0,sales:0,purchases:0};
}
export function marketWalletTotal(market?:LocalMarketState|null){
 return Object.values(market?.wallets??{}).reduce((total,wallet)=>total+wallet.balanceCents,0);
}
export function marketPayrollEscrow(market?:LocalMarketState|null){
 return Object.values(market?.stalls??{}).reduce((total,stall)=>total+(stall.employment?.reservedCents??0),0);
}
export function marketFoodStock(market:LocalMarketState|null|undefined,food:FoodKind){
 return Object.values(market?.stalls??{}).reduce((total,stall)=>total+stall.stock[food],0);
}
export function marketShiftExpires(shift:MarketShift){
 return shift.openedAt===null?shift.acceptedAt+MARKET_SHIFT_WALK_MINUTES:shift.openedAt+MARKET_SHIFT_MINUTES;
}
export function marketOnDuty(market:LocalMarketState|undefined|null,personId:string,minute:number){
 return Object.values(market?.stalls??{}).some(({shift})=>shift?.personId===personId&&minute<marketShiftExpires(shift));
}
export function marketStallAt(world:{localMarket?:LocalMarketState;construction?:{structures:Record<string,{blueprintId:string;footprint:{x:number;y:number}}>}},
 stallId:string){
 const stall=world.localMarket?.stalls[stallId],building=world.construction?.structures[stallId];
 const site=building&&buildingMarketSite(building);
 return stall&&site?{stall,site}:null;
}
