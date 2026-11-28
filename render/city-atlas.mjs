/**
 * Composable, signed-coordinate city district design atlas.
 * A document of proposals, NOT built local-space zones: routing, land rights,
 * crowd simulation and journaled construction still belong to the world domain.
 */
import {createCityDesign,validateCityDesign,CITY_STYLES,drawCityDesign} from './city-design.mjs';

export const CITY_ATLAS_VERSION=1;
const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const area=d=>({x:d.origin.x,y:d.origin.y,w:d.width,h:d.height});
const valid=n=>Number.isSafeInteger(n)&&n>=-100000&&n<=100000;
const styles=CITY_STYLES;
const clamp=(a,lo,hi)=>Math.min(hi,Math.max(lo,a));
export function cityAtlasBounds(atlas){
 const areas=atlas.districts.map(area);
 if(!areas.length)return {x:0,y:0,w:0,h:0};
 const x=Math.min(...areas.map(a=>a.x)),y=Math.min(...areas.map(a=>a.y));
 return {x,y,w:Math.max(...areas.map(a=>a.x+a.w))-x,h:Math.max(...areas.map(a=>a.y+a.h))-y};
}
function sharedEdge(a,b){
 const horizontal=(a.x+a.w===b.x||b.x+b.w===a.x)&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>=4;
 const vertical=(a.y+a.h===b.y||b.y+b.h===a.y)&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>=4;
 return horizontal||vertical;
}
export function validateCityAtlas(atlas){
 if(!atlas||atlas.schema!=='alw.city.atlas'||atlas.version!==CITY_ATLAS_VERSION||atlas.status!=='DESIGN_ONLY_NOT_BUILT'||
   !Array.isArray(atlas.districts)||atlas.districts.length<1||atlas.districts.length>24||
   !Array.isArray(atlas.connections)||atlas.connections.length!==atlas.districts.length-1)throw Error('INVALID_CITY_ATLAS');
 const ids=new Set(),districts=new Map();
 for(const d of atlas.districts){
  validateCityDesign(d);
  if(ids.has(d.id)||!valid(d.origin.x)||!valid(d.origin.y))throw Error('DUPLICATE_OR_INVALID_DISTRICT');
  for(const prev of districts.values())if(intersects(area(d),area(prev)))throw Error('OVERLAPPING_CITY_DISTRICTS');
  ids.add(d.id);districts.set(d.id,d);
 }
 const linked=new Set([atlas.districts[0].id]);
 for(const c of atlas.connections){
  if(!ids.has(c.from)||!ids.has(c.to)||c.from===c.to||!sharedEdge(area(districts.get(c.from)),area(districts.get(c.to)))||
    !Number.isFinite(c.x)||!Number.isFinite(c.y))throw Error('INVALID_CITY_CONNECTION');
  const a=area(districts.get(c.from)),b=area(districts.get(c.to));
  const alongHorizontal=(a.x+a.w===b.x||b.x+b.w===a.x),
   onShared=alongHorizontal ?
    c.x===(a.x+a.w===b.x?b.x:a.x)&&c.y>=Math.max(a.y,b.y)&&c.y<Math.min(a.y+a.h,b.y+b.h) :
    c.y===(a.y+a.h===b.y?b.y:a.y)&&c.x>=Math.max(a.x,b.x)&&c.x<Math.min(a.x+a.w,b.x+b.w);
  if(!onShared)throw Error('INVALID_CITY_CONNECTION_POINT');
  const roadCrosses=(d)=>d.roads.some(r=>r.kind==='avenue'&&(alongHorizontal?
   r.w===d.width&&d.origin.y+r.y<=c.y&&d.origin.y+r.y+r.h>c.y:
   r.h===d.height&&d.origin.x+r.x<=c.x&&d.origin.x+r.x+r.w>c.x));
  if(!roadCrosses(districts.get(c.from))||!roadCrosses(districts.get(c.to)))throw Error('DISCONNECTED_DISTRICT_STREETS');
  linked.add(c.from);linked.add(c.to);
 }
 if(linked.size!==ids.size)throw Error('DISCONNECTED_CITY_ATLAS');
 // Reachability, not just incidence: every district must connect to the first.
 const visited=new Set([atlas.districts[0].id]),todo=[atlas.districts[0].id];
 while(todo.length){const here=todo.pop();for(const c of atlas.connections){const there=c.from===here?c.to:c.to===here?c.from:null;
   if(there&&!visited.has(there)){visited.add(there);todo.push(there);}}}
 if(visited.size!==ids.size)throw Error('DISCONNECTED_CITY_ATLAS');
 return true;
}
/** First district is deliberately a proposal: existing persisted world is unchanged. */
export function createCityAtlas({seed=21,style='mixed',density=.65}={}){
 const district=createCityDesign({id:'district-1',seed,width:64,height:46,style,density});
 const atlas={schema:'alw.city.atlas',version:CITY_ATLAS_VERSION,status:'DESIGN_ONLY_NOT_BUILT',districts:[district],connections:[]};
 validateCityAtlas(atlas);return atlas;
}
/**
 * Attach a distinct quarter to an existing quarter, with shared avenue entrances.
 * No fixed global grid: width/height and building parcels vary independently.
 */
