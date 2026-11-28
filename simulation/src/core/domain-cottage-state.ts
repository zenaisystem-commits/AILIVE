/** Canonical domain cottage state; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {FoodKind} from './domain-life.js';
export const COTTAGE_START_CENTS=2400;

export const FOOD_BATCH=4;

export const cottageMember=(s:DomainStateV2,id:string)=>s.cottage?.residentId===id?s.cottage:undefined;

export function cottageHouse(s:DomainStateV2){
 return s.cottage?s.construction?.structures[s.cottage.buildingId]:undefined;
}

export const cottageEscrow=(s:DomainStateV2,food:FoodKind)=>s.cottage?.pending?.food===food?FOOD_BATCH:0;
