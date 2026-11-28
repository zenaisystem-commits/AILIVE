/** Versioned model-clock phase detection; no performed-work or sleep claim. */
import type {DomainStateV2} from './domain-v2.js';
export interface DailyRoutineV2 {
 personId:string;homeContextId:string;workContextId?:string;
 workDays?:number[];workStartMinute?:number;workEndMinute?:number;
 restStartMinute:number;restEndMinute:number;
}
export type RoutinePhaseV2='REST'|'WORK'|'FREE';
export const clockMinute=(at:number)=>at%1440;
const inWindow=(m:number,start:number,end:number)=>start<end?m>=start&&m<end:m>=start||m<end;
export function dailyPhase(r:DailyRoutineV2,at:number):RoutinePhaseV2 {
 const minute=clockMinute(at);
 if(inWindow(minute,r.restStartMinute,r.restEndMinute))return 'REST';
 if(r.workContextId!==undefined&&r.workDays!.includes(Math.floor(at/1440)%7)&&
    minute>=r.workStartMinute!&&minute<r.workEndMinute!)return 'WORK';
 return 'FREE';
}
export function routineFor(s:DomainStateV2,actorId:string):DailyRoutineV2|null{
 const c=s.socialVisits?.config;
 return c&&c.ruleVersion!==1?c.routines.find(x=>x.personId===actorId)??null:null;
}
export function untilProtected(r:DailyRoutineV2,at:number):number {
 const m=clockMinute(at);
 let closest=(r.restStartMinute-m+1440)%1440||1440;
 if(r.workContextId!==undefined)for(let day=0;day<8;day++){
   if(!r.workDays!.includes((Math.floor(at/1440)+day)%7))continue;
   const delta=day*1440+r.workStartMinute!-m;
   if(delta>0)closest=Math.min(closest,delta);
 }
 return closest;
}
