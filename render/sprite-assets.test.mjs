import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteForFurniture,SPRITE_FILES,drawFurnitureSprite,readySpriteNames,preloadSpriteAssets,resetSpriteCacheForTests} from './sprite-assets.mjs';
import {furnitureArtBox} from './furniture-art.mjs';

test('sprites require exact canonical kind and footprint; vacant beds stay neutral',()=>{
 assert.equal(spriteForFurniture({kind:'bed',w:2,h:3,owner:'lea'}),'bed-lea');
 assert.equal(spriteForFurniture({kind:'bed',w:2,h:3,owner:'lea',plain:true}),null);
 assert.equal(spriteForFurniture({kind:'bed',w:3,h:3,owner:'lea'}),null);
 assert.equal(spriteForFurniture({kind:'counter',w:5,h:1}),'counter-walnut');
 assert.equal(spriteForFurniture({kind:'sofa',w:6,h:1}),'sofa-leather');
 assert.equal(spriteForFurniture({kind:'sofa',w:4,h:2}),null);
 assert.equal(spriteForFurniture({kind:'gardenbed',w:6,h:2}),null);
 assert.equal(spriteForFurniture({kind:'bathtub',w:2,h:3}),null,'no unverified water rendering');
 assert.ok(SPRITE_FILES.every(name=>/^[a-z0-9-]+\.png$/.test(name)));
});

test('failed or delayed images fall back; loaded sprite paints only existing rectangle',()=>{
 resetSpriteCacheForTests();
 const images=new Map();
 class FakeImage{naturalWidth=192;naturalHeight=288;set src(url){this.url=url;images.set(url,this);}}
 let changes=0;
 preloadSpriteAssets(()=>changes++,FakeImage);
 assert.equal(readySpriteNames().length,0);
 assert.equal(drawFurnitureSprite({}, {kind:'bed',w:2,h:3,owner:'lea',x:12,y:9}),false);
 images.get('/sprites/bed-lea.png').onload();
 assert.deepEqual(readySpriteNames(),['bed-lea']);
 assert.equal(changes,1);
 const rect=[];
 const ctx={save(){},restore(){},drawImage(...args){rect.push(args)},set imageSmoothingEnabled(v){},set imageSmoothingQuality(v){}};
 const f={kind:'bed',w:2,h:3,owner:'lea',x:12,y:9,id:'bed-id'};
 const untouched=structuredClone(f);
 assert.equal(drawFurnitureSprite(ctx,f),true);
 assert.ok(rect[0][1]>120);
 assert.ok(rect[0][2]>90&&rect[0][2]+rect[0][4]<120);
 assert.ok(Math.abs(rect[0][3]/rect[0][4]-2/3)<1e-9);
 assert.deepEqual(f,untouched);
 images.get('/sprites/sofa-leather.png').onerror();
 assert.equal(drawFurnitureSprite(ctx,{kind:'sofa',w:6,h:1,x:0,y:0}),false);
 resetSpriteCacheForTests();
});

test('furniture appearance fits its floor plan and rotates with the long axis',()=>{
 const horizontal=furnitureArtBox({x:10,y:20,kind:'sofa',w:6,h:2});
 const vertical=furnitureArtBox({x:20,y:10,kind:'sofa',w:2,h:6});
 assert.equal(horizontal.w,vertical.h);
 assert.equal(horizontal.h,vertical.w);
 assert.ok(horizontal.w<60&&horizontal.h<20);
 assert.ok(Math.abs(horizontal.x+horizontal.w/2-130)<1e-9);
 assert.ok(Math.abs(horizontal.y+horizontal.h/2-210)<1e-9);
});
