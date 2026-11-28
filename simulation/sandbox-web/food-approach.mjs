/** H6 food approach, not a food award or autonomous profession.
 * Canonical LIFE_TAKE accepts any *real* tile within one tile of the fridge;
 * don't herd everyone toward one occupied tile. We return only currently
 * reachable targets and honour goal reservations already made by others.
 * The resulting MOVE_LOCAL still passes through the normal WorldStore gate.
 */
import {previewRoute} from './route-preview.mjs';
const key=p=>`${p.x},${p.y}`;
const inside=(r,p)=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;
export function findFoodApproach({snapshot,layout,personId,fridge,careClosed}){
 if(!snapshot||!layout||!fridge||!Number.isSafeInteger(fridge.x)||!Number.isSafeInteger(fridge.y))return null;
 const actor=snapshot.residents?.find(r=>r.id===personId);
 if(!actor?.localTile||actor.localGoal||actor.transit)return null;
 const reserved=new Set(snapshot.residents.filter(r=>r.id!==personId&&r.localGoal)
  .map(r=>key(r.localGoal)));
 const candidates=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const target={x:fridge.x+dx,y:fridge.y+dy};
  if(reserved.has(key(target))||!layout.regions?.some(r=>r.contextId===fridge.contextId&&inside(r,target)))continue;
  const route=previewRoute({snapshot,layout,personId,target,careClosed});
  if(route.status!=='REACHABLE'&&route.status!=='AT_TARGET')continue;
  candidates.push({target,steps:route.steps});
 }
 candidates.sort((a,b)=>a.steps-b.steps||a.target.y-b.target.y||a.target.x-b.target.x);
 return candidates[0]??null;
}
export const chooseFoodApproach=options=>findFoodApproach(options)?.target??null;
