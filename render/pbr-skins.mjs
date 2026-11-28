/**
 * Optional, read-only PBR-style visual skin for the existing P07 canonical world.
 * The library contains 37 immutable source PNGs from the checked user-supplied
 * Studio. Only images used by the active house are preloaded; all others remain
 * available for authored future recipes. Nothing here modifies world state.
 */
import {drawArtImage} from './furniture-art.mjs';

const FURNITURE = Object.freeze({
  'p-seven-counter-wide.png':Object.freeze({id:'k-counter',kind:'counter',w:10,h:2}),
  'p-seven-dining.png':Object.freeze({id:'k-dining',kind:'diningtable',w:8,h:4}),
  'p08-kitchen-stool.png':Object.freeze({id:'k-chairs',kind:'stools',w:8,h:1,repeat:true}),
  'p-seven-fridge-wide.png':Object.freeze({id:'k-fridge',kind:'fridge',w:2,h:1}),
  'p-seven-cabinet-wide.png':Object.freeze({id:'k-cabinet',kind:'pantrycabinet',w:3,h:1}),
  'p-seven-sofa.png':Object.freeze({id:'l-sofa',kind:'sofa',w:6,h:2}),
  'p08-living-armchair.png':Object.freeze({id:'l-armchair',kind:'armchair',w:1,h:1}),
  'p08-living-coffee.png':Object.freeze({id:'l-coffee',kind:'coffeetable',w:3,h:1}),
});
const ARCHITECTURE = Object.freeze([
  'wall-cap-h.png','wall-cap-v.png','wall-cap-end.png',
  'wall-corner-ne.png','wall-corner-se.png','wall-corner-sw.png','wall-corner-nw.png',
  'wall-tee-n.png','wall-tee-e.png','wall-tee-s.png','wall-tee-w.png','wall-cross.png',
  'door-wood-h-closed.png','door-wood-h-open.png','door-wood-v-closed.png','door-wood-v-open.png',
  'door-entry-open.png','door-entry-closed.png','door-threshold-h.png','door-threshold-v.png',
  'door-threshold-open.png','window-frame-north.png','window-frame-south.png','window-frame-east.png'
]);
const FLOORS=Object.freeze(['oak-floor.png','kitchen-limestone.png']);
export const PBR_ACTIVE_FILES=Object.freeze([...FLOORS,...Object.keys(FURNITURE),...ARCHITECTURE]);
const images=new Map();
let started=false;
export function readyPbrAssetNames(){return [...images.keys()];}
export function pbrImage(name){return images.get(name)??null;}
export function preloadPbrSkins(onLoaded=()=>{},ImageCtor=typeof Image==='undefined'?null:Image){
 if(started||!ImageCtor)return;
 started=true;
 for(const name of PBR_ACTIVE_FILES){
  const img=new ImageCtor();
  img.onload=()=>{if(img.naturalWidth>0&&img.naturalHeight>0){images.set(name,img);onLoaded(name);}};
  img.onerror=()=>{}; // old P10 renderer remains the fallback
  img.src=`/pbr/${name}`;
 }
}
export function pbrFurnitureName(f){
 if(!f||typeof f!=='object')return null;
 for(const [name,s] of Object.entries(FURNITURE)){
  if(f.id===s.id&&f.kind===s.kind&&f.w===s.w&&f.h===s.h)return name;
 }
 return null;
}
/** Return false if the image is missing or the canonical footprint differs. */
export function drawPbrFurniture(ctx,f){
 const key=pbrFurnitureName(f),img=key&&images.get(key),spec=key&&FURNITURE[key];
 if(!img)return false;
 drawArtImage(ctx,img,f,{repeat:spec.repeat});
 return true;
}
/** A purely visual choice; this does not modify collision or door state. */
export function pbrWallName(n,e,s,w){
 const count=Number(n)+Number(e)+Number(s)+Number(w);
 if(count===4)return 'wall-cross.png';
 if(count===3)return `wall-tee-${!n?'n':!e?'e':!s?'s':'w'}.png`;
 if(count===2){
  if(n&&s)return 'wall-cap-v.png';
  if(e&&w)return 'wall-cap-h.png';
  return `wall-corner-${n?'n':'s'}${e?'e':'w'}.png`;
 }
 if(count===1)return n||s?'wall-cap-v.png':'wall-cap-h.png';
 return 'wall-cap-end.png';
}
export function resetPbrSkinsForTests(){images.clear();started=false;}
