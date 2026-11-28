import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DECOR} from './decor-catalog.mjs';
import {SPRITE_FILES} from './sprite-assets.mjs';
import {buildModel2} from './architecture.mjs';
import {daylight,shadowGrade} from './lighting.mjs';
import {lampPolygon,setLampDoors,figureRim} from './lighting-fx.mjs';
import {overviewDensity,rasterDensity,visibleTiles,createSceneRaster} from './scene-raster.mjs';
import {doorFraction,ambientTime,lampIntensity,steamSource} from './scene-motion.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/settlement-layout.mjs';
import {HOUSE_LAYOUT as previousLayout} from '../simulation/sandbox-web/house-layout.mjs';

test('all decoration sprites match the offline catalogue, registered files and their RGBA hashes',()=>{
 const manifest=JSON.parse(readFileSync(new URL('./sprites/decor-manifest.json',import.meta.url)));
 assert.deepEqual(manifest.assets.map(a=>a.id),Object.keys(DECOR));
 const catalog=readFileSync(new URL('./sprites/Katalog.html',import.meta.url),'utf8');
 const linked=[...catalog.matchAll(/<img loading="lazy" src="([^"]+)"/g)].map(match=>match[1]);
 assert.deepEqual(linked.sort(),[...SPRITE_FILES].sort());
 for(const item of manifest.assets){
  const raw=readFileSync(new URL('./sprites/'+item.file,import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'),item.sha256);
  assert.deepEqual([raw.readUInt32BE(16),raw.readUInt32BE(20),raw[25]],[item.width,item.height,6]);
  assert.equal(item.collision,false);
 }
});
test('both layouts place fixtures and outdoor details against their own recorded landmarks',()=>{
 for(const layout of [HOUSE_LAYOUT,previousLayout]){
  const original=JSON.stringify(layout),m=buildModel2(layout);
  assert.deepEqual(new Set(m.decor.objects.map(d=>d.sprite)),new Set(['lamp-linen','lantern-copper','planter-fern','raised-bed-rim','fence-oak','maple-crown']));
  assert.equal(m.decor.floor.filter(d=>d.sprite==='rug-kilim').length,1);
  const door=layout.doors.find(d=>d.id==='front-door'),lanterns=m.lamps.filter(l=>l.outdoor);
  assert.equal(lanterns.length,2);assert.ok(lanterns[0].x<door.x&&lanterns[1].x>door.x);
  for(const lamp of m.lamps){
   const x=Math.floor(lamp.x),y=Math.floor(lamp.y);
   assert.ok(!m.wallSet.has(x+','+y)&&!m.doorSet.has(x+','+y));
   assert.ok(!layout.furniture.some(f=>x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h));
  }
  assert.equal(JSON.stringify(layout),original);
 }
});
test('lamps in the same room use their own cone and respond to a door closing',()=>{
 const m={wallSet:new Set(),lamps:[],layout:{furniture:[],doors:[{id:'test',x:4,y:3}]}};
 const a={room:'one',x:2.5,y:3.5,radius:5},b={...a,x:7};
 const p=lampPolygon(m,a),q=lampPolygon(m,b);
 assert.notDeepEqual(p,q);assert.strictEqual(p,lampPolygon(m,a));
 assert.equal(lampPolygon(m,a,64).length,64);assert.equal(p[0][0],7.5);
 m.lamps=[a];const time=daylight(1320),lit=new Set(['one']);
 assert.ok(figureRim(m,time,lit,5.5,3.5));
 setLampDoors(m,{test:false});assert.ok(lampPolygon(m,a)[0][0]<4.02);
 assert.equal(figureRim(m,time,lit,5.5,3.5),null);
 setLampDoors(m,{});assert.equal(lampPolygon(m,a)[0][0],7.5);
 assert.equal(figureRim(m,time,new Set(),3.5,3.5),null);
 assert.ok(shadowGrade(time)[2]>shadowGrade(time)[0]);
});
test('raster levels bound oversized maps and only select visible source tiles',()=>{
 assert.deepEqual([1,1.6,2.5,6].map(z=>rasterDensity(z,16)),[30,50,80,80]);
 assert.equal(rasterDensity(1,56),80);assert.equal(overviewDensity(HOUSE_LAYOUT),30);
 const big={width:1000,height:100},d=overviewDensity(big);
 assert.ok(big.width*d<=4096&&big.width*big.height*d*d<=3_300_001);
 const one=visibleTiles(HOUSE_LAYOUT,{x:13,y:14,w:1,h:1},80);assert.equal(one.length,1);
 assert.deepEqual([one[0].x,one[0].y],[1024,1024]);
 assert.equal(visibleTiles(HOUSE_LAYOUT,{x:-3,y:0,w:1,h:1},80).length,0);
 assert.equal(visibleTiles(HOUSE_LAYOUT,{x:0,y:0,w:80,h:45},80).length,12);
});
test('panning retires off-screen detail tiles and invalidation discards queued work',()=>{
 const jobs=new Map(),released=[],views=[],draws=[];let seq=0;
 const ctx={setTransform(){},save(){},restore(){},beginPath(){},rect(){},clip(){},drawImage(c){draws.push(c);}};
 const raster=createSceneRaster({makeCanvas:()=>{const c={getContext:()=>ctx};released.push(c);return c;},
  schedule:fn=>{jobs.set(++seq,fn);return seq;},cancel:id=>jobs.delete(id),paint:(_,v)=>views.push(v),onReady(){}});
 const layout={width:300,height:140},draw=(x,y)=>raster.draw(ctx,{base:80,tx:-x*80,ty:-y*80,w:800,h:650,zoom:4,dpr:1});
 const finish=()=>{while(jobs.size){const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();}};
 raster.reset(layout);draw(0,0);draw(100,12);finish();assert.ok(views.every(v=>v.x>80));
 draw(100,12);assert.ok(draws.length>0);
 for(let x=0;x<230;x+=13){draw(x,42);finish();assert.ok(raster.size<=12);}
 assert.ok(released.some(c=>c.width===1));assert.ok(released.every(c=>c.width<=1028&&c.height<=1028));
 draw(250,80);assert.ok(jobs.size);raster.reset(layout);assert.equal(jobs.size,0);assert.equal(raster.size,0);
});
test('short door changes reverse continuously, freeze on pause and lamp fluctuations stay bounded',()=>{
 const m=new Map();assert.equal(doorFraction(m,'d',false,0,true),0);
 assert.equal(doorFraction(m,'d',true,100,true),0);
 assert.equal(doorFraction(m,'d',true,190,true),.5);
 assert.equal(doorFraction(m,'d',false,190,true),.5);
 assert.equal(doorFraction(m,'d',false,370,true),0);
 assert.equal(doorFraction(m,'d',true,372,false),1);
 assert.equal(ambientTime(6),ambientTime(28));assert.notEqual(ambientTime(6),ambientTime(39));
 assert.equal(lampIntensity(125,true),1.03);assert.equal(lampIntensity(375,true),.97);assert.equal(lampIntensity(880,false),1);
});
test('steam requires actual cooking or shower use and respects the fixture of the active room',()=>{
 const m={simMinute:512,localLayout:HOUSE_LAYOUT,animation:{mia:{pose:'care'}},house:{careOccupants:{mia:{kind:'SHOWER',phase:'RESERVED',roomId:'shared-bath'}}}};
 const actor={id:'mia',localTile:{x:35,y:29}};assert.equal(steamSource(m,actor),null);
 m.house.careOccupants.mia.phase='IN_USE';assert.ok(steamSource(m,actor));
 m.house.careOccupants.mia.kind='TOILET';assert.equal(steamSource(m,actor),null);
 actor.localTile={x:46,y:6};m.animation.mia.pose='cook';assert.equal(steamSource(m,actor),null);
 m.cookingProgress={actorId:'mia',lastAt:512,workedMinutes:1,tile:actor.localTile,phase:'PREPARE'};assert.equal(steamSource(m,actor),null);
 m.cookingProgress.phase='COOK';assert.ok(steamSource(m,actor));
 actor.localGoal={x:2,y:2};assert.equal(steamSource(m,actor),null);
});
