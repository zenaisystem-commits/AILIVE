import test from 'node:test';
import assert from 'node:assert/strict';
import {observeMotion,sampleMotion,motionBlocker} from './motion.mjs';
import {constructionVisual,buildingWorker} from './world-fx.mjs';
const t=(x,y)=>({x,y});
const start=()=>observeMotion(null,t(1,1),0);
test('adjacent confirmed step glides and arrives without overshoot',()=>{
 const track=observeMotion(start(),t(2,1),1000);
 assert.deepEqual(sampleMotion(track,1325),{x:1.5,y:1,moving:true,facing:'e',phase:Math.PI*2});
 assert.deepEqual(sampleMotion(track,2000),{x:2,y:1,moving:false,facing:'e',phase:0});
});
test('confirmed corner follows both orthogonal legs, never cuts diagonally',()=>{
 const track=observeMotion(start(),t(2,2),1000,{confirmed:[t(2,1),t(2,2)]});
 assert.equal(sampleMotion(track,1250).y,1);
 assert.equal(sampleMotion(track,1750).x,2);
 assert.equal(sampleMotion(track,1750).facing,'s');
});
test('unknown jumps and diagonals snap without invented walking',()=>{
 for(const to of [t(2,2),t(4,1)])assert.deepEqual(sampleMotion(observeMotion(start(),to,1000),1001),{...to,moving:false,facing:'s',phase:0});
});
test('updates queue adjacent steps without resetting in-flight motion',()=>{
 const a=observeMotion(start(),t(2,1),1000),b=observeMotion(a,t(2,2),1100);
 assert.deepEqual(sampleMotion(b,1100),sampleMotion(a,1100));
 assert.equal(sampleMotion(b,1700).x,2);
 assert.equal(sampleMotion(b,1700).facing,'s');
});
test('closed doors and solid furniture block interpolation; changed geometry cancels queued step',()=>{
 const layout={doors:[{id:'d',x:2,y:1}],obstacles:[{x:3,y:1,kind:'furniture'}]};
 const open=motionBlocker(layout,{d:true}),closed=motionBlocker(layout,{d:false});
 assert.equal(open(t(1,1),t(2,1)),false);assert.equal(closed(t(1,1),t(2,1)),true);
 assert.equal(open(t(2,1),t(3,1)),true);
 const a=observeMotion(start(),t(2,1),1000,{blocked:open});
 assert.equal(sampleMotion(observeMotion(a,t(2,1),1100,{blocked:closed}),1100).moving,false);
});
test('queues bounded, invalid and accessibility states safely snap',()=>{
 const a=observeMotion(start(),t(6,1),1000,{confirmed:[t(2,1),t(3,1),t(4,1),t(5,1)]});
 assert.equal(a.segments.length,0);assert.equal(observeMotion(a,null,1000),null);
 const b=observeMotion(start(),t(2,1),1000);assert.equal(sampleMotion(b,1050,{snap:true}).x,2);
 assert.equal(observeMotion(b,t(2,1),1050,{snap:true}).segments.length,0);
});
const project={id:'build',status:'WORKING',workerId:'nora',requiredWorkMinutes:100,workMinutes:40,deliveredAt:1,site:{x:1,y:1,w:4,h:3,workTile:t(2,4)}};
test('construction stages use confirmed labour, never elapsed time',()=>{
 for(const [workMinutes,stage] of [[0,'materials'],[10,'foundation'],[40,'frame'],[80,'finishing']])assert.equal(constructionVisual({...project,workMinutes}).stage,stage);
 assert.equal(constructionVisual({...project,status:'PAUSED'}).progress,.4);
 assert.equal(constructionVisual({...project,status:'ORDERED',deliveredAt:null,workMinutes:0}).stage,'waiting');
 for(const status of ['COMPLETED','CANCELLED','APPROVED'])assert.equal(constructionVisual({...project,status}),null);
});
test('only assigned worker on actual work tile has construction pose',()=>{
 const r={id:'nora',localTile:t(2,4)};assert.equal(buildingWorker(project,r,false),true);
 for(const a of [{...r,id:'tim'},{...r,localTile:t(2,3)},{...r,localGoal:t(3,4)}])assert.equal(buildingWorker(project,a,false),false);
 assert.equal(buildingWorker(project,r,true),false);assert.equal(buildingWorker({...project,status:'PAUSED'},r,false),false);
});
test('all construction stages accumulate monotonically and distinguish public spaces',()=>{
 let last=constructionVisual({...project,workMinutes:0});
 for(let workMinutes=1;workMinutes<=100;workMinutes++){
  const v=constructionVisual({...project,workMinutes});
  for(const k of Object.keys(v.parts))assert.ok(v.parts[k]>=last.parts[k]&&v.parts[k]<=1);
  last=v;
 }
 assert.equal(last.stage,'handover');assert.ok(Object.values(last.parts).every(x=>x===1));
 assert.equal(constructionVisual({...project,blueprintId:'neighborhood-pergola-v1'}).kind,'pergola');
 assert.equal(constructionVisual({...project,blueprintId:'neighborhood-seating-v1'}).kind,'seating');
 assert.equal(constructionVisual({...project,deliveredAt:null}).progress,0);
 assert.equal(buildingWorker(project,{id:'nora',localTile:t(2,4),transit:{}},false),false);
});
