import {discretionaryPurchasePreference} from './financial-foresight.mjs';
import {discretionaryFurnitureBudget} from './financial-reaction-policy.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';
import {previewApproach,previewRoute} from './route-preview.mjs';
import {careClosedFor} from './care-view.mjs';
import {actionChoices} from './resident-controller.mjs';

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const recoverable=new Set(['LOCAL_BUSY','LOCAL_SPACE_INVALID','CONTEXT_BUSY','ACTION_BUSY','CONTACT_BUSY',
 'FURNISHING_USE_BUSY','FURNISHING_USE_PERMISSION','FURNISHING_USE_UNAVAILABLE','FURNISHING_USE_ACCESS','FURNISHING_USE_NOT_OWNER','FURNISHING_USE_NOT_DUE',
 'FURNISHING_PICKUP_REQUIRED','FURNISHING_TARGET_REQUIRED','FURNISHING_FUNDS','FURNISHING_INVALID_PLAN',
 'FURNISHING_ORDER_LIMIT','FURNISHING_SOLD_OUT','FURNISHING_CONSENT_REQUIRED','FURNISHING_ARCHITECT_EXPERIENCE',
 'FURNISHING_ARCHITECT_REQUIRED','COMMUNITY_PROPOSAL_EXISTS_OR_LIMIT']);

function submit(world,actorId,action){
 const version=world.frame().worldVersion;
 try{
  world.npc(actorId).submit({expectedVersion:version,idempotencyKey:`furnish-rules-${actorId}-${version}`,action:{...action,actorId}});
  return true;
 }catch(error){
  if(action.type==='FURNISH_ORDER'&&['FOUNDER_REQUIRED','FOUNDER_MANDATE_REQUIRED'].includes(error?.code))return false;
  if(!recoverable.has(error?.code))throw error;return false;
 }
}

// Taste is a soft, reproducible preference, not a prescribed personality label.
// A resident-specific stable variation prevents equal traits from implying identical taste.
const stableTaste=(id,product)=>{
 let h=2166136261;
 for(const c of `${id}|${product}`)h=Math.imul(h^c.charCodeAt(0),16777619);
 return (h>>>0)%1000/1000;
};
export function styleAffinities(traits={}){
 const t=k=>Number.isFinite(traits[k])?Math.max(0,Math.min(10,traits[k])):5;
 return {cozy:(t('quietPreference')+t('disclosure'))/2,
  natural:(t('quietPreference')+t('curiosity'))/2,
  minimal:(t('quietPreference')+t('persistence'))/2,
  industrial:(t('persistence')+t('initiative'))/2,
  creative:(t('curiosity')+t('uncertaintyTolerance'))/2,
  classic:(t('persistence')+10-t('uncertaintyTolerance'))/2,
  loft:(t('initiative')+t('persistence'))/2,
  contemporary:(t('quietPreference')+t('persistence'))/2,
  brutalist:(t('persistence')+t('uncertaintyTolerance'))/2,
  midcentury:(t('disclosure')+10-t('uncertaintyTolerance'))/2,
  studio:(t('curiosity')+t('persistence'))/2,
  gallery:(t('curiosity')+t('uncertaintyTolerance'))/2};
}
export function rankPrivateProducts({actorId,traits={},products,orders,budget}){
 const affinities=styleAffinities(traits);
 const urban=new Set(['loft','contemporary','brutalist','midcentury','studio','gallery']);
 const owned=orders.map(o=>products.find(p=>p.id===o.productId)).filter(Boolean);
 const count=(key,value)=>owned.filter(p=>p[key]===value).length;
 const interest={furniture:traits.persistence??5,textile:traits.quietPreference??5,
  decoration:traits.curiosity??5,finish:traits.initiative??5};
 return products.filter(p=>p.stock>0&&p.priceCents<=budget&&(p.kind!=='finish'||count('kind','finish')<2)&&!owned.some(o=>o.id===p.id)).map(p=>{
  // Prefer coherent combinations while still rewarding new categories.
  const score=(interest[p.kind]??5)*.7+(affinities[p.style]??5)*1.35+
   Math.min(2,count('style',p.style))*.65+(count('kind',p.kind)===0?3:-1.8*count('kind',p.kind))+
   (urban.has(p.style)?5.5:0)+stableTaste(actorId,`style:${p.style}`)*3+stableTaste(actorId,p.id)*1.8+(traits.initiative??5)*.3;
  return {product:p,score};
 }).sort((a,b)=>b.score-a.score||a.product.id.localeCompare(b.product.id));
}
export function choosePrivateDesign(world,design,free,{financialPilot=false}={}){
 const candidates=[];
 for(const actor of free){
  const jobs=design.orders.filter(o=>o.actorId===actor.id);
  if(jobs.some(o=>o.status!=='PLACED'))continue;
  const room=design.rooms.find(r=>r.ownerId===actor.id);
  const roomOrders=jobs.filter(o=>o.roomId===room?.id);
  if(!room?.spots?.length||roomOrders.length>=12||design.orders.length>=128)continue;
  const traits=world.npc(actor.id).personality().traits;
  const ranked=rankPrivateProducts({actorId:actor.id,traits,products:design.products,orders:roomOrders,budget:discretionaryFurnitureBudget(world,actor.id,design.budgets[actor.id]??0)});
  const spotsFor=p=>{const g=p.footprint??{w:1,h:1};return g.w===1&&g.h===1?room.spots:room.spotsByFootprint?.[`${g.w}x${g.h}`]??[];};
  let pick=ranked.find(p=>spotsFor(p.product).length);
  // Existing privileged Host projection; only the selected actor's detached wallet
  // reaches the preference. Never replace a decoration with a costlier or functional item.
  if(financialPilot===true&&pick&&world.cottageState?.()?.residentId!==actor.id){
   const wallet=world.localMarketState?.()?.wallets?.[actor.id];
   const prices=world.householdState?.()?.pricesCents;
   if(wallet&&wallet.balanceCents===design.budgets[actor.id]){
    const penalty=product=>discretionaryPurchasePreference({ownWallet:{balanceCents:wallet.balanceCents},prices,product}).penalty;
    const cost=penalty(pick.product);
    if(cost>0){
     const alternatives=ranked.filter(r=>r.product.kind==='decoration'&&r.product.affordanceActive===false&&r.product.priceCents<=pick.product.priceCents&&spotsFor(r.product).length);
     pick=alternatives.map(r=>({...r,score:r.score-penalty(r.product)})).sort((a,b)=>b.score-a.score||a.product.id.localeCompare(b.product.id))[0];
    }
   }
  }
  if(pick&&pick.score>=10){const spots=spotsFor(pick.product);candidates.push({actorId:actor.id,productId:pick.product.id,roomId:room.id,
   tile:spots[Math.floor(stableTaste(actor.id,pick.product.id)*spots.length)],score:pick.score});}
 }
 const pick=candidates.sort((a,b)=>b.score-a.score||a.actorId.localeCompare(b.actorId)||a.productId.localeCompare(b.productId))[0];
 if(!pick)return null;
 const {score:_score,...action}=pick;
 return {type:'FURNISH_ORDER',proposalId:null,...action};
}

