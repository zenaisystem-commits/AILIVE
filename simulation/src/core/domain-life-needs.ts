/** Canonical domain life needs; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
import type {LifeResident} from './domain-life.js';
export const clamp=(n:number)=>Math.max(0,Math.min(100,n));

export const HUNGER_POINT_MINUTES=30;

export function hungerAt(r:LifeResident,minute:number){return clamp(r.hungerBase+Math.floor((minute-r.atMinute)/HUNGER_POINT_MINUTES));}

export function lifeHunger(s:DomainStateV2,id:string):number|null{
 const r=s.life?.residents[id];return r?hungerAt(r,s.simMinute):null;
}
