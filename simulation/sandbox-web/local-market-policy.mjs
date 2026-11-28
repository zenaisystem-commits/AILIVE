import {gardenJobs} from '../dist/core/domain-garden.js';
import {buildingMarketSite,parcelById} from '../dist/core/construction-catalog.js';
import {UNIT_PRICES_CENTS} from '../dist/core/domain-household.js';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';
import {MARKET_RESTOCK_AT,MARKET_ROLE_SALES,MARKET_SHIFT_MINUTES,MARKET_SHIFT_WALK_MINUTES,marketShiftExpires,effectiveMarketPrice} from '../dist/core/local-market-state.js';
import {careBusy,careClosedFor} from './care-view.mjs';
import {findFoodApproach} from './food-approach.mjs';
import {previewApproach,previewRoute} from './route-preview.mjs';
import {evaluateMealStrategy} from './meal-strategy-learning.mjs';
import {evaluateSpecialistCoverage} from './economy-sfc.mjs';

const FOODS=Object.keys(UNIT_PRICES_CENTS);
const FOOD_LABEL={bread:'Brot',apple:'Apfel'};
// Buying a portable meal can be a deliberate early provision decision. The
// kitchen remains free and wins whenever its route is similarly short; the
// shopper still needs a wallet, real stock, a route, and an actual seller.
// Do not couple the buying threshold to the higher emergency-eating threshold.
export const SHOPPING_INTEREST_HUNGER=56;
const SHOP_HUNGER=SHOPPING_INTEREST_HUNGER;
export const KITCHEN_TRAVEL_MARGIN=4;
// A volunteer is committing to a real encounter, not a guaranteed 90-minute
// shift. The domain already permits a shift to end early when needs become
// urgent. Requiring a full shift beforehand caused the market to stay closed
// even with a funded customer and a reachable counter in the P07 household.
// Buyer and seller can walk concurrently; allow a small handover margin.
const SALE_HANDOVER_MARGIN_MINUTES=8;
const NEAR_ARRIVAL_MINUTES=15;
function sellerCanServeBuyer({hunger,bladder,hygiene,sellerSteps,buyerSteps}){
 const horizon=Math.max(sellerSteps,buyerSteps)+SALE_HANDOVER_MARGIN_MINUTES;
 // An extra tick allows for unknown position within the need's 15/25/30-minute
 // increment interval. Never schedule a likely-urgent worker merely for sales.
 return hunger+Math.ceil(horizon/30)+1<FOOD_POLICY_THRESHOLD_V1&&
   bladder+Math.ceil(horizon/15)+1<85&&
   hygiene-Math.ceil(horizon/25)-1>43;
}
const equalTile=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const hasStock=stall=>FOODS.some(food=>stall.stock[food]>0);
const price=(food,market=null,stall=null)=>effectiveMarketPrice(market,stall,food);
const canPay=(market,id,food,stall=null)=>(market.wallets[id]?.balanceCents??0)>=price(food,market,stall);
const SOFT_ERRORS=new Set(['MARKET_SHIFT_UNAVAILABLE','MARKET_SHIFT_CANNOT_OPEN','MARKET_SHIFT_NOT_OWNED','MARKET_CLOSED',
 'MARKET_EMPLOYMENT_NOT_AUTHORIZED','MARKET_EMPLOYMENT_ALREADY_USED','MARKET_PAYROLL_FUNDS','MARKET_NOT_AT_COUNTER','MARKET_OUT_OF_STOCK','MARKET_INSUFFICIENT_FUNDS','MARKET_INVENTORY_FULL',
 'LOCAL_BUSY','LOCAL_SPACE_INVALID','ACTION_BUSY','CONTEXT_BUSY','CONTACT_BUSY']);

function submit(world,personId,action){
 const expectedVersion=world.frame().worldVersion;
 try{
  return world.npc(personId).submit({expectedVersion,idempotencyKey:`market-${personId}-${expectedVersion}`,
   action:{...action,actorId:personId}});
 }catch(error){
  if(!SOFT_ERRORS.has(error?.code))throw error;
  return null;
 }
}

function locations(world,market){
 return Object.values(world.constructionState()?.structures??{}).flatMap(building=>{
  const stall=market.stalls[building.id],site=buildingMarketSite(building);
  return stall&&site?[{id:building.id,label:building.label,parcelLabel:parcelById(building.parcelId)?.label??null,stall,site}]:[];
 });
}