export function choosePublicDesign(design,free,worldVersion){
 const personId=design.architect?.personId;
 const actor=free.find(p=>p.id===personId&&p.contextId==='park');
 const room=design.rooms.find(r=>r.scope==='PUBLIC');
 if(!actor||!room||design.proposals.some(p=>p.roomId===room.id))return null;
 const product=design.products.find(p=>p.kind==='decoration'&&p.stock>0);
 if(!product)return null;
 const kind='FURNISH_PROPOSE';
 const options=(room.spots??[]).filter(spot=>distance(actor.localTile,spot)<=7)
  .sort((a,b)=>distance(actor.localTile,a)-distance(actor.localTile,b))
  .map(tile=>({personId,kind,action:{type:kind,roomId:room.id,productId:product.id,
   tile,proposalId:`courtyard-design-${worldVersion}`}}));
 return actionChoices(options,{personId,kind})[0]?.action??null;
}

export function dispatchFurnishings(world,layout,{autoDevelopment=false,privateDesign=false,financialPilot=false}={}){
 const due=world.furnishingDeliveryDue();
 if(due)world.furnishingDelivery(due,world.frame().worldVersion);
 const frame=world.frame(),now=frame.simMinute;
 if(now%5!==0&&!world.furnishingWorkPending())return;
 const tryNew=(autoDevelopment||privateDesign)&&now%60===0&&now%1440>=540&&now%1440<=1140;
 const design=world.furnishingState({includeSpots:tryNew});
 if(!design)return;
 const nomination=design.proposals.find(p=>!p.productId&&!p.used&&p.status==='APPROVED'&&p.actorId===design.candidateId);
 if(nomination&&submit(world,nomination.actorId,{type:'FURNISH_APPOINT',proposalId:nomination.id}))return;
 const released=design.orders.filter(o=>o.status==='DELIVERED'||o.status==='CARRIED');
 if(!tryNew&&!released.length)return;
 const care=world.careState();
 const free=frame.residents.filter(actor=>actor.activity==='WAIT'&&!world.constructionWorkerBlock(actor.id)&&canStartElective(world,actor,{care}));
 for(const order of released){
  const actor=free.find(p=>p.id===order.actorId);
  if(!actor)continue;
  const collecting=order.status==='DELIVERED',target=collecting?design.pickup:order.tile;
  const access=order.blocking?(order.accessTiles??[]):[target];
  if((collecting?actor.contextId==='park'&&distance(actor.localTile,target)<=1:access.some(t=>distance(actor.localTile,t)===0))&&
     submit(world,actor.id,{type:collecting?'FURNISH_COLLECT':'FURNISH_PLACE',orderId:order.id}))return collecting?'COLLECTED':'PLACED';
  const points=collecting?[[0,0],[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy])=>({x:target.x+dx,y:target.y+dy})):
   access;
  const approach=points.map(point=>previewApproach({snapshot:frame,layout,personId:actor.id,
   target:point,careClosed:careClosedFor(care,actor.id)})).filter(p=>p?.action).sort((a,b)=>a.steps-b.steps)[0];
  if(approach&&submit(world,actor.id,approach.action))return;
 }
 if(!tryNew)return;
 const publicDesign=autoDevelopment?choosePublicDesign(design,free,frame.worldVersion):null;
 if(publicDesign&&submit(world,design.architect.personId,publicDesign))return;
 // An outside purchase is protected even if paid from personal funds.
 // Later residents may still use their furnishings; a delegated purchasing
 // workflow is not yet implemented. Do not attempt an illegal order or invent
 // a mandate merely because an optional decoration was selected.
 const authority=world.founderAuthorityState?.();
 const buyers=authority?free.filter(a=>authority.founderIds.includes(a.id)&&
  (authority.mandates[a.id]?.PROCUREMENT??-1)>now):free;
 const action=choosePrivateDesign(world,design,buyers,{financialPilot});
 if(action)submit(world,action.actorId,action);
}

