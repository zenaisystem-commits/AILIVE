/** DEV68f3b3c2a: actor-scoped, read-only basket opportunity preview.
 * No inventory mutation, acquisition, reservation, or permission grant.
 * The caller supplies the existing station route planner; future positions
 * are hypothetical projections, not world writes or promised arrival times.
 */
import {activeToolContract,activeToolService,toolReserved,supplyBasketWear,toolTradeLocked} from '../dist/core/domain-maintenance.js';
import {gardenJobs,gardenCrop} from '../dist/core/domain-garden.js';
import {careBusy} from './care-view.mjs';
import {FOOD_POLICY_THRESHOLD_V1} from '../dist/core/life-policy.js';

export function previewBasketSupply({snapshot,layout,life,property,garden,care,furnishings,cottage,activity,personId,food,marketId,stationApproach,preferShortcuts=true}){
 const actor=snapshot?.residents?.find(r=>r.id===personId),m=property?.maintenance;
 const none=reason=>({personId,food,choice:'NORMAL',reason,normal:null,candidates:[]});
 if(!actor?.localTile||actor.transit||actor.localGoal||!m||life?.schemaVersion!==2||!life.supply||!life.fridge||!['bread','apple'].includes(food)||marketId!=null||cottage?.residentId===personId)return none('OUTSIDE_PILOT_SCOPE');
 const task=life.supply?.task;
 if(task&&(task.actorId!==personId||task.food!==food||task.phase!=='COLLECT'||task.marketId!=null))return none('TASK_CONFLICT');
 const now=life.simMinute;
 if(!Number.isSafeInteger(now))return none('UNKNOWN_TIME');
 const quantity=Math.min(8,life.supply.remaining[food],40-life.fridge.stock[food]);
 if(!Number.isSafeInteger(quantity)||quantity<=4)return none('NO_EXTRA_CARGO');
 const hunger=life.hunger?.[personId],needs=care?.needs?.[personId],audit=activity?.actors?.[personId];
 if(!Number.isFinite(hunger)||hunger>=FOOD_POLICY_THRESHOLD_V1||needs?.bladder>=73||needs?.hygiene<=43||audit?.recoveryRequired||careBusy(care,personId)||gardenJobs(garden).some(j=>j.actorId===personId))return none('NEEDS_FIRST');
 const urgent=life.fridge.stock.bread+life.fridge.stock.apple+(garden?.stored??0)===0;
 // Conservative policy: an ongoing or already ripe harvest retains the basket.
 if(gardenJobs(garden).some(j=>j.phase==='HARVEST')||garden?.plots?.some(p=>p.plantedAt!=null&&p.tendedAt!=null&&now-p.plantedAt>=gardenCrop(p).growth))return none('GARDEN_PRIORITY');
 const route=(from,station)=>stationApproach({snapshot:from,layout,personId,station,care,preferShortcuts});
 const at=(from,plan,station)=>({...from,residents:from.residents.map(r=>r.id===personId?{...r,localTile:{...plan.tile},localGoal:null,contextId:station.contextId}:r)});
 const leg=(from,station)=>{const p=route(from,station);return p&&Number.isSafeInteger(p.steps)&&p.steps>=0&&p.tile?{p,next:at(from,p,station)}:null;};
 const depot=life.supply.depot,fridge=life.fridge;
 const first=leg(snapshot,depot),delivery=first&&leg(first.next,fridge),second=delivery&&leg(delivery.next,depot),last=second&&leg(second.next,fridge);
 if(!first||!delivery||!second||!last)return none('BASELINE_UNREACHABLE');
 const normalFirst=first.p.steps+delivery.p.steps+2; // pickup and deposit
 const normal={quantity,firstDelivery:normalFirst,total:normalFirst+second.p.steps+last.p.steps+2,collection:first.p.steps};
 const view={property,life,furnishings,simMinute:now};
 const heldCount=Object.values(property.items).filter(i=>i.location.kind==='CARRIED'&&i.location.id===personId).length;
 const candidates=[];
 for(const i of Object.values(property.items).sort((a,b)=>a.id.localeCompare(b.id))){
  if(i.kind!=='basket'||i.quantity!==1||!Object.hasOwn(m.roots,i.id)||!(m.durability[i.id]>0)||toolReserved(view,i.id)||activeToolService(view,i.id))continue;
  const contract=activeToolContract(view,i.id),held=i.location.kind==='CARRIED'&&i.location.id===personId;
  let acquisition=null,from=snapshot,overhead=0,storage=null;
  if(held){if(!supplyBasketWear(view,personId,i.id))continue;}
  else {
   // Only the common cabinet in this pilot, not arbitrary private or workshop storage.
   if(i.location.kind!=='STORAGE'||i.location.id!=='house-cabinet'||heldCount>=3||contract||i.access==='OWNER_ONLY'&&!(i.owner.kind==='RESIDENT'&&i.owner.id===personId))continue;
   storage=property.storages[i.location.id];if(!storage||storage.kind!=='CABINET'||storage.ownerKind==='RESIDENT'&&storage.ownerId!==personId)continue;
   acquisition=leg(snapshot,storage);if(!acquisition)continue;
   from=acquisition.next;overhead=acquisition.p.steps+1;
  }
  const collect=leg(from,depot),drop=collect&&leg(collect.next,fridge);if(!collect||!drop)continue;
  const firstDelivery=overhead+collect.p.steps+drop.p.steps+2;
  const collection=overhead+collect.p.steps;
  // Existing 120-minute collection lease is not extended by the preview.
  if(collection+1>=120-(task?now-task.startedAt:0))continue;
  // Borrowed tool must have a conservative remaining lease through the predicted delivery.
  if(contract&&(!Number.isFinite(contract.acceptedAt)||!Number.isFinite(contract.duration)||now+firstDelivery>=contract.acceptedAt+contract.duration))continue;
  const back=storage?leg(drop.next,storage):null;if(storage&&!back)continue;
  const total=firstDelivery+(back?back.p.steps+1:0);
  const saving=normal.total-total;
  // No additional first-delivery delay in an emergency. Otherwise tolerate a
  // small detour only while the two-trip equivalent has a meaningful benefit.
  const delay=firstDelivery-normalFirst;
  if(delay>(urgent?0:15)||saving<Math.max(2,Math.ceil(normal.total*.1)))continue;
  const nextAction=held?(collect.p.steps===0?{type:'LIFE_SUPPLY_PICKUP',basketId:i.id}:collect.p.action):
   acquisition.p.steps===0?{type:'PROPERTY_TAKE',itemId:i.id,quantity:1}:acquisition.p.action;
  if(!nextAction)continue;
  candidates.push({basketId:i.id,source:held?'HELD':'CABINET',quantity,collection,firstDelivery,total,saving,delay,nextAction});
 }
 candidates.sort((a,b)=>b.saving-a.saving||a.firstDelivery-b.firstDelivery||a.basketId.localeCompare(b.basketId));
 return {personId,food,choice:candidates.length?'BASKET':'NORMAL',reason:candidates.length?'ESTIMATED_NET_GAIN':'NO_SAFE_NET_GAIN',normal,candidates};
}

/** Journal-derived custody, not a new ledger. Only shared, uncontracted tools
 * last taken by this experimental dispatcher qualify for automatic return. */
export function sharedSupplyBasket(item){
 return item?.kind==='basket'&&item.quantity===1&&['COMMUNITY','HOUSEHOLD'].includes(item.owner?.kind)&&['HOUSEHOLD','COMMUNITY'].includes(item.access);
}
export function supplyBasketReturns({property,life,furnishings,simMinute}){
 if(!property?.maintenance)return [];
 const view={property,life,furnishings,simMinute};
 return Object.values(property.items).filter(i=>{
  if(!sharedSupplyBasket(i)||!Object.hasOwn(property.maintenance.roots??{},i.id)||i.location.kind!=='CARRIED'||toolReserved(view,i.id)||toolTradeLocked(view,i.id))return false;
  const last=property.history?.findLast(r=>r.kind!=='DENIED'&&(r.resultItemId??r.itemId)===i.id);
  return last?.kind==='TAKE'&&last.actorId===i.location.id&&last.storageId==='house-cabinet'&&/^prop-basket-supply-take-[0-9]+$/.test(last.id);
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
