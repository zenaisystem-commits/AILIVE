import {pbrImage} from './pbr-skins.mjs';
/** Optional external material skin over the existing canonical floor geometry.
 * No changes to navigation, interactions, ownership or world persistence.
 * An absent or failed image is a strict no-op; existing procedural floors remain.
 */
const TILE=10;
export const FLOOR_TEXTURE_FILE='oak-floor.png';
const WOOD=new Set(['private','vacant','hall']);
let oak=null,loading=false;
const extraTextures = new Map();
let extraStarted=false;
const EXTRA_FLOORS=Object.freeze({kitchen:'kitchen-limestone.png',living:'walnut-floor.png',workshop:'walnut-floor.png',bath:'bathroom-floor.png',wc:'bathroom-floor.png'});
export function readyExternalFloorTextures(){return [...extraTextures.keys()];}
export function preloadAdditionalFloorTextures(onLoaded=()=>{},ImageCtor=typeof Image==='undefined'?null:Image){
 if(extraStarted||!ImageCtor)return; extraStarted=true;
 for(const name of new Set(Object.values(EXTRA_FLOORS))){
  const image=new ImageCtor();image.onload=()=>{if(image.naturalWidth>0&&image.naturalHeight>0){extraTextures.set(name,image);onLoaded(name);}};image.onerror=()=>{};image.src='/textures/'+name;
 }
}

export function isFloorTextureReady(){return !!oak;}
export function preloadFloorTexture(onLoaded=()=>{},ImageCtor=typeof Image==='undefined'?null:Image){
 if(loading||!ImageCtor)return;
 loading=true;
 const image=new ImageCtor();
 image.onload=()=>{
  if(image.naturalWidth>0&&image.naturalHeight>0){oak=image;onLoaded();}
 };
 image.onerror=()=>{}; // keep deterministic canvas fallback
 image.src='/textures/'+FLOOR_TEXTURE_FILE;
}
export function drawOptionalFloorTexture(ctx,kind,r){
 const externalName=EXTRA_FLOORS[kind];
 const pbrName=kind==='kitchen'?'kitchen-limestone.png':WOOD.has(kind)?'oak-floor.png':null;
 const texture=(pbrName&&pbrImage(pbrName))||(externalName?extraTextures.get(externalName):(WOOD.has(kind)?oak:null));
 if(!texture)return false;
 const x=r.x*TILE,y=r.y*TILE,w=r.w*TILE,h=r.h*TILE;
 // Fixed world-scale repeats (~12 tiles per repeat), regardless of room size.
 // Clip to canonical room rectangle: no new room, collision or geometry.
 const side=120;
 ctx.save();
 try{
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  // Stone should cover the procedural timber below it; wood still picks up its warm base.
  ctx.globalAlpha=kind==='kitchen'?.98:externalName?.9:.91;
  for(let yy=Math.floor(y/side)*side;yy<y+h;yy+=side){
   for(let xx=Math.floor(x/side)*side;xx<x+w;xx+=side){
    ctx.drawImage(texture,xx,yy,side,side);
   }
  }
 }finally{ctx.restore();}
 return true;
}
export function resetFloorTextureForTests(){oak=null;loading=false;extraTextures.clear();extraStarted=false;}