/** Read-only, reproducible reasons for a stall's current demand. A count is
 * evidence of present eligibility, never a promise that someone will buy. */
export function explainMarketDemand(world,market,stand,layout=null){
 const {id,stall,site}=stand;
 const frame=world.frame(),life=world.lifeState?.();
 if(!life)return null;
 const foods=FOODS.filter(food=>stall.stock[food]>0);
 const funded=frame.residents.filter(person=>person.id!==stall.shift?.personId&&
   foods.some(food=>canPay(market,person.id,food)));
 const hungryFunded=funded.filter(person=>
   (life.hunger[person.id]??0)>=SHOP_HUNGER&&
   (life.residents[person.id]?.inventory.bread??0)+(life.residents[person.id]?.inventory.apple??0)===0);
 const moving=hungryFunded.filter(person=>person.localGoal||person.transit);
 const occupied=new Set([life.supply?.task?.actorId,world.livelihoodState?.()?.active?.actorId,
  world.waterState?.()?.task?.actorId,...gardenJobs(world.gardenState?.()).map(j=>j.actorId)]);
 const committed=hungryFunded.filter(person=>occupied.has(person.id)||
  world.constructionWorkerOnDuty?.(person.id)||world.marketWorkerOnDuty?.(person.id)||
  careBusy(world.careState?.(),person.id));
 const candidates=layout?purchaseCandidates(world,layout,market,[stand]):null;
 const staffing=layout?explainMarketStaffing(world,layout,stand):null;
 const traveling=stall.shift?hungryFunded.filter(person=>equalTile(person.localGoal,site.counter)):[];
 const waiting=stall.shift?hungryFunded.filter(person=>!person.localGoal&&equalTile(person.localTile,site.counter)):[];
 let reason;
 if(!foods.length)reason='Keine Ware am Marktstand';
 else if(!funded.length)reason='Kein anderer Bewohner hat genug persönliches Guthaben';
 else if(!hungryFunded.length)reason='Kein zahlungsfähiger Bewohner hat aktuell Kaufbedarf';
 else if(waiting.length)reason='Käufer wartet an der Theke auf die Verkaufskraft';
 else if(traveling.length)reason='Käufer ist auf dem Weg zur Theke';
 else if(candidates&&!candidates.length&&committed.length===hungryFunded.length)
  reason='Kaufinteressierte sind noch in anderen Tätigkeiten gebunden';
 else if(candidates&&!candidates.length&&moving.length===hungryFunded.length)
  reason='Kaufinteressierte sind auf anderen Wegen unterwegs';
 else if(candidates&&!candidates.length)
  reason='Derzeit kein freier, lohnender Kaufweg: Küche, Aufgaben oder Thekenzugang haben Vorrang';
 else if(candidates?.some(candidate=>candidate.steps===0))reason='Ein kaufbereiter Bewohner ist an der Theke';
 else if(candidates?.length)reason='Ein möglicher Käufer kann zur Theke laufen';
 else reason='Kaufbedarf vorhanden; Weg noch nicht geprüft';
 return {fundedResidents:funded.length,hungryFundedResidents:hungryFunded.length,
  reachableBuyers:candidates?.length??null,travelingBuyers:traveling.length,waitingBuyers:waiting.length,
  movingHungryResidents:moving.length,committedHungryResidents:committed.length,reason,staffing};
}

