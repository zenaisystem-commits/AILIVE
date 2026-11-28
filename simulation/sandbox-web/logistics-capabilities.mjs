import {gardenJobs,gardenActorJob} from '../dist/core/domain-garden.js';
/**
 * Logistics capability port, V1. The three canonical ledgers (property, life,
 * garden) remain the only sources of truth. This module owns NO resources,
 * clock, access rights or action executor.
 *
 * The projection is for trusted host/verification code, NOT for a public NPC
 * perception endpoint: it can include private storage and possessions.
 */
export const LOGISTICS_CONTRACT_VERSION = 1;
const validId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/.test(v);
const amount = v => Number.isSafeInteger(v) && v >= 0;
const position = v => v && validId(v.contextId) && amount(v.x) && amount(v.y);
const fail = (code, message) => {throw new Error(`${code}: ${message}`);};
const site = (source, id, kind, p) => ({id:`${source}:${id}`,source,kind,
 contextId:p.contextId,x:p.x,y:p.y});
const stock = (source, id, resource, quantity, place, extra={}) =>
 ({id:`${source}:${id}`,source,resource,quantity,place,...extra});
const sortById = (a,b) => a.id.localeCompare(b.id,'en');

/** The last successful movement of this exact physical item, not an earlier
 * loan or a rejected attempt. Split takes affect their result item only. */
export const latestPropertyMovement=(property,itemId)=>property?.history?.findLast(r=>r.kind!=='DENIED'&&(r.resultItemId??r.itemId)===itemId);

/** No one-to-one mapping between "warehouse" and a specific building name.
 * Buildings and new storage sites are resolved by their canonical IDs. */
export function projectLogistics(world){
 const frame=world.frame(),property=world.propertyState?.(),life=world.lifeState?.(),garden=world.gardenState?.();
 const sites=[],stocks=[],transfers=[];
 if(property){
  for(const s of Object.values(property.storages)){
   sites.push({...site('property',s.id,'STORAGE',s),title:s.title,ownerKind:s.ownerKind,ownerId:s.ownerId});
  }
  for(const item of Object.values(property.items)){
   const loc=item.location;
   stocks.push(stock('property',`item:${item.id}`,item.kind,item.quantity,
    loc.kind==='STORAGE'?`property:${loc.id}`:null,
    {itemId:item.id,title:item.title,unit:item.unit,locationKind:loc.kind,carrierId:loc.kind==='CARRIED'?loc.id:null,
     owner:structuredClone(item.owner),access:item.access}));
  }
 }
 if(life){
  const fridge=life.fridge;
  sites.push(site('food',fridge.id,'STORAGE',fridge));
  for(const [kind,qty] of Object.entries(fridge.stock))
   stocks.push(stock('food',`fridge:${fridge.id}:${kind}`,kind,qty,`food:${fridge.id}`,{locationKind:'STORAGE'}));
  for(const [personId,resident] of Object.entries(life.residents))
   for(const [kind,qty] of Object.entries(resident.inventory))
    stocks.push(stock('food',`resident:${personId}:${kind}`,kind,qty,null,
     {locationKind:'CARRIED',carrierId:personId,owner:{kind:'RESIDENT',id:personId}}));
  if(life.supply){
   const supply=life.supply;
   sites.push(site('food',supply.depot.id,'STORAGE',supply.depot));
   for(const [kind,qty] of Object.entries(supply.remaining))
    stocks.push(stock('food',`depot:${supply.depot.id}:${kind}`,kind,qty,`food:${supply.depot.id}`,{locationKind:'STORAGE'}));
   if(supply.task){
    const task=supply.task;
    // A COLLECT assignment has not picked up anything yet.
    const carried=task.phase==='DELIVER'?task.quantity:0;
    if(carried)stocks.push(stock('food',`task:${task.actorId}:${task.food}`,task.food,carried,null,
      {locationKind:'CARRIED',carrierId:task.actorId}));
    transfers.push({id:`food:${task.actorId}`,source:'food',actorId:task.actorId,
     resource:task.food,quantity:carried,phase:task.phase,
     from:`food:${supply.depot.id}`,to:task.marketId?`market:${task.marketId}`:`food:${fridge.id}`,
     ...(task.marketId?{marketId:task.marketId}:{})});
   }
  }
 }
 if(garden&&life){
  // Garden vegetables are an independent canonical balance at the same
  // physical kitchen. Never mix it with the life.fridge bread/apple ledger.
  const fridge=life.fridge;
  sites.push(site('garden',fridge.id,'STORAGE',fridge));
  stocks.push(stock('garden',`stored:${fridge.id}`,'vegetables',garden.stored,`garden:${fridge.id}`,{locationKind:'STORAGE'}));
  for(const task of gardenJobs(garden).filter(j=>j.phase==='DELIVER')){
   stocks.push(stock('garden',`task:${task.plotId}`,'vegetables',task.carried,null,
    {locationKind:task.actorId?'CARRIED':'AWAITING_CARRIER',carrierId:task.actorId}));
   transfers.push({id:`garden:${task.plotId}`,source:'garden',actorId:task.actorId,
    resource:'vegetables',quantity:task.carried,phase:'DELIVER',
    from:`garden:${task.plotId}`,to:`garden:${fridge.id}`});
  }
 }
 const result={contractVersion:LOGISTICS_CONTRACT_VERSION,
  worldVersion:frame.worldVersion,simMinute:frame.simMinute,
  sites:sites.sort(sortById),stocks:stocks.sort(sortById),transfers:transfers.sort(sortById)};
 verifyLogisticsProjection(result);
 return result;
}