export function appendCityDistrict(atlas,{style='mixed',density=.65,seed=null,direction=null,anchorId=null}={}){
 validateCityAtlas(atlas);
 if(atlas.districts.length>=24)throw Error('CITY_ATLAS_LIMIT_REACHED');
 if(!styles.includes(style)||typeof density!=='number'||density<0||density>1||!Number.isFinite(density))throw Error('INVALID_CITY_ATLAS_OPTIONS');
 const index=atlas.districts.length+1;const nextSeed=seed??(index*97+11);
 const anchor=atlas.districts.find(d=>d.id===(anchorId??atlas.districts[atlas.districts.length-1].id));
 if(!anchor||!Number.isSafeInteger(nextSeed)||nextSeed<0||nextSeed>2147483647)throw Error('INVALID_CITY_ATLAS_OPTIONS');
 const cycle=['east','south','west','north'];
 const directions=direction?[direction]:[...cycle.slice((index-2)%4),...cycle.slice(0,(index-2)%4)];
 for(const way of directions){
  if(!['east','south','west','north'].includes(way))throw Error('INVALID_CITY_DIRECTION');
  // Sizes vary without forcing uniform blocks, and shared streets remain aligned.
  const vary=(nextSeed+index*17)%19-9;
  const eastWest=way==='east'||way==='west';
  const width=eastWest?clamp(anchor.width+vary,32,92):clamp(anchor.width+Math.floor(vary/2),32,92);
  const height=eastWest?clamp(anchor.height+Math.floor(vary/2),28,90):clamp(anchor.height+vary,28,90);
  const origin={
   x:way==='east'?anchor.origin.x+anchor.width:way==='west'?anchor.origin.x-width:anchor.origin.x+Math.floor((anchor.width-width)/2),
   y:way==='south'?anchor.origin.y+anchor.height:way==='north'?anchor.origin.y-height:anchor.origin.y+Math.floor((anchor.height-height)/2)
  };
  if(!valid(origin.x)||!valid(origin.y))continue;
  if(atlas.districts.some(d=>intersects(area(d),{...origin,w:width,h:height})))continue;
  const mainRoad=eastWest?anchor.roads.find(r=>r.kind==='avenue'&&r.w===anchor.width):anchor.roads.find(r=>r.kind==='avenue'&&r.h===anchor.height);
  if(!mainRoad)throw Error('MISSING_MAIN_ROAD');
  const crossing=eastWest?anchor.origin.y+mainRoad.y+1:anchor.origin.x+mainRoad.x+1;
  const street=eastWest?{streetY:crossing-origin.y}:{streetX:crossing-origin.x};
  if(eastWest&&(street.streetY<4||street.streetY>height-7)||!eastWest&&(street.streetX<4||street.streetX>width-7))continue;
  const d=createCityDesign({id:`district-${index}`,seed:nextSeed,width,height,origin,style,density,...street});
  const connection=eastWest?{from:anchor.id,to:d.id,x:way==='east'?origin.x:anchor.origin.x,y:crossing}:
    {from:anchor.id,to:d.id,x:crossing,y:way==='south'?origin.y:anchor.origin.y};
  const result={...atlas,districts:[...atlas.districts,d],connections:[...atlas.connections,connection]};
  validateCityAtlas(result);return result;
 }
 throw Error('NO_ADJACENT_DISTRICT_SPACE');
}
/** Draw many sectors in one bounded overview, using shared global tile coordinates. */
export function drawCityAtlas(ctx,atlas,{width=660,height=330,padding=18}={}){
 validateCityAtlas(atlas);
 if(!ctx||!Number.isFinite(width)||!Number.isFinite(height)||width<100||height<100)throw Error('INVALID_CITY_ATLAS_PREVIEW');
 const bounds=cityAtlasBounds(atlas),tile=Math.min((width-2*padding)/bounds.w,(height-2*padding)/bounds.h,10);
 ctx.save();
 try{
  ctx.fillStyle='#364e44';ctx.fillRect(0,0,width,height);
  const offsetX=(width-bounds.w*tile)/2,offsetY=(height-bounds.h*tile)/2;
  for(const d of atlas.districts){
   ctx.save();ctx.translate(offsetX+(d.origin.x-bounds.x)*tile,offsetY+(d.origin.y-bounds.y)*tile);
   // drawCityDesign enforces min tile=2, so zoom the normal 10px drawing down safely.
   ctx.scale(tile/10,tile/10);drawCityDesign(ctx,d,{tile:10});ctx.restore();
  }
  for(const c of atlas.connections){
   const x=offsetX+(c.x-bounds.x)*tile,y=offsetY+(c.y-bounds.y)*tile;
   ctx.strokeStyle='#e9c58a';ctx.lineWidth=Math.max(1.5,tile*.38);ctx.beginPath();
   ctx.moveTo(x-2,y-2);ctx.lineTo(x+2,y+2);ctx.stroke();
  }
 }finally{ctx.restore();}
 return bounds;
}