export function projectLocalMarket(world,market=world.localMarketState?.(),layout=null){
 if(!market)return null;
 const {simMinute}=world.frame(),employmentOffers=world.retailEmploymentOffers?.()??[];
 return {
  pricesCents:{...UNIT_PRICES_CENTS},
  stands:locations(world,market).map(({id,label,parcelLabel,stall,site})=>{
   const shift=stall.shift&&simMinute<marketShiftExpires(stall.shift)?stall.shift:null;
   const status=world.marketSellerPresent(id)&&hasStock(stall)?'OPEN':!hasStock(stall)?'EMPTY':
    shift?.openedAt===null?'APPROACHING':'CLOSED';
   return {id,label,parcelLabel,...site,status,staffId:shift?.personId??null,stock:stall.stock,
    received:stall.received,sold:stall.sold,acceptedAt:shift?.acceptedAt??null,
    openedAt:shift?.openedAt??null,shiftEndsAt:shift?marketShiftExpires(shift):null,
    ...(stall.employment?{employment:{status:stall.employment.endedAt!==null?'ENDED':shift?'ACTIVE':'EXPIRED_AWAITING_CLOSE',paidMinutes:stall.employment.paidMinutes,
     reservedCents:stall.employment.reservedCents,totalPaidCents:stall.employment.totalPaidCents}}:{}),
    ...(employmentOffers.some(o=>o.stallId===id)?{employmentOffer:employmentOffers.find(o=>o.stallId===id)}:{}),
    lastSale:market.recentSales.findLast(sale=>sale.stallId===id)??null,
    ...(layout?{demand:explainMarketDemand(world,market,{id,stall,site},layout)}:{})};
  }),
  wallets:market.wallets,
  roles:Object.entries(market.wallets).filter(([,wallet])=>wallet.sales>=MARKET_ROLE_SALES)
   .map(([personId,wallet])=>({personId,kind:'TRADER',label:'Handel',sales:wallet.sales})),
  recentSales:market.recentSales
 };
}

/** Current restock gates, not a prediction of delivery or profit. The same
 * rows drive the dispatcher and the operator's urban-economic overview. */
export function marketRestockEvidence(world,life,market=world.localMarketState?.()){
 if(!market||!life?.supply||!life.fridge)return [];
 return locations(world,market).flatMap(({id,stall,site})=>FOODS.map(food=>{
  const reasons=[];
  if(life.fridge.stock[food]<=3)reasons.push('HOUSEHOLD_RESERVE');
  if(life.supply.remaining[food]<=0)reasons.push('DEPOT_EMPTY');
  if(stall.stock[food]>MARKET_RESTOCK_AT)reasons.push('STOCK_ABOVE_REORDER_POINT');
  if(!Object.keys(market.wallets).some(personId=>personId!==stall.shift?.personId&&canPay(market,personId,food)))reasons.push('NO_FUNDED_CUSTOMER');
  return {food,marketId:id,stock:stall.stock[food],
   distance:Math.abs(life.supply.depot.x-site.delivery.x)+Math.abs(life.supply.depot.y-site.delivery.y),
   eligible:reasons.length===0,reasons};
 }));
}
export function marketRestockRequests(world,life,market=world.localMarketState?.()){
 return marketRestockEvidence(world,life,market).filter(row=>row.eligible)
  .map(({food,marketId,stock,distance})=>({food,marketId,stock,distance}))
  .sort((a,b)=>a.stock-b.stock||a.distance-b.distance||a.marketId.localeCompare(b.marketId)||a.food.localeCompare(b.food));
}

function routeTo(snapshot,layout,care,personId,target){
 if(snapshot.residents.some(r=>r.id!==personId&&equalTile(r.localGoal,target)))return null;
 return previewApproach({snapshot,layout,personId,target,careClosed:careClosedFor(care,personId)});
}

/** Staffing can anticipate the end of a short, unblocked walk. Actual
 * purchases and redirects always use the present, idle buyer. */
