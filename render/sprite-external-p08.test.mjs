import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {P08_SPRITES} from './sprite-external-p08.mjs';
import {spriteForFurniture,SPRITE_FILES,drawFurnitureSprite,preloadSpriteAssets,resetSpriteCacheForTests} from './sprite-assets.mjs';
import {HOUSE_LAYOUT as P07} from '../simulation/sandbox-web/settlement-layout.mjs';
import {HOUSE_LAYOUT as P06} from '../simulation/sandbox-web/house-layout.mjs';

const ids=['vacant-bed','k-tank','k-chairs','l-coffee','l-media','l-armchair','h-coat','h-bench','y-well','y-tree','y-garden-1','y-garden-2'];

test('all external sprites are PNG+alpha, correct authoring dimensions, and match real P07 layout objects',()=>{
 for(const f of P07.furniture.filter(f=>ids.includes(f.id))){
  const name=spriteForFurniture(f);
  assert.ok(name?.startsWith('p08-'),`${f.id} missing P08 binding`);
  assert.ok(P08_SPRITES[name].ids.includes(f.id));
  const file=new URL(`./sprites/${name}.png`,import.meta.url);
  assert.ok(existsSync(file));
  const data=readFileSync(file);
  assert.equal(data.toString('ascii',1,4),'PNG');
  const w=data.readUInt32BE(16),h=data.readUInt32BE(20);
  const spec=P08_SPRITES[name];
  assert.equal(w,name==='p08-kitchen-stool'?96:spec.w*96,`bad sprite width ${name}`);
  assert.equal(h,name==='p08-kitchen-stool'?96:spec.h*96,`bad sprite height ${name}`);
  assert.equal(data.readUInt8(25),6,`sprite must be RGBA ${name}`);
 }
 assert.equal(spriteForFurniture(P06.furniture.find(f=>f.id==='k-chairs')),null,'P06 5x1 stool group must not pick P07 8x1 sprite');
 assert.equal(spriteForFurniture({id:'y-tree',kind:'tree',w:2,h:2}),null,'no silent geometry rewrite');
 assert.ok(SPRITE_FILES.every(n=>/^[a-z0-9-]+\.png$/.test(n)));
});

test('stool uses repetitions within existing 8×1 footprint rather than stretching a single image',()=>{
 resetSpriteCacheForTests();
 const images=new Map();class FakeImage{naturalWidth=96;naturalHeight=96;set src(url){images.set(url,this)}}
 preloadSpriteAssets(()=>{},FakeImage);
 images.get('/sprites/p08-kitchen-stool.png').onload();
 const calls=[];const ctx={save(){},restore(){},drawImage(...a){calls.push(a)},set imageSmoothingEnabled(v){},set imageSmoothingQuality(v){}};
 const f=P07.furniture.find(v=>v.id==='k-chairs'),copy=structuredClone(f);
 assert.equal(drawFurnitureSprite(ctx,f),true);
 assert.equal(calls.length,8);
 assert.ok(calls[0][1]>f.x*10);
 assert.ok(calls[7][1]+calls[7][3]<(f.x+f.w)*10);
 assert.ok(calls.every((call,index)=>call[3]===call[4]&&(!index||call[1]>calls[index-1][1])));
 assert.deepEqual(f,copy);
 resetSpriteCacheForTests();
});
