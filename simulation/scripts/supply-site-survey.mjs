/** Verification-only structural route estimate. Never creates a site or changes world geometry.
 * Public paths exclude private and care rooms; all other doors are assumed open.
 * Candidate anchors are hypotheses, not footprints, construction proposals or permissions. */
import {findTilePath,tileIsOpen} from '../dist/core/local-navigation.js';
const key=p=>`${p.x},${p.y}`;
const inside=(r,p)=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;
const validPoint=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y);
export function surveySupplySites({config,fridge,candidates=[],protectedTiles=[]}){
 if(!config||!Number.isSafeInteger(config.width)||!Number.isSafeInteger(config.height)||config.width<1||config.height<1||config.width>128||config.height>128||!validPoint(fridge)||!validPoint(config.houseProfile?.foodDepot)||!Array.isArray(candidates)||candidates.length>32||!Array.isArray(protectedTiles)||protectedTiles.some(p=>!validPoint(p)))throw Error('INVALID_SUPPLY_SURVEY');
 const blocked=new Set(config.blocked.map(key));
 for(const r of [...(config.privateRooms??[]),...(config.houseProfile.careRooms??[])])for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)blocked.add(key({x,y}));
 const grid={width:config.width,height:config.height,blocked};
 const context=(p,id)=>config.zones.some(r=>r.contextId===id&&inside(r,p));
 const approaches=(p,id)=>Array.from({length:9},(_,i)=>({x:p.x+i%3-1,y:p.y+Math.floor(i/3)-1})).filter(t=>tileIsOpen(grid,t)&&context(t,id));
 const kitchen=approaches(fridge,fridge.contextId??'cafe');
 const protectedSet=new Set(protectedTiles.map(key));
 const depot=config.houseProfile.foodDepot;
 const measure=(site,baseline)=>{
  if(!validPoint(site)||!tileIsOpen(grid,site)||!context(site,depot.contextId))return {site,status:'INVALID_ANCHOR'};
  if(!baseline&&protectedSet.has(key(site)))return {site,status:'PROTECTED_ANCHOR'};
  let best=null;
  for(const from of approaches(site,depot.contextId))for(const to of kitchen){
   const path=findTilePath(grid,from,to);
   if(path&&(!best||path.length<best.path.length))best={from,to,path};
  }
  return best?{site,status:'REACHABLE',steps:best.path.length-1,...best}:{site,status:'NO_PUBLIC_ROUTE'};
 };
 const baseline=measure({x:depot.x,y:depot.y},true);
 const alternatives=candidates.map(p=>measure({x:p?.x,y:p?.y},false)).map(r=>({...r,savedSteps:baseline.status==='REACHABLE'&&r.status==='REACHABLE'?baseline.steps-r.steps:null}));
 return {schemaVersion:1,layoutRevision:config.houseProfile.layoutRevision,layoutHash:config.houseProfile.layoutHash,baseline,alternatives,limitations:'Static public-route estimate, open doors, no occupancy, no care-room or private-room passage. No building footprint, land rights, placement clearance, costs, demand, delivery-channel or autonomous acceptance check. Not a world mutation or travel-time guarantee.'};
}