/** Personal custody, property and private orders at this world version. */
export function projectResidentInventory(world,personId){
 if(!world.frame().residents.some(r=>r.id===personId))fail('UNKNOWN_NPC','unknown inventory owner');
 const logistics=projectLogistics(world);
 const sites=new Map(logistics.sites.map(s=>[s.id,s]));
 const entries=[];
 for(const stock of logistics.stocks){
  const owned=stock.owner?.kind==='RESIDENT'&&stock.owner.id===personId;
  const carried=stock.carrierId===personId;
  if(!stock.quantity||(!owned&&!carried))continue;
  const storage=sites.get(stock.place);
  const visibleSite=storage&&(storage.ownerKind!=='RESIDENT'||storage.ownerId===personId);
  entries.push({id:stock.id,resource:stock.resource,title:stock.title??stock.resource,
   quantity:stock.quantity,unit:stock.unit??'Portion',relation:owned?'PERSONAL':'CUSTODY',
   location:stock.locationKind==='CARRIED'&&!carried?'WITH_OTHER':stock.locationKind,
   place:visibleSite?(storage.title??storage.id):null});
 }
 const design=world.furnishingState?.({includeSpots:false});
 for(const order of design?.orders??[]){
  if(order.actorId!==personId||(order.fund==='COMMUNITY'&&order.status!=='CARRIED'))continue;
  const product=design.products.find(p=>p.id===order.productId);
  const pending=order.status==='ORDERED'||order.status==='DELIVERED';
  const room=order.status==='PLACED'?design.rooms.find(r=>r.id===order.roomId):null;
  entries.push({id:`furnishing:${order.id}`,resource:order.productId,title:product.label,
   quantity:1,unit:'Stück',relation:pending?'ORDER':
    order.fund==='PERSONAL'?'PERSONAL':order.fund==='COTTAGE'?'HOUSEHOLD':'CUSTODY',
   location:order.status,place:room?.label??null});
 }
 return {contractVersion:1,personId,worldVersion:logistics.worldVersion,simMinute:logistics.simMinute,
  entries:entries.sort(sortById)};
}

/** Generic schema and accounting check, also usable by new town fixtures.
 * Stocks are deliberately separated by source, not aggregated by building. */
export function verifyLogisticsProjection(view){
 if(view?.contractVersion!==1||!amount(view.worldVersion)||!amount(view.simMinute)||
    !Array.isArray(view.sites)||!Array.isArray(view.stocks)||!Array.isArray(view.transfers))
  fail('LOGISTICS_CONTRACT','invalid version or shape');
 const ids=new Set(),sites=new Set(),transfers=new Set();
 for(const s of view.sites){
  if(!validId(s?.id)||ids.has(s.id)||!validId(s.source)||
     !['STORAGE','PRODUCTION','TRANSFER_POINT'].includes(s.kind)||!position(s))
   fail('LOGISTICS_SITE',`invalid/duplicate site ${s?.id}`);
  ids.add(s.id);sites.add(s.id);
 }
 for(const v of view.stocks){
  if(!validId(v?.id)||ids.has(v.id)||!validId(v.source)||!validId(v.resource)||!amount(v.quantity)||
    !['STORAGE','CARRIED','AWAITING_CARRIER','TRANSIT','GATE'].includes(v.locationKind)||
    (v.locationKind==='STORAGE'?!sites.has(v.place)||!v.place.startsWith(v.source+':'):
      v.place!==null)||
    (v.locationKind==='CARRIED'&&!validId(v.carrierId)))
   fail('LOGISTICS_STOCK',`invalid stock ${v?.id}`);
  ids.add(v.id);
 }
 for(const t of view.transfers){
  if(!validId(t?.id)||transfers.has(t.id)||!validId(t.source)||!validId(t.resource)||
    !amount(t.quantity)||!validId(t.from)||!validId(t.to)||
    !(t.actorId===null||validId(t.actorId))||!validId(t.phase))
   fail('LOGISTICS_TRANSFER',`invalid transfer ${t?.id}`);
  transfers.add(t.id);
 }
 return {siteCount:sites.size,stockCount:view.stocks.length,transferCount:transfers.size};
}