function purchaseCandidates(world,layout,market,stands,{forecastArrival=false,personId=null,compareKitchen=true}={}){
 const snapshot=world.frame(),life=world.lifeState(),care=world.careState();
 const occupied=new Set([life.supply.task?.actorId,world.livelihoodState()?.active?.actorId,
  world.waterState()?.task?.actorId,...gardenJobs(world.gardenState?.()).map(j=>j.actorId)]);
 const cottage=compareKitchen?world.cottageState?.():null;
 const produce=compareKitchen?(world.gardenState()?.stored??0):0;
 const options=[];
 for(const actor of snapshot.residents){
  const {id}=actor,hunger=life.hunger[id]??0,needs=care?.needs?.[id],inventory=life.residents[id]?.inventory;
  if((personId&&id!==personId)||hunger<SHOP_HUNGER||!inventory||inventory.bread+inventory.apple>0||!actor.localTile||actor.transit||
     (actor.localGoal&&!forecastArrival)||
     actor.activity!=='WAIT'||careBusy(care,id)||(needs?.bladder??0)>=73||(needs?.hygiene??100)<=43||
     occupied.has(id)||world.constructionWorkerOnDuty(id)||world.workshopWorkerOnDuty?.(id)||world.marketWorkerOnDuty(id))continue;
  // Avoid up to nine kitchen BFS previews for a resident who cannot buy
  // anything. A paid, stocked stall is the prerequisite for comparing the
  // kitchen, not the other way around. This is a read-only optimisation.
  const affordable=stands.flatMap(({id:stallId,stall,site})=>{
   const food=FOODS.find(food=>stall.stock[food]>0&&canPay(market,id,food));
   return food?[{stallId,stall,site,food}]:[];
  });
  if(!affordable.length)continue;
  const careClosed=careClosedFor(care,id);
  let origin=actor.localTile, departure=snapshot, arrivalSteps=0;
  if(actor.localGoal){
   const goal={x:actor.localGoal.x,y:actor.localGoal.y};
   if(actor.localGoal.blockedSteps>0||
      Math.abs(origin.x-goal.x)+Math.abs(origin.y-goal.y)>NEAR_ARRIVAL_MINUTES)continue;
   const remaining=previewRoute({snapshot,layout,personId:id,target:goal,careClosed});
   if(remaining.status!=='REACHABLE'||remaining.steps>NEAR_ARRIVAL_MINUTES)continue;
   arrivalSteps=remaining.steps;
   origin=goal;
   departure={...snapshot,residents:snapshot.residents.map(r=>r.id===id?
    {...r,localTile:goal,localGoal:null}:r)};
  }
  let kitchen;
  const ownCottage=cottage?.residentId===id;
  const fridge=(ownCottage?cottage.fridge:null)??life.fridge;
  const kitchenFood=fridge.stock.bread+fridge.stock.apple+(ownCottage?0:produce)>0;
  // Even with open doors the shortest walk to a fridge-adjacent tile cannot
  // beat this Manhattan lower bound. Avoid the expensive kitchen path search
  // only when the verified counter route is already strictly shorter.
  const kitchenMinSteps=Math.max(0,Math.abs(origin.x-fridge.x)-1)+
   Math.max(0,Math.abs(origin.y-fridge.y)-1);
  for(const {stallId,stall,site,food} of affordable){
   const route=routeTo(departure,layout,care,id,site.counter);
   if(!route||arrivalSteps+route.steps>=(stall.shift?marketShiftExpires(stall.shift)-snapshot.simMinute:MARKET_SHIFT_MINUTES))continue;
   // Shared food remains preferable when the kitchen is similarly close.
   if(compareKitchen&&kitchenFood&&route.steps+KITCHEN_TRAVEL_MARGIN>=kitchenMinSteps){
    if(kitchen===undefined)kitchen=findFoodApproach({snapshot:departure,layout,personId:id,
     fridge,careClosed});
    if(kitchen&&route.steps+KITCHEN_TRAVEL_MARGIN>=kitchen.steps)continue;
   }
   options.push({id,stallId,food,hunger,...route,steps:arrivalSteps+route.steps});
  }
 }
 return options.sort((a,b)=>b.hunger-a.hunger||a.steps-b.steps||a.id.localeCompare(b.id)||a.stallId.localeCompare(b.stallId));
}

/** Explain why a funded, interested customer does not result in a staffed
 * stall. This is advisory only: it neither reserves a person nor books a sale.
 * The same need, rest, work, reachability and willingness checks are enforced
 * again by the canonical volunteer action. */
