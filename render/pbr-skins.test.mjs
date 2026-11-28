import test from 'node:test';
import assert from 'node:assert/strict';
import {PBR_ACTIVE_FILES,preloadPbrSkins,pbrImage,pbrFurnitureName,drawPbrFurniture,readyPbrAssetNames,resetPbrSkinsForTests,pbrWallName} from './pbr-skins.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/settlement-layout.mjs';
test('PBR binds only to canonical furniture identity and footprint',()=>{
 const real=HOUSE_LAYOUT.furniture.find(f=>f.id==='k-counter');assert.ok(real);
 assert.equal(pbrFurnitureName(real),'p-seven-counter-wide.png');
 assert.equal(pbrFurnitureName({...real,w:real.w+1}),null);
 assert.equal(pbrFurnitureName({...real,id:'fake-counter'}),null);
});
test('missing PBR images retain existing rendering without geometry mutation',()=>{
 resetPbrSkinsForTests();const f=HOUSE_LAYOUT.furniture.find(x=>x.id==='k-counter'),before=JSON.stringify(f);
 const draws=[];const ctx={save(){},restore(){},drawImage(...x){draws.push(x)}};
 assert.equal(drawPbrFurniture(ctx,f),false);assert.deepEqual(draws,[]);
 const imgs=new Map();class Img{naturalWidth=960;naturalHeight=192;set src(u){imgs.set(u,this);}}
 preloadPbrSkins(()=>{},Img);assert.equal(imgs.size,PBR_ACTIVE_FILES.length);
 imgs.get('/pbr/p-seven-counter-wide.png').onload();
 assert.equal(pbrImage('p-seven-counter-wide.png').naturalWidth,960);
 assert.equal(readyPbrAssetNames().length,1);
 assert.equal(drawPbrFurniture(ctx,f),true);
 assert.ok(draws[0][1]>f.x*10&&draws[0][1]+draws[0][3]<(f.x+f.w)*10);
 assert.ok(Math.abs(draws[0][3]/draws[0][4]-5)<1e-9);
 assert.equal(JSON.stringify(f),before);resetPbrSkinsForTests();
});
test('wall adjacency is a finite visual key, not new world geometry',()=>{
 assert.equal(pbrWallName(true,true,true,true),'wall-cross.png');
 assert.equal(pbrWallName(true,false,true,false),'wall-cap-v.png');
 assert.equal(pbrWallName(false,true,false,true),'wall-cap-h.png');
 assert.equal(pbrWallName(true,true,false,false),'wall-corner-ne.png');
});
