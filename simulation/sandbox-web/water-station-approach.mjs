/** Pure, read-only station approach. No resource transfer or movement bypass. */
import {previewRoute} from './route-preview.mjs';
export function findWaterStationApproach({snapshot,layout,personId,station,careOccupiedBy=null,careClosed=[],interaction=null}){
 const actor=snapshot?.residents?.find(r=>r.id===personId);
 if(!actor?.localTile||actor.localGoal||actor.transit)return null;
 const region=layout.regions?.find(r=>station.x>=r.x&&station.x<r.x+r.w&&station.y>=r.y&&station.y<r.y+r.h);
 const reserved=new Set(snapshot.residents.filter(r=>r.id!==personId&&r.localGoal)
  .map(r=>`${r.localGoal.x},${r.localGoal.y}`));
 const options=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const tile={x:station.x+dx,y:station.y+dy};
  // An interaction must remain in the domain action's *actual* access radius,
  // even when the published preferred standing tile is different.
  if(reserved.has(`${tile.x},${tile.y}`))continue;
  if(interaction&&Math.max(Math.abs(tile.x-interaction.x),Math.abs(tile.y-interaction.y))>1)continue;
  if(region&&!layout.regions.some(r=>r.contextId===region.contextId&&tile.x>=r.x&&tile.x<r.x+r.w&&tile.y>=r.y&&tile.y<r.y+r.h))continue;
  const route=previewRoute({snapshot,layout,personId,target:tile,careOccupiedBy,careClosed});
  if(route.status==='AT_TARGET')return {tile,steps:0};
  if(route.status==='REACHABLE')options.push({tile,steps:route.steps});
 }
 options.sort((a,b)=>a.steps-b.steps||a.tile.y-b.tile.y||a.tile.x-b.tile.x);
 return options[0]??null;
}
export const chooseWaterStationApproach=options=>findWaterStationApproach(options)?.tile??null;