export function explainMarketStaffing(world,layout,stand,
 buyers=purchaseCandidates(world,layout,world.localMarketState(),[stand],{forecastArrival:true})){
 const {site,stall}=stand;
 if(stall.shift)return {status:'SHIFT_ASSIGNED',potentialCustomers:buyers.length,possibleStaff:0,willingStaff:0};
 if(!hasStock(stall))return {status:'NO_STOCK',potentialCustomers:buyers.length,possibleStaff:0,willingStaff:0};
 if(!buyers.length)return {status:'NO_BUYER_READY',potentialCustomers:0,possibleStaff:0,willingStaff:0};
 const market=world.localMarketState(),snap=world.frame(),care=world.careState(),life=world.lifeState();
 const reasons={ACTIVE_ROUTE_OR_TASK:0,REST_OR_RECOVERY:0,PERSONAL_NEED:0,NO_ACCESS:0,INSUFFICIENT_ENCOUNTER_TIME:0,LOW_WILLINGNESS:0};
 let possibleStaff=0,willingStaff=0;
 for(const person of snap.residents){
  if(!buyers.some(b=>b.id!==person.id))continue;
  const needs=care?.needs?.[person.id]??{};
  const block=world.constructionWorkerBlock(person.id);
  if(block==='REST'){reasons.REST_OR_RECOVERY++;continue;}
  if(!person.localTile||person.localGoal||person.transit||person.activity!=='WAIT'||
   world.marketWorkerOnDuty(person.id)||world.constructionWorkerOnDuty(person.id)||block==='BUSY'){
   reasons.ACTIVE_ROUTE_OR_TASK++;continue;
  }
  if(careBusy(care,person.id)||block==='CARE'||block==='FOOD'||
   (needs.bladder??100)>=73||(needs.hygiene??0)<=43){reasons.PERSONAL_NEED++;continue;}
  const route=routeTo(snap,layout,care,person.id,site.seller);
  if(!route||route.steps>=MARKET_SHIFT_WALK_MINUTES){reasons.NO_ACCESS++;continue;}
  if(!buyers.some(b=>b.id!==person.id&&sellerCanServeBuyer({hunger:life?.hunger?.[person.id]??100,
    bladder:needs.bladder??100,hygiene:needs.hygiene??0,sellerSteps:route.steps,buyerSteps:b.steps}))){
   reasons.INSUFFICIENT_ENCOUNTER_TIME++;continue;
  }
  possibleStaff++;
  const traits=world.npc(person.id).personality()?.traits??{};
  const experience=Math.min(3,(market.wallets?.[person.id]?.sales??0)/MARKET_ROLE_SALES);
  const customers=buyers.filter(b=>b.id!==person.id);
  const willingness=(traits.initiative??0)+(traits.curiosity??0)-(traits.quietPreference??0)+
   experience+Math.min(3,customers.length)-route.steps/12;
  if(willingness>=3)willingStaff++;
  else reasons.LOW_WILLINGNESS++;
 }
 const dominant=Object.entries(reasons).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const status=willingStaff?'VOLUNTEER_POSSIBLE':possibleStaff?'NO_WILLING_SELLER':
  dominant?.[1]>0?dominant[0]:'NO_AVAILABLE_SELLER';
 return {status,potentialCustomers:buyers.length,possibleStaff,willingStaff,reasons};
}

export function listMarketVolunteerChoices(world,layout,personId=null){
 const market=world.localMarketState?.();
 if(!market||!layout)return [];
 const snapshot=world.frame(),care=world.careState(),life=world.lifeState(),choices=[];
 const stands=locations(world,market).filter(({stall})=>!stall.shift&&hasStock(stall));
 if(!stands.length)return [];
 const buyers=purchaseCandidates(world,layout,market,stands,{forecastArrival:true});
 for(const {id,label,site} of stands){
  const customers=buyers.filter(choice=>choice.stallId===id);
  if(!customers.length)continue;
  for(const actor of snapshot.residents){
   if((personId&&actor.id!==personId)||!actor.localTile||actor.localGoal||actor.transit||
      actor.activity!=='WAIT'||careBusy(care,actor.id)||
      world.marketWorkerOnDuty(actor.id)||world.constructionWorkerOnDuty(actor.id)||
      world.constructionWorkerBlock(actor.id)||!customers.some(p=>p.id!==actor.id)||
      (care?.needs?.[actor.id]?.bladder??100)>=73||
      (care?.needs?.[actor.id]?.hygiene??0)<=43)continue;
   const route=routeTo(snapshot,layout,care,actor.id,site.seller);
   if(!route||route.steps>=MARKET_SHIFT_WALK_MINUTES||
      !customers.some(customer=>customer.id!==actor.id&&sellerCanServeBuyer({
       hunger:life?.hunger?.[actor.id]??100,
       bladder:care?.needs?.[actor.id]?.bladder??100,
       hygiene:care?.needs?.[actor.id]?.hygiene??0,
       sellerSteps:route.steps,buyerSteps:customer.steps
      })))continue;
   choices.push({id:`MARKET_VOLUNTEER:${actor.id}:${id}`,kind:'MARKET_VOLUNTEER',personId:actor.id,
    stallId:id,steps:route.steps,potentialCustomers:customers.filter(p=>p.id!==actor.id).length,
    customerHunger:Math.max(...customers.filter(p=>p.id!==actor.id).map(p=>p.hunger)),
    description:`Freiwillig am ${label} verkaufen. Der Stand öffnet nach deiner Ankunft. Pro Verkauf erhältst du 0,25 €.`});
  }
 }
 return choices;
}