/** A fixed ledger/source balance can only change by a documented reason.
 * Use for MOVE-only tests: consumption, production and external transfers
 * must be checked by their individual domain/event contracts instead. */
export function verifyConservedTransfer(before,after,{source,resource}={}){
 if(!validId(source)||!validId(resource))fail('LOGISTICS_ACCOUNTING','source and resource required');
 verifyLogisticsProjection(before);verifyLogisticsProjection(after);
 const sum=v=>v.stocks.filter(x=>x.source===source&&x.resource===resource)
  .reduce((total,x)=>total+x.quantity,0);
 const initial=sum(before),final=sum(after);
 if(!Number.isSafeInteger(initial)||!Number.isSafeInteger(final))
  fail('LOGISTICS_ACCOUNTING','unsafe stock sum');
 if(initial!==final)fail('LOGISTICS_ACCOUNTING',`${source}/${resource} ${initial} -> ${final}`);
 return {source,resource,initial,final,conserved:true};
}

/** Describes a candidate in the original domain language; NEVER executes it.
 * Position, access, stock and authorization are rechecked by WorldStore. */
export function prepareLogisticsAction(world,{source,actorId,operation,itemId,storageId,receiptId,quantity}={}){
 const snapshot=world.frame();
 if(!snapshot.residents.some(p=>p.id===actorId)||!validId(source))
  fail('LOGISTICS_REQUEST','unknown actor or source');
 let action;
 if(source==='property'){
  const p=world.propertyState?.(),item=p?.items?.[itemId];
  if(!item||!/^prop-[A-Za-z0-9_-]{6,72}$/.test(receiptId??'')||!validId(itemId))
   fail('LOGISTICS_REQUEST','missing item or invalid canonical property receipt');
  if(operation==='TAKE'&&item.location.kind==='STORAGE'&&
     (quantity===undefined||Number.isSafeInteger(quantity)&&quantity>0&&quantity<=item.quantity))
   action={type:'PROPERTY_TAKE',actorId,itemId,receiptId,...(quantity===undefined?{}:{quantity})};
  else if(operation==='STORE'&&item.location.kind==='CARRIED'&&item.location.id===actorId&&p.storages[storageId])
   action={type:'PROPERTY_STORE',actorId,itemId,storageId,receiptId};
  else fail('LOGISTICS_REQUEST','item not in requested transfer phase');
 }else if(source==='food'){
  const task=world.lifeState?.()?.supply?.task;
  if(!task||task.actorId!==actorId||task.marketId)fail('LOGISTICS_REQUEST','not a simple depot task');
  if(operation==='PICKUP'&&task.phase==='COLLECT')action={type:'LIFE_SUPPLY_PICKUP',actorId};
  else if(operation==='DEPOSIT'&&task.phase==='DELIVER')action={type:'LIFE_SUPPLY_DEPOSIT',actorId};
  else fail('LOGISTICS_REQUEST','food task not in requested phase');
 }else if(source==='garden'){
  const job=gardenActorJob(world.gardenState?.(),actorId);
  if(operation!=='DEPOSIT'||job?.phase!=='DELIVER'||job.actorId!==actorId||job.carried<1)
   fail('LOGISTICS_REQUEST','no garden harvest ready for this carrier');
  action={type:'GARDEN_STEP',actorId};
 }else fail('LOGISTICS_REQUEST','unregistered logistics source');
 return {contractVersion:1,source,actorId,expectedVersion:snapshot.worldVersion,
  authority:'WORLDSTORE_REVALIDATION_REQUIRED',action};
}

/** A response is CONFIRMED only with a domain-produced receipt, never merely
 * because a command was accepted or a carrier reached a destination. */
export function verifyLogisticsOutcome(world,{source,receiptId,actorId,kind}={}){
 if(!['property','food','garden'].includes(source)||!validId(receiptId)||!validId(actorId)||!validId(kind))
  fail('LOGISTICS_EVIDENCE','invalid evidence request');
 const history=source==='property'?world.propertyState?.()?.history:
  source==='food'?world.lifeState?.()?.supply?.history:world.gardenState?.()?.records;
 const event=history?.findLast(r=>r.id===receiptId&&r.actorId===actorId);
 if(!event)return {status:'NOT_IN_ACTIVE_HISTORY',receiptId,source};
 const actual=source==='garden'?event.type:event.kind;
 if(actual==='DENIED')return {status:'DENIED',receiptId,source,reason:event.reason};
 if(actual!==kind)return {status:'WRONG_OUTCOME',receiptId,source,actual};
 return {status:'CONFIRMED',source,receiptId,kind,actorId,
  quantity:event.quantity??null,minute:event.minute};
}
