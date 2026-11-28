import {nominalUtilityWaterPerDay} from './domain-house-care.js';
import {FOOD_RELIEF} from './domain-food-relief.js';
import {HUNGER_POINT_MINUTES,lifeHunger} from './domain-life-needs.js';
import {MARKET_CYCLE_MINUTES,MARKET_DAILY_OUTPUT} from './domain-market-supply-rules.js';
import {COMMISSION_COUNT} from './domain-workplace-state.js';
import {waterFlow} from './domain-water-rules.js';
import type {DomainStateV2} from './domain-v2.js';
import type {LifeStateV2} from './domain-life.js';

export function minimumDailyBasket(residents:number,prices:Record<'bread'|'apple',number>){
  const hungerPoints=residents*MARKET_CYCLE_MINUTES/HUNGER_POINT_MINUTES;
  let best:{bread:number;apple:number;cents:number}|null=null;
  for(let bread=0;bread<=MARKET_DAILY_OUTPUT.bread;bread++){
    const apple=Math.max(0,Math.ceil((hungerPoints-bread*FOOD_RELIEF.bread)/FOOD_RELIEF.apple));
    if(apple>MARKET_DAILY_OUTPUT.apple)continue;
    const cents=bread*prices.bread+apple*prices.apple;
    if(!best||cents<best.cents)best={bread,apple,cents};
  }
  return best;
}

type SupplyEvidenceInput=Pick<DomainStateV2,'household'|'livelihood'|'water'|'garden'|'simMinute'> & {
  care:DomainStateV2['houseCare'];
  life:(LifeStateV2 & {hunger:Record<string,number>})|undefined;
  residentCount:number;
};

/** Journal-derived supply check shared by admission and the public projection. */
export function projectAdmissionSupply({household,livelihood,water,care,life,garden,simMinute,residentCount}:SupplyEvidenceInput){
  if(!household||!livelihood||!care||!water||!life?.supply||!garden)return null;
  const day=MARKET_CYCLE_MINUTES,start=simMinute-2*day;
  const horizon=Math.max(water.openedAt,life.archived?.lastMinute??0,life.supply.archived?.lastMinute??0,
    garden.archived?.lastMinute??0);
  const inWindow=({minute}:{minute:number})=>minute>start&&minute<=simMinute;
  const waterCycles=water.history.filter(r=>r.kind==='RECHARGED'&&r.quantity>0&&inWindow(r)&&
    r.minute>(water.catchment?.installedAt??water.openedAt)).length;
  const {rechargePerDay,maxExtractionPerDay}=waterFlow(water);
  const utilityWaterDemand=Math.ceil(nominalUtilityWaterPerDay(residentCount+1));
  const todayBasket=minimumDailyBasket(residentCount,household.pricesCents);
  const nextBasket=minimumDailyBasket(residentCount+1,household.pricesCents);
  const blockers:string[]=[];
  if(Math.min(rechargePerDay,maxExtractionPerDay)<utilityWaterDemand)blockers.push('WATER_CAPACITY');
  if(!nextBasket)blockers.push('MARKET_CAPACITY');
  if(start<horizon||waterCycles<2)return {phase:'MEASURING' as const,waterCycles,blockers};

  const meals=life.history.filter(r=>r.kind==='EAT'&&inWindow(r));
  const allMeals=[...meals,...garden.records.filter(r=>r.type==='ATE'&&inWindow(r))];
  const visits=care.history.filter(r=>r.result==='COMPLETED'&&inWindow(r));
  const pair=[start+day,simMinute];
  const residents=Object.fromEntries(Object.keys(life.residents).map(id=>[id,{
    meals:pair.map(end=>allMeals.filter(r=>r.actorId===id&&r.minute>end-day&&r.minute<=end).length),
    toilet:pair.map(end=>visits.filter(r=>r.personId===id&&r.kind==='TOILET'&&r.minute>end-day&&r.minute<=end).length),
    showers:visits.filter(r=>r.personId===id&&r.kind==='SHOWER').length
  }]));
  const foodLoads=pair.map(end=>life.supply.history.filter(r=>r.kind==='DELIVERED'&&r.minute>end-day&&r.minute<=end).length);
  const marketArrivals=household.history.filter(r=>r.kind==='DELIVERED'&&inWindow(r)).length;
  const waterLoads=pair.map(end=>water.history.filter(r=>r.kind==='DEPOSITED'&&r.quantity>0&&r.minute>end-day&&r.minute<=end).length);
  const recurringReceipts=livelihood.completed.slice(Math.max(0,COMMISSION_COUNT-(livelihood.recurring?.archivedCompleted??0)));
  const recurringIncomeCents=recurringReceipts.filter(r=>r.completedAt>start&&r.completedAt<=simMinute).reduce((sum,r)=>sum+r.payCents,0);
  const mealsReplacementCents=meals.reduce((sum,r)=>sum+household.pricesCents[r.food],0);
  const extraCents=nextBasket&&todayBasket?2*(nextBasket.cents-todayBasket.cents):null;

  if(foodLoads.includes(0)||Object.values(residents).some(r=>r.meals.includes(0)))blockers.push('MEALS');
  if(marketArrivals===0)blockers.push('MARKET_ARRIVALS');
  if(Object.values(life.hunger).some(hunger=>hunger>=90))blockers.push('URGENT_HUNGER');
  if(waterLoads.includes(0)||care.waterRemaining<utilityWaterDemand)blockers.push('WATER_IN_HOUSE');
  if(Object.values(residents).some(r=>r.toilet.includes(0)||r.showers===0))blockers.push('SANITATION');
  if(nextBasket&&household.balanceCents<nextBasket.cents)blockers.push('CASH_RESERVE');
  if(extraCents===null||recurringIncomeCents===0||recurringIncomeCents<mealsReplacementCents+extraCents)blockers.push('RECURRING_INCOME');
  return {phase:'MEASURED' as const,from:start,to:simMinute,waterCycles,marketArrivals,foodLoads,waterLoads,residents,
    recurringIncomeCents,mealsReplacementCents,extraCents,blockers};
}

export function admissionSupply(s:DomainStateV2){
  if(s.life?.schemaVersion!==2)return null;
  const life={...s.life,hunger:Object.fromEntries(Object.keys(s.life.residents).map(id=>[id,lifeHunger(s,id)!]))};
  return projectAdmissionSupply({...s,life,care:s.houseCare,residentCount:Object.keys(s.people).length});
}