/** A single ranking shared by the optional-task arbiter and the executing
 * market policy. Nothing is booked by this read-only ranking; the canonical
 * shift command still validates presence, stock, actor and location. */
export function rankMarketVolunteers(world,layout,personId=null){
 const market=world.localMarketState?.();
 const life=world.lifeState?.();
 const choices=listMarketVolunteerChoices(world,layout,personId);
 const coverage=evaluateSpecialistCoverage({
  roleId:'market',
  primaryActorId:null,
  primaryAvailable:false,
  candidates:choices.map(c=>({
   personId:c.personId,
   available:true,
   willing:true,
   reachable:true,
   practiceCount:market?.wallets?.[c.personId]?.sales??0,
   steps:c.steps,
   needHeadroom:Math.max(0,100-(life?.hunger?.[c.personId]??30))
  }))
 });
 const topSubId=coverage.status==='SUBSTITUTE_RECOMMENDED'?coverage.assigneeId:null;
 return choices.map(choice=>{
  const traits=world.npc(choice.personId).personality()?.traits??{};
  const wallet=market?.wallets?.[choice.personId];
  const experience=Math.min(3,(wallet?.sales??0)/MARKET_ROLE_SALES);
  const earningOpportunity=Math.min(3,choice.potentialCustomers);
  const willingness=(traits.initiative??0)+(traits.curiosity??0)-(traits.quietPreference??0)+
   experience+earningOpportunity-choice.steps/12;
  const substituteBonus=topSubId===choice.personId?4:0;
  // A real, funded, hungry customer matters more than an abstract benefit of
  // retail; it can compete with gardening but never override acute needs.
  const score=56+2*Math.max(0,choice.customerHunger-SHOP_HUNGER)+
    Math.min(3,Math.max(0,willingness-3))/4+substituteBonus;
  return {...choice,willingness,score,specialistSubstitute:topSubId===choice.personId};
 }).filter(choice=>choice.willingness>=3)
  .sort((a,b)=>b.score-a.score||b.willingness-a.willingness||a.steps-b.steps||
   a.personId.localeCompare(b.personId)||a.stallId.localeCompare(b.stallId));
}

function nextPurchase(world,layout,market,stands){
 return purchaseCandidates(world,layout,market,stands)[0]??null;
}

// The market and kitchen share one bounded outcome-evidence policy. Only the
// existing domain-validated meal history may influence a food preference.
function recallAffordableMeal(life,market,stall,personId,usualFood,minute,hunger){
 const available=FOODS.filter(food=>stall.stock[food]>0&&canPay(market,personId,food));
 return evaluateMealStrategy({personId,simMinute:minute,hunger,history:life.history??[],
  baseline:usualFood,available,objective:'LOWER_PURCHASE_PRICE',pricesCents:UNIT_PRICES_CENTS});
}

export function projectMarketPurchase(world,layout,personId,life=world.lifeState(),{experienceLearning=false}={}){
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 const market=world.localMarketState();
 if(!market)return null;
 const stands=locations(world,market).filter(({id,stall})=>hasStock(stall)&&
  (world.marketSellerPresent(id)||stall.shift?.openedAt===null));
 if(!stands.length)return null;
 const purchase=purchaseCandidates(world,layout,market,stands,{personId,compareKitchen:false})
  .find(row=>world.marketSellerPresent(row.stallId)||row.action);
 if(!purchase)return null;
 const {stallId,steps,action,hunger}=purchase;
 const experience=experienceLearning&&hunger<FOOD_POLICY_THRESHOLD_V1?
  recallAffordableMeal(life,market,market.stalls[stallId],personId,purchase.food,world.frame().simMinute,hunger):null;
 const food=experience?.food??purchase.food;
 return {kind:'MARKET',steps,priceCents:price(food),stallId,food,
  ...(experience?{experience}:{}),
  action:action??{type:'MARKET_BUY',stallId,food}};
}

