/** Read-only, actor-scoped social food evidence reconstructed from canonical
 * FoodRecord receipts. No invented thoughts or retrospective reasons.
 */
import type {LifeStateV1} from './domain-life.js';
export interface FoodSocialEvidence {
 actorId:string;
 offers:Array<{offerId:string;counterpartId:string;direction:'GIVEN'|'RECEIVED';food:'bread'|'apple';
  offeredAt:number;resolvedAt:number|null;expiresAt?:number;outcome:'PENDING'|'ACCEPTED'|'DECLINED'|'EXPIRED'|'WITHDRAWN';
  receiptIds:string[];transferred:boolean}>;
 witnessedFoodActions:Array<{receiptId:string;kind:'TAKE'|'EAT';minute:number;food:'bread'|'apple'}>;
 shortage:{fridgeEmpty:boolean;breadRemaining:number;applesRemaining:number};
}
export function projectFoodSocialEvidence(life:LifeStateV1|null,actorId:string):FoodSocialEvidence|null{
 if(!life||!Object.hasOwn(life.residents,actorId))return null;
 const offers=Object.values(life.offers).filter(o=>o.from===actorId||o.to===actorId)
  .sort((a,b)=>b.createdAt-a.createdAt||a.id.localeCompare(b.id)).slice(0,24)
  .map(o=>({offerId:o.id,counterpartId:o.from===actorId?o.to:o.from,
    direction:(o.from===actorId?'GIVEN':'RECEIVED') as 'GIVEN'|'RECEIVED',
    food:o.kind,offeredAt:o.createdAt,resolvedAt:o.resolvedAt,...(o.expiresAt===undefined?{}:{expiresAt:o.expiresAt}),outcome:o.status,
    receiptIds:[o.id,...(o.status==='PENDING'?[]:[`${o.id}:${o.status==='ACCEPTED'?'ACCEPT':o.status==='EXPIRED'?'EXPIRE':o.status==='WITHDRAWN'?'WITHDRAW':'DECLINE'}`])],
    transferred:o.status==='ACCEPTED'}));
 const witnessedFoodActions=life.history.filter(e=>e.actorId===actorId&&(e.kind==='TAKE'||e.kind==='EAT'))
  .slice(-15).reverse().map(e=>({receiptId:e.id,kind:e.kind as 'TAKE'|'EAT',minute:e.minute,food:e.food}));
 return {actorId,offers,witnessedFoodActions,shortage:{
  fridgeEmpty:life.fridge.stock.bread+life.fridge.stock.apple===0,
  breadRemaining:life.fridge.stock.bread,applesRemaining:life.fridge.stock.apple}};
}