/** Use real, installed objects. No need effects or session state in the host. */
export function dispatchFurnishingUses(world,layout,{allowNew=true}={}){
 const frame=world.frame(),now=frame.simMinute;
 const rows=world.furnishingUseState();
 if(!rows.length)return;
 const care=world.careState();
 for(const row of rows.filter(r=>r.use)){
  const u=row.use,actor=world.frame().residents.find(r=>r.id===u.actorId);
  if(now>u.observedAt&&(u.startedAt!==null||!row.eligible||now-u.reservedAt>=45)){
   world.furnishingUseObserve(row.orderId,world.frame().worldVersion);continue;
  }
  if(u.startedAt!==null||!actor||actor.localGoal||actor.transit)continue;
  if(distance(actor.localTile??{x:-999,y:-999},u.target)===0){
   if(!submit(world,actor.id,{type:'FURNISH_USE_START',orderId:row.orderId}))submit(world,actor.id,{type:'FURNISH_USE_CANCEL',orderId:row.orderId});
   continue;
  }
  const approach=previewApproach({snapshot:world.frame(),layout,personId:actor.id,target:u.target,careClosed:careClosedFor(care,actor.id)});
  if(approach?.action)submit(world,actor.id,approach.action);
  else submit(world,actor.id,{type:'FURNISH_USE_CANCEL',orderId:row.orderId});
 }
 if(!allowNew||now%5!==0)return;
 const current=world.frame();
 const candidates=[];
 for(const row of rows){
  const repair=row.repairNeeded&&row.repairEligible&&row.repairHammerId;
  if(row.use||(!repair&&(!row.eligible||row.lastUse&&now-row.lastUse.at<90)))continue;
  const actor=current.residents.find(r=>r.id===row.actorId);
  if(!actor||actor.activity!=='WAIT'||!canStartElective(world,actor,{care}))continue;
  const n=row.needs,kind=row.capability.kind;
  const traits=world.npc(actor.id).personality()?.traits??{};
  const score=repair?80:kind==='NAP'?(n.energy<65?65-n.energy:0):kind==='RELAX'?(n.stress>=35?n.stress-25:0):n.energy>=65&&n.stress>=20?5+(traits.initiative??5):0;
  if(score<=0)continue;
  for(const tile of row.accessTiles){
   const route=previewRoute({snapshot:current,layout,personId:actor.id,target:tile,careClosed:careClosedFor(care,actor.id)});
   if(route.steps!==null&&route.steps<40)candidates.push({row,tile,repair,score:score-route.steps*.25,steps:route.steps});
  }
 }
 for(const c of candidates.sort((a,b)=>b.score-a.score||a.steps-b.steps||a.row.orderId.localeCompare(b.row.orderId)||a.tile.y-b.tile.y||a.tile.x-b.tile.x)){
  if(submit(world,c.row.actorId,{type:c.repair?'FURNISH_USE_REPAIR':'FURNISH_USE_RESERVE',orderId:c.row.orderId,tile:c.tile,...(c.repair?{hammerId:c.row.repairHammerId}:{})}))return;
 }
}