export function submitMarketPurchase(world,personId,action){
 return submit(world,personId,action);
}

/** Route volunteers and buyers through the normal spatial commands. The ledger
 * records only real shift decisions, physical openings and completed purchases. */
export function dispatchLocalMarket(world,layout,{allowNewShifts=true,preferredSellerId=null,allowPurchases=true,experienceLearning=false,employmentOffers=[]}={}){
 if(typeof experienceLearning!=='boolean')throw new TypeError('INVALID_MEAL_LEARNING_MODE');
 const market=world.localMarketState?.();
 if(!market)return;
 const snapshot=world.frame(),care=world.careState(),stands=locations(world,market);
 for(const {id,stall,site} of stands){
  const shift=stall.shift;
  if(!shift)continue;
  const actor=snapshot.residents.find(p=>p.id===shift.personId);
  const unavailable=world.constructionWorkerBlock(shift.personId);
  const needs=care?.needs?.[shift.personId];
  // A shift is voluntary and yields to actual needs. Ending it is journaled
  // through MARKET_END_SHIFT, never by silently rewriting the shift projection.
  const needsBreak=(world.lifeState()?.hunger?.[shift.personId]??100)>=FOOD_POLICY_THRESHOLD_V1||
    (needs?.bladder??0)>=85||(needs?.hygiene??100)<=43;
  if(!actor?.localTile||unavailable||needsBreak||snapshot.simMinute>=marketShiftExpires(shift)||!hasStock(stall)||
     (shift.openedAt!==null&&!world.marketSellerPresent(id))){
   submit(world,shift.personId,{type:'MARKET_END_SHIFT',stallId:id});
  }else if(shift.openedAt===null&&!actor.localGoal){
   const route=routeTo(snapshot,layout,care,actor.id,site.seller);
   if(route?.steps===0)submit(world,actor.id,{type:'MARKET_START_SHIFT',stallId:id});
   else if(route)submit(world,actor.id,route.action);
  }
 }
 if(allowPurchases){
  const current=world.localMarketState();
  const open=locations(world,current).filter(({id,stall})=>hasStock(stall)&&world.marketSellerPresent(id));
  const purchase=open.length?nextPurchase(world,layout,current,open):null;
  if(purchase){
   const {id,stallId,food,action,hunger}=purchase;
   // Only decide what to buy at the actual counter. Routes stay unchanged;
   // affordability, stock and actor-scoped evidence are checked again here.
   const experience=experienceLearning&&!action&&hunger<FOOD_POLICY_THRESHOLD_V1?
    recallAffordableMeal(world.lifeState(),current,current.stalls[stallId],id,food,world.frame().simMinute,hunger):null;
   submit(world,id,action??{type:'MARKET_BUY',stallId,food:experience?.food??food});
  }
 }
 if(allowNewShifts){
  const volunteer=rankMarketVolunteers(world,layout,preferredSellerId)[0];
  if(volunteer){
   const paid=employmentOffers.find(o=>o.stallId===volunteer.stallId&&o.status==='READY');
   submit(world,volunteer.personId,paid?{type:'MARKET_ACCEPT_EMPLOYMENT',stallId:volunteer.stallId,proposalId:paid.proposalId}:
    {type:'MARKET_VOLUNTEER',stallId:volunteer.stallId});
  }
 }
 if(!allowPurchases)return;
 // A customer may commit to the shorter physical route as soon as a real
 // volunteer accepts a shift. Previously the buyer would have to remain idle
 // until the seller reached the stand, allowing other tasks to claim the only
 // available buyer. No item or money changes here: MARKET_BUY is still only
 // possible at the counter with a physically present seller.
 const updated=world.localMarketState();
 const approaching=locations(world,updated).filter(({id,stall})=>stall.shift&&
  hasStock(stall)&&!world.marketSellerPresent(id));
 const waitingBuyer=approaching.length?nextPurchase(world,layout,updated,approaching):null;
 if(waitingBuyer?.action)submit(world,waitingBuyer.id,waitingBuyer.action);
}
