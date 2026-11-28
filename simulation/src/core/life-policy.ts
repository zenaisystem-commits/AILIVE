/** Portable and deterministic L1 hunger policy. Pure advisory decisions only.
 * The WorldStore still validates location, ownership, availability and effects.
 * Does NOT assert that all NPCs know all food sources: the active fixture declares a shared kitchen known to the residents.
 */
import type {FoodAmounts} from './domain-life.js';
export interface FoodDecisionObservation {
 actorId:string;hunger:number;contextId:string;
 tile:{x:number;y:number}|null;goal:{x:number;y:number}|null;inTransit:boolean;
 inventory:FoodAmounts;fridge:{x:number;y:number;contextId:string;stock:FoodAmounts};
}
export type FoodIntent={type:'LIFE_EAT'|'LIFE_TAKE';food:'bread'|'apple';reason:'OWNED_FOOD'|'SHARED_PANTRY'}|
 {type:'MOVE_LOCAL';x:number;y:number;reason:'KNOWN_SHARED_PANTRY'};
export const FOOD_POLICY_THRESHOLD_V1=78;
export function decideFoodIntent(o:FoodDecisionObservation):FoodIntent|null{
 if(!o.tile||o.goal||o.inTransit||o.hunger<FOOD_POLICY_THRESHOLD_V1)return null;
 const held=o.inventory.bread>0?'bread':o.inventory.apple>0?'apple':null;
 if(held)return {type:'LIFE_EAT',food:held,reason:'OWNED_FOOD'};
 const stocked=o.fridge.stock.bread>0?'bread':o.fridge.stock.apple>0?'apple':null;
 if(!stocked)return null;
 if(o.contextId===o.fridge.contextId&&Math.max(Math.abs(o.tile.x-o.fridge.x),Math.abs(o.tile.y-o.fridge.y))<=1)
  return {type:'LIFE_TAKE',food:stocked,reason:'SHARED_PANTRY'};
 return {type:'MOVE_LOCAL',x:o.fridge.x,y:o.fridge.y,reason:'KNOWN_SHARED_PANTRY'};
}
