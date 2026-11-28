/** Layout-bound work access: the physical work desk, not a hard-coded tile.
 * A fresh V2 receipt is validated again by the Domain using the stored
 * layout revision, independently of this path preview.
 */
import {workDeskForRevision} from '../dist/core/domain-livelihood.js';
import {buildingWorkstations,COTTAGE_BLUEPRINT_ID} from '../dist/core/construction-catalog.js';
import {previewRoute} from './route-preview.mjs';

export function workDeskForLayout(layout){
 const desk=workDeskForRevision(layout?.revision);
 const published=layout?.furniture?.find(f=>f.id==='w-desk');
 if(!desk||!published||['x','y','w','h'].some(key=>desk[key]!==published[key])||!published.solid||published.kind!=='desk')
  throw new Error('LIVELIHOOD_LAYOUT_DESK_MISMATCH');
 return desk;
}
export function atWorkDesk(layout,actor){
 const desk=workDeskForLayout(layout),tile=actor?.localTile;
 if(!tile||actor.localGoal||actor.transit)return false;
 return (!layout.cottage||layout.cottage.residentId!==actor.id)&&actor.contextId==='work'&&tile.x>=desk.x-1&&tile.x<=desk.x+desk.w&&
  tile.y>=desk.y-1&&tile.y<=desk.y+desk.h||workstations(layout,actor.id).some(station=>
   actor.contextId===station.contextId&&tile.x===station.x&&tile.y===station.y);
}
function workstations(layout,personId){
 return buildingWorkstations((layout.structures??[]).filter(b=>layout.cottage?.residentId===personId?
  b.id===layout.cottage.buildingId:b.blueprintId!==COTTAGE_BLUEPRINT_ID));
}
export function chooseWorkDeskApproach({snapshot,layout,personId,careClosed=[],sharedAvailable=true,sharedOnly=false}){
 const desk=workDeskForLayout(layout);
 const reserved=new Set(snapshot.residents.filter(r=>r.id!==personId&&r.localGoal)
  .map(r=>`${r.localGoal.x},${r.localGoal.y}`));
 const candidates=[];
 if(sharedAvailable&&layout.cottage?.residentId!==personId)for(let y=desk.y-1;y<=desk.y+desk.h;y++)for(let x=desk.x-1;x<=desk.x+desk.w;x++){
  if(x>=desk.x&&x<desk.x+desk.w&&y>=desk.y&&y<desk.y+desk.h)continue;
  if(reserved.has(`${x},${y}`))continue;
  if(!layout.regions.some(r=>r.contextId==='work'&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h))continue;
  const route=previewRoute({snapshot,layout,personId,target:{x,y},careClosed});
  if(route.status==='AT_TARGET'||route.status==='REACHABLE')candidates.push({tile:{x,y},steps:route.steps});
 }
 for(const station of sharedOnly?[]:workstations(layout,personId)){
  const tile={x:station.x,y:station.y};
  if(reserved.has(`${tile.x},${tile.y}`))continue;
  const route=previewRoute({snapshot,layout,personId,target:tile,careClosed});
  if(route.status==='AT_TARGET'||route.status==='REACHABLE')candidates.push({tile,steps:route.steps});
 }
 candidates.sort((a,b)=>a.steps-b.steps||a.tile.y-b.tile.y||a.tile.x-b.tile.x);
 return candidates[0]??null;
}
