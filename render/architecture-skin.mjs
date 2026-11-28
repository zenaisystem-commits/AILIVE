import {pbrImage,pbrWallName} from './pbr-skins.mjs';
/**
 * Optional canonical architectural sprite skins for P10.
 * Coordinates, collision, door states and window placements come exclusively from
 * the existing localLayout. Missing images fall back to the original Canvas painter.
 */
export const ARCHITECTURE_FILES=Object.freeze([
 'wall-cap-horizontal.png','wall-cap-vertical.png','wall-cap-corner-nw.png',
 'door-oak-h-open.png','door-oak-h-closed.png','door-oak-v-open.png',
 'door-oak-v-closed.png','door-threshold-oak.png',
 'window-framed-h.png','window-framed-v.png'
]);
const registered=new Map();
let loading=false;
export function readyArchitectureSkins(){return [...registered.keys()];}
export function preloadArchitectureSkins(onLoaded=()=>{},ImageCtor=typeof Image==='undefined'?null:Image){
 if(loading||!ImageCtor)return;
 loading=true;
 for(const name of ARCHITECTURE_FILES){
  const img=new ImageCtor();
  img.onload=()=>{if(img.naturalWidth>0&&img.naturalHeight>0){registered.set(name,img);onLoaded(name);}};
  img.onerror=()=>{};
  img.src='/architecture/'+name;
 }
}
function stamped(ctx,name,x,y,w,h){
 const img=pbrImage(({
  'window-framed-h.png':'window-frame-north.png',
  'window-framed-v.png':'window-frame-east.png',
  'door-threshold-oak.png':'door-threshold-h.png',
  'door-oak-h-open.png':'door-wood-h-open.png',
  'door-oak-h-closed.png':'door-wood-h-closed.png',
  'door-oak-v-open.png':'door-wood-v-open.png',
  'door-oak-v-closed.png':'door-wood-v-closed.png',
  'wall-cap-horizontal.png':'wall-cap-h.png',
  'wall-cap-vertical.png':'wall-cap-v.png',
  'wall-cap-corner-nw.png':'wall-corner-nw.png'
 })[name])??registered.get(name);
 if(!img||!(w>0&&h>0))return false;
 ctx.drawImage(img,x,y,w,h);
 return true;
}
/** Draw a window at the exact canonical geometry; never spawn a new window. */
export function skinWindow(ctx,w,tile=10){
 if(!w||!Number.isFinite(w.x)||!Number.isFinite(w.y)||!(w.w>0))return false;
 const horizontal=w.side==='n'||w.side==='s';
 const name=horizontal?'window-framed-h.png':'window-framed-v.png';
 const span=w.w*tile, px=w.x*tile,py=w.y*tile,pw=horizontal?span:tile,ph=horizontal?tile:span;
 const pbr=pbrImage(w.side==='n'?'window-frame-north.png':w.side==='s'?'window-frame-south.png':'window-frame-east.png');
 if(pbr){ctx.drawImage(pbr,px,py,pw,ph);return true;}
 return stamped(ctx,name,px,py,pw,ph);
}
/** Reuse the current door state, including explicit closed doors. */
export function skinDoor(ctx,door,{horizontal,open,tile=10}={}){
 if(!door||!Number.isInteger(door.x)||!Number.isInteger(door.y))return false;
 const name=`door-oak-${horizontal?'h':'v'}-${open?'open':'closed'}.png`;
 const pbrName=door.id==='front-door'?`door-entry-${open?'open':'closed'}.png`:`door-wood-${horizontal?'h':'v'}-${open?'open':'closed'}.png`;
 const pbr=pbrImage(pbrName);
 if(pbr){
  const threshold=pbrImage(door.id==='front-door'?'door-threshold-open.png':horizontal?'door-threshold-h.png':'door-threshold-v.png');
  if(threshold)ctx.drawImage(threshold,door.x*tile,door.y*tile,tile,tile);
  ctx.drawImage(pbr,door.x*tile,door.y*tile,tile,tile);
  return true;
 }
 if(!registered.has(name))return false;
 stamped(ctx,'door-threshold-oak.png',door.x*tile,door.y*tile,tile,tile);
 return stamped(ctx,name,door.x*tile,door.y*tile,tile,tile);
}
/** Decorative wall edge over an EXISTING wall cell only. */
export function skinWallCaps(ctx,m,{tile=10,alpha=.56}={}){
 if(!m?.walls||!m.wallSet)return 0;
 if(!registered.has('wall-cap-horizontal.png')&&!registered.has('wall-cap-vertical.png')&&!pbrImage('wall-cap-h.png'))return 0;
 let count=0;ctx.save();ctx.globalAlpha=alpha;
 try{
  for(const cell of m.walls){
   const x=cell.x,y=cell.y;
   const north=!m.wallSet.has(`${x},${y-1}`),west=!m.wallSet.has(`${x-1},${y}`);
   const east=!m.wallSet.has(`${x+1},${y}`),south=!m.wallSet.has(`${x},${y+1}`);
   // Only explicit exposed edges, not arbitrary decorations or invented walls.
   const shape=pbrWallName(!north,!east,!south,!west);
   const pbr=pbrImage(shape);
   if(pbr){ctx.drawImage(pbr,x*tile,y*tile,tile,tile);count++;}
   else if(north&&west&&registered.has('wall-cap-corner-nw.png')){count+=Number(stamped(ctx,'wall-cap-corner-nw.png',x*tile,y*tile,tile,tile));}
   else if(north){count+=Number(stamped(ctx,'wall-cap-horizontal.png',x*tile,y*tile,tile,tile));}
   else if(west){count+=Number(stamped(ctx,'wall-cap-vertical.png',x*tile,y*tile,tile,tile));}
  }
 }finally{ctx.restore();}
 return count;
}
export function resetArchitectureSkinsForTests(){registered.clear();loading=false;}
