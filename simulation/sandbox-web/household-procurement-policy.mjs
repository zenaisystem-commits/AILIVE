/** Grounded purchase proposals. A shortage creates an opportunity, not a scripted delivery.
 * WorldStore checks funds and availability; delivery only after the contract deadline.
 */
import {UNIT_PRICES_CENTS,MARKET_CYCLE_MINUTES,MARKET_CAPACITY,HOUSEHOLD_ARCHIVE_AT,activeDeliveryDelay} from '../dist/core/domain-household.js';
import {projectResourceAwareness,rankResourcePurchases,preferCoordinatedPurchases} from './resource-awareness.mjs';
import {marketFoodStock} from '../dist/core/local-market-state.js';
const TOTAL_REORDER_POINT=52;
const BATCH=12;
const unavailable=new Set(['HOUSEHOLD_ORDER_NOT_AVAILABLE','HOUSEHOLD_SUPPLY_SUFFICIENT',
 'HOUSEHOLD_MARKET_EMPTY','HOUSEHOLD_INSUFFICIENT_FUNDS','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY','FOUNDER_MANDATE_REQUIRED','FOUNDER_REQUIRED']);
const onHand=(life,food,market,cottage)=>life.fridge.stock[food]+life.supply.remaining[food]+marketFoodStock(market,food)+
 Object.entries(life.residents).reduce((n,[id,r])=>n+(id===cottage?.residentId?0:r.inventory[food]),0)+
 (life.supply.task?.phase==='DELIVER'&&life.supply.task.food===food?life.supply.task.quantity:0);
export function projectPurchaseOpportunities(life,household,people,market=null,cottage=null){
 if(!life?.supply||!household)return [];
 return ['bread','apple'].map(food=>({food,onHand:onHand(life,food,market,cottage),
  threshold:TOTAL_REORDER_POINT,available:household.marketAvailable[food],
  affordable:Math.floor(household.balanceCents/UNIT_PRICES_CENTS[food]),
  pending:household.pending?.food===food,
  candidateCount:people.filter(p=>p.id!==cottage?.residentId).length}));
}
export function dispatchHouseholdProcurement(world,{delayFirstDelivery=false,resourceAwareness=false,coordinationPilot=false}={}){
 const h=world.householdState(),life=world.lifeState();if(!h||!life?.supply)return;
 const cottage=world.cottageState?.();
 const snap=world.frame();
 if((h.history?.length??0)>=HOUSEHOLD_ARCHIVE_AT){
  world.householdControl({idempotencyKey:`household-control-archive-${snap.worldVersion}`,
   expectedVersion:snap.worldVersion,action:{type:'HOUSEHOLD_ARCHIVE'}});
  return;
 }
 // Only the trusted host can record a daily outside production batch. This
 // neither spends household funds nor puts food in a fridge or depot.
 const cycle=Math.floor(snap.simMinute/MARKET_CYCLE_MINUTES);
 const space=['bread','apple'].some(f=>h.marketAvailable[f]+h.marketReserved[f]+(cottage?.marketReserved[f]??0)<MARKET_CAPACITY[f]);
 if(cycle>0&&cycle>(h.marketProduction?.lastCycle??0)&&space){
  world.householdControl({idempotencyKey:`household-control-market-${cycle}-${snap.worldVersion}`,
   expectedVersion:snap.worldVersion,action:{type:'HOUSEHOLD_MARKET_SUPPLY'}});
  return;
 }
 if(h.pending){
  if(delayFirstDelivery&&!h.deliveryDelay){
   world.householdControl({idempotencyKey:`household-control-delay-${h.pending.id}`,
    expectedVersion:snap.worldVersion,action:{type:'HOUSEHOLD_DELAY_DELIVERY'}});
   return;
  }
  if(snap.simMinute<(activeDeliveryDelay(h)?.deliverAfter??h.pending.deliverAt))return;
  world.householdControl({idempotencyKey:`household-control-arrival-${h.pending.id}`,
   expectedVersion:snap.worldVersion,action:{type:'HOUSEHOLD_DELIVER'}});return;
 }
 const raw=projectPurchaseOpportunities(life,h,snap.residents,world.localMarketState?.(),cottage);
 const signal=resourceAwareness?projectResourceAwareness(life,h,snap.residents,cottage,snap.simMinute):null;
 const ranked=signal?rankResourcePurchases(signal,raw,h.pricesCents):raw
  .filter(o=>o.onHand<=o.threshold&&o.available>0&&o.affordable>0)
  .sort((a,b)=>a.onHand-b.onHand||a.food.localeCompare(b.food));
 const options=coordinationPilot?preferCoordinatedPurchases(signal,ranked,h.pricesCents,life.supply.task):ranked;
 if(!options.length)return;
 const care=world.careState(),water=world.waterState();
 const government=world.governanceState?.();
 let available=snap.residents.filter(p=>p.localTile&&!p.transit&&
  p.id!==cottage?.residentId&&
  p.id!==water?.task?.actorId&&p.id!==life.supply.task?.actorId&&
  care?.session?.personId!==p.id)
  .sort((a,b)=>Number(b.id===government?.leaderId)-Number(a.id===government?.leaderId)||a.id.localeCompare(b.id));
 // Opt-in only: a concrete affordable shortage can motivate a founder to
 // volunteer for a short procurement shift. No appointment by the host, no
 // implicit renewal, no grant for a non-founder or a different scope.
 const authority=world.founderAuthorityState?.();
 if(authority){
  available=available.filter(p=>authority.founderIds.includes(p.id));
  const active=id=>(authority.mandates[id]?.PROCUREMENT??-1)>snap.simMinute;
  if(!authority.founderIds.some(active)){
   const willing=available.filter(p=>p.activity==='WAIT'&&!p.localGoal).map(p=>{
    const profile=world.npc(p.id).personality(),t=profile?.traits;
    const score=t?t.initiative+t.persistence-t.quietPreference:-Infinity;
    return {id:p.id,score};
   }).filter(p=>p.score>=5).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
   if(willing.length){
    const id=willing[0].id;
    world.npc(id).submit({idempotencyKey:`founder-food-duty-${id}-${snap.worldVersion}`,expectedVersion:snap.worldVersion,
     action:{type:'FOUNDER_MANDATE_SET',actorId:id,scope:'PROCUREMENT',expiresAt:snap.simMinute+60}});
   }
   return; // The next pass observes the committed mandate and may order.
  }
  available=available.filter(p=>active(p.id));
 }
 // An unavailable first choice does not end the procurement decision: try
 // another affordable, stocked food. Each proposal still needs authorization.
 for(const o of options){
  const batch=government?.style==='BUILD'&&o.onHand>30?8:BATCH;
  const quantity=Math.min(batch,o.available,o.affordable,o.quantity??BATCH);
  if(quantity<1)continue;
  for(const p of available){
   try {
    world.npc(p.id).submit({idempotencyKey:`household-order-${p.id}-${o.food}-${snap.worldVersion}`,
     expectedVersion:snap.worldVersion,action:{type:'HOUSEHOLD_ORDER',actorId:p.id,food:o.food,quantity}});
    return;
   }catch(e){if(!unavailable.has(e.code))throw e;}
  }
 }
}
