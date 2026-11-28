import test from 'node:test';
import assert from 'node:assert/strict';
import {ARCHITECTURE_FILES,preloadArchitectureSkins,skinWindow,skinDoor,skinWallCaps,readyArchitectureSkins,resetArchitectureSkinsForTests} from './architecture-skin.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/settlement-layout.mjs';
import {buildModel2} from './architecture.mjs';

const canvasCtx=()=>{const draw=[];return {draw,ctx:{save(){},restore(){},drawImage(...args){draw.push(args)},set globalAlpha(x){},get globalAlpha(){return 1;}}};};

test('architecture image loading is optional, finite, and never changes canonical coordinates',()=>{
 resetArchitectureSkinsForTests();
 const w=HOUSE_LAYOUT.windows[0],d=HOUSE_LAYOUT.doors[0];
 const before=JSON.stringify({w,d});
 const {ctx,draw}=canvasCtx();
 assert.equal(skinWindow(ctx,w),false);
 assert.equal(skinDoor(ctx,d,{horizontal:true,open:true}),false);
 assert.deepEqual(draw,[]);
 const sources=new Map();class FakeImage {naturalWidth=192;naturalHeight=192;set src(v){sources.set(v,this);}}
 let count=0;preloadArchitectureSkins(()=>count++,FakeImage);
 assert.equal(sources.size,ARCHITECTURE_FILES.length);
 sources.get('/architecture/window-framed-h.png').onload();
 sources.get('/architecture/door-oak-h-open.png').onload();
 sources.get('/architecture/door-threshold-oak.png').onload();
 assert.ok(skinWindow(ctx,w));assert.ok(skinDoor(ctx,d,{horizontal:true,open:true}));
 assert.equal(draw.length,3);
 assert.equal(draw[0][1],w.x*10);assert.equal(draw[0][2],w.y*10);
 assert.equal(draw[0][3],w.w*10);assert.equal(draw[0][4],10);
 assert.deepEqual(JSON.stringify({w,d}),before);
 assert.equal(count,3);assert.equal(readyArchitectureSkins().length,3);
 resetArchitectureSkinsForTests();
});

test('closed door skin is not confused with open door; fallback remains available',()=>{
 resetArchitectureSkinsForTests(); const sources=new Map();class FakeImage{naturalWidth=192;naturalHeight=192;set src(v){sources.set(v,this);}}
 preloadArchitectureSkins(()=>{},FakeImage);
 sources.get('/architecture/door-oak-h-closed.png').onload();
 const {ctx,draw}=canvasCtx();const d=HOUSE_LAYOUT.doors[0];
 assert.equal(skinDoor(ctx,d,{horizontal:true,open:true}),false);
 assert.equal(skinDoor(ctx,d,{horizontal:true,open:false}),true);
 assert.equal(draw.length,1);
 resetArchitectureSkinsForTests();
});

test('wall overlay follows only layout wall cells; fallback when no skins loaded',()=>{
 resetArchitectureSkinsForTests();const m=buildModel2(HOUSE_LAYOUT); const before=JSON.stringify(HOUSE_LAYOUT.obstacles);
 const {ctx,draw}=canvasCtx();assert.equal(skinWallCaps(ctx,m),0);
 const sources=new Map();class FakeImage{naturalWidth=192;naturalHeight=192;set src(v){sources.set(v,this);}}
 preloadArchitectureSkins(()=>{},FakeImage);sources.get('/architecture/wall-cap-horizontal.png').onload();sources.get('/architecture/wall-cap-vertical.png').onload();
 const used=skinWallCaps(ctx,m);assert.ok(used>0);assert.ok(used<=m.walls.length);
 assert.equal(draw.length,used);assert.equal(JSON.stringify(HOUSE_LAYOUT.obstacles),before);
 resetArchitectureSkinsForTests();
});
