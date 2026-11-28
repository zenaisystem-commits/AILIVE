/** Canonical domain water state; extracted without changing rules. */
import type {DomainStateV2} from './domain-v2.js';
export function workingOnWaterCatchment(s:DomainStateV2,id:string):boolean{
 const project=s.water?.catchment;
 return !!project&&project.installedAt===null&&project.lastWorkerId===id&&project.lastWorkedAt!==null&&s.simMinute-project.lastWorkedAt<=1;
}

export function waterStationPresent(s:DomainStateV2,id:string,t:{x:number;y:number}){
 const p=s.localSpace?.positions[id],a=s.scheduler.agents[id];
 // A station is operated from its own tile or an adjacent accessible tile.
 // Keep the context boundary: proximity through a wall into a different room
 // does not authorize pumping or pouring.
 const zones=s.localSpace?.config.zones??[];
 const regionOf=(q:{x:number;y:number})=>zones.find(z=>q.x>=z.x&&q.x<z.x+z.w&&q.y>=z.y&&q.y<z.y+z.h)?.contextId;
 const stationRegion=regionOf(t);
 return !!p?.tile&&!p.goal&&!a?.transit&&a?.activity==='WAIT'&&
   Math.max(Math.abs(p.tile.x-t.x),Math.abs(p.tile.y-t.y))<=1&&
   (s.localSpace?.config.schemaVersion===undefined||s.localSpace.config.schemaVersion<4||
     (!!stationRegion&&s.people[id]?.contextId===stationRegion&&regionOf(p.tile)===stationRegion));
}
