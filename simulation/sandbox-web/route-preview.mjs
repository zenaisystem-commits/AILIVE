/** Read-only domain-topology route preview. Never commits a journal action.
 * Uses the exact SDK BFS primitive and its closed-door/occupancy conventions;
 * any future actor decision may invalidate this route, so it is never promised.
 */
import {findTilePath} from '../dist/core/local-navigation.js';
const k=p=>`${p.x},${p.y}`;
export function previewRoute({snapshot,layout,personId,target,careOccupiedBy=null,careClosed=[]}){
 if(!Number.isSafeInteger(target.x)||!Number.isSafeInteger(target.y)||
    target.x<0||target.y<0||target.x>=layout.width||target.y>=layout.height)
  return {status:'OUT_OF_BOUNDS',path:[],steps:null};
 const actor=snapshot.residents.find(r=>r.id===personId);
 if(!actor?.localTile||actor.transit)return {status:'ACTOR_UNAVAILABLE',path:[],steps:null};
 const blocked=new Set((layout.navigationObstacles??layout.obstacles).map(k));
 // Mirror the canonical H2 access extension, derived solely from the provided
 // published layout: never preview routes into another resident's bedroom.
 for(const room of layout.privateRooms??[])if(room.access==='RESIDENT_ONLY'&&room.residentId!==personId)
  for(let yy=room.y;yy<room.y+room.h;yy++)for(let xx=room.x;xx<room.x+room.w;xx++)blocked.add(`${xx},${yy}`);
 if(careOccupiedBy&&careOccupiedBy!==personId&&layout.bathroom){
  const r=layout.bathroom;
  for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)blocked.add(`${x},${y}`);
 }
 for(const r of careClosed)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)blocked.add(`${x},${y}`);
 for(const door of layout.doors)if(snapshot.localDoors?.[door.id]===false)blocked.add(k(door));
 if(blocked.has(k(target)))return {status:'BLOCKED_TILE',path:[],steps:null};
 for(const other of snapshot.residents)if(other.id!==personId&&other.localTile)blocked.add(k(other.localTile));
 if(blocked.has(k(target)))return {status:'OCCUPIED',path:[],steps:null};
 const path=findTilePath({width:layout.width,height:layout.height,blocked},actor.localTile,target);
 return path?{status:path.length===1?'AT_TARGET':'REACHABLE',path,steps:path.length-1}:
   {status:'NO_ROUTE',path:[],steps:null};
}

/** Return the next legitimate move or door action on a reachable approach. */
export function previewApproach(query){
 const {snapshot,layout,personId,target,careClosed=[],preferShortcuts=false}=query;
 const route=previewRoute(query);
 const direct=route.status==='REACHABLE'?{steps:route.steps,action:{type:'MOVE_LOCAL',x:target.x,y:target.y}}:
  route.status==='AT_TARGET'?{steps:0,action:null}:null;
 if(route.status==='AT_TARGET'||direct&&!preferShortcuts)return direct;
 if(route.status!=='NO_ROUTE'&&!direct)return null;
 const doors=layout.doors.filter(d=>snapshot.localDoors?.[d.id]===false&&
  !layout.privateRooms?.some(r=>r.doorId===d.id&&r.residentId!==personId)&&
  !careClosed.some(r=>r.doorId===d.id));
 if(!doors.length)return direct;
 const opened={...snapshot.localDoors,...Object.fromEntries(doors.map(d=>[d.id,true]))};
 const plan=previewRoute({...query,snapshot:{...snapshot,localDoors:opened}});
 if(plan.status!=='REACHABLE')return direct;
 const onPath=tile=>doors.some(d=>k(tile)===k(d));
 // Door operation and the next dispatch each cost time. Require a strict
 // improvement; ties retain the existing route rather than churn its goal.
 const cost=plan.steps+plan.path.filter(onPath).length;
 if(direct&&cost+1>=direct.steps)return direct;
 const first=plan.path.findIndex(onPath);
 if(first<1)return direct;
 const door=doors.find(d=>k(d)===k(plan.path[first]));
 return {steps:preferShortcuts?cost:plan.steps,action:first===1?{type:'USE_LOCAL_DOOR',doorId:door.id,open:true}:
  {type:'MOVE_LOCAL',...plan.path[first-1]}};
}
