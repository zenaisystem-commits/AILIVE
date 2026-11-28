/**
 * Raster assets are a presentation-only skin for existing, journal-backed layout furniture.
 * Explicit kind + footprint bindings prevent accidental phantom geometry.
 * A failed/unavailable image is indistinguishable from no skin: the canonical vector
 * painter remains the fallback. No network or browser globals are touched on import.
 */
import {DECOR} from './decor-catalog.mjs';
import {P07_SPRITES} from './sprite-catalog.mjs';
import {P08_SPRITES} from './sprite-external-p08.mjs';
import {drawPbrFurniture} from './pbr-skins.mjs';
import {drawArtImage} from './furniture-art.mjs';
const BED_OWNERS = new Set(['lea', 'mia', 'tim', 'jonas', 'sarah', 'nora']);
const ASSET_SPECS = Object.freeze({
  'sofa-leather': Object.freeze({kind:'sofa',w:6,h:1}),
  'dining-walnut': Object.freeze({kind:'diningtable',w:5,h:2}),
  'counter-walnut': Object.freeze({kind:'counter',w:5,h:1}),
  'workbench-oak': Object.freeze({kind:'workbench',w:5,h:1}),
  ...P07_SPRITES,
  ...P08_SPRITES,
  ...Object.fromEntries([...BED_OWNERS].map(owner=>[`bed-${owner}`,Object.freeze({kind:'bed',w:2,h:3,owner})]))
});
export const SPRITE_FILES = Object.freeze([...Object.keys(ASSET_SPECS),...Object.keys(DECOR)].map(name=>`${name}.png`));

export function spriteForFurniture(f){
  if(!f||typeof f!=='object')return null;
  const exact=Object.entries(P08_SPRITES).find(([,s])=>s.ids.includes(f.id)&&s.kind===f.kind&&s.w===f.w&&s.h===f.h)
    ??Object.entries(P07_SPRITES).find(([,s])=>s.ids.includes(f.id)&&s.kind===f.kind&&s.w===f.w&&s.h===f.h);
  if(exact)return exact[0];
  const name=f.kind==='bed'&&BED_OWNERS.has(f.owner)&&!f.plain?`bed-${f.owner}`:
    f.kind==='sofa'?'sofa-leather':
    f.kind==='diningtable'?'dining-walnut':
    f.kind==='counter'?'counter-walnut':
    f.kind==='workbench'?'workbench-oak':null;
  const spec=name&&ASSET_SPECS[name];
  return spec&&spec.w===f.w&&spec.h===f.h?name:null;
}

const loaded=new Map();
const pending=new Set();
let started=false;
export const spriteImage = name => loaded.get(name);
export function readySpriteNames(){return [...loaded.keys()];}
export function preloadSpriteAssets(onLoaded=()=>{},ImageCtor=typeof Image!=='undefined'?Image:null){
  if(started||!ImageCtor)return;
  started=true;
  for(const file of SPRITE_FILES){
    const name=file.slice(0,-4);
    const img=new ImageCtor();pending.add(name);
    img.onload=()=>{
      pending.delete(name);
      if(img.naturalWidth>0&&img.naturalHeight>0){loaded.set(name,img);onLoaded(name);}
    };
    img.onerror=()=>{pending.delete(name);};
    img.src=`/sprites/${name}.png`;
  }
}

/** Return false to let the existing Canvas painter draw instead. */
export function drawFurnitureSprite(ctx,f){
  const name=spriteForFurniture(f),img=name&&loaded.get(name);
  const spec=ASSET_SPECS[name];
  if((!img||!spec?.preferAuthored)&&drawPbrFurniture(ctx,f))return true;
  if(!img)return false;
  drawArtImage(ctx,img,f,{repeat:spec.renderMode==='repeat',sourceRect:spec.sourceRect,shadow:true});
  return true;
}

/** Test helper; no effect on gameplay or persistence. */
export function resetSpriteCacheForTests(){loaded.clear();pending.clear();started=false;}
