import test from 'node:test';
import assert from 'node:assert/strict';
import {drawingPose,figureScale,figureHitbox} from './figures.mjs';
import {profileFor} from './characters.mjs';
import {buildModel2} from './architecture.mjs';
import {HOUSE_LAYOUT} from '../simulation/sandbox-web/house-layout.mjs';
test('rendered actions never invent eating, carrying, showering or conversation',()=>{
 assert.equal(drawingPose('WORK',false),'idle');
 assert.equal(drawingPose('WAIT',false),'idle');
 assert.equal(drawingPose('REST',false),'rest');
 assert.equal(drawingPose('TRAVEL',true),'walk');
 assert.equal(profileFor('lea').hair,'bob');
});
test('architecture uses only canonical footprints and wall coordinates',()=>{
 const m=buildModel2(HOUSE_LAYOUT);
 assert.equal(m.rooms.length,HOUSE_LAYOUT.privateRooms.length+1+HOUSE_LAYOUT.sharedRooms.filter(r=>r.kind!=='yard').length);
 assert.equal(m.walls.length,HOUSE_LAYOUT.obstacles.filter(o=>o.kind==='wall').length);
 assert.equal(m.layout.furniture,HOUSE_LAYOUT.furniture);
});
test('figures and their selectable bodies scale with every map zoom level',()=>{
 for(const tileSize of [5,10,20,40,80])assert.equal(figureScale(tileSize*2),figureScale(tileSize)*2);
 const full=figureHitbox(0,0,20),close=figureHitbox(0,0,40);
 assert.ok(close.top<full.top*1.8);
 assert.equal(close.right,full.right*2);
 assert.equal(close.left,full.left*2);
});

import {resolveFigurePose,poseMotion} from './figures.mjs';
test('confirmed activity takes priority only when stationary; no invented actions',()=>{
 assert.equal(resolveFigurePose({pose:'sleep',moving:true}),'walk');
 assert.equal(resolveFigurePose({pose:'garden',localGoal:{x:1,y:2}}),'idle');
 assert.equal(resolveFigurePose({pose:'idle',meal:true}),'eat');
 assert.equal(resolveFigurePose({pose:'care',meal:true}),'care');
 assert.equal(resolveFigurePose({pose:'idle',building:true}),'build');
 assert.equal(resolveFigurePose({pose:'unknown',activity:'WAIT'}),'idle');
});
test('each active pose has distinct gestures and freezes with reduced motion',()=>{
 const kinds=['build','eat','pump','pour','garden','desk','craft','market','study','social','rest'];
 assert.equal(new Set(kinds.map(k=>JSON.stringify(poseMotion(k,130,true,'nora')))).size,kinds.length);
 for(const k of kinds)assert.deepEqual(poseMotion(k,130,false,'nora'),poseMotion(k,8123,false,'nora'));
 assert.notDeepEqual(poseMotion('build',130,true,'nora'),poseMotion('build',130,true,'lea'));
 const rest=figureHitbox(10,10,20,'sleep');assert.ok(rest.bottom>10&&rest.top<10);
});
import {constructionGesture,blendPoseMotion} from './figures.mjs';
test('construction work gesture reflects confirmed visual phase and pose blends settle',()=>{
 assert.equal(constructionGesture('foundation'),'garden');assert.equal(constructionGesture('frame'),'build');assert.equal(constructionGesture('finishing'),'craft');
 const change={from:'idle',at:100};const a=blendPoseMotion('rest',100,true,'nora',change),b=blendPoseMotion('rest',180,true,'nora',change),c=blendPoseMotion('rest',260,true,'nora',change);
 assert.equal(a.seat,0);assert.equal(b.seat,.5);assert.equal(c.seat,1);
 assert.equal(blendPoseMotion('rest',100,false,'nora',change).seat,1);
});
test('work poses use distinct full-body silhouettes and articulated hand paths',()=>{
 const idle=poseMotion('idle',0,false,'nora'),garden=poseMotion('garden',0,false,'nora'),rest=poseMotion('rest',0,false,'nora'),desk=poseMotion('desk',0,false,'nora');
 assert.ok(garden.squash<.75&&garden.seat===1&&garden.lean>.3);
 assert.ok(rest.bob>4&&rest.seat===1&&rest.squash>.9);
 assert.ok(desk.seat===1&&desk.arms[0][3]>rest.arms[0][3]);
 assert.equal(idle.arms,null);
 const sample=kind=>Array.from({length:24},(_,i)=>poseMotion(kind,i*100,true,'nora'));
 const span=(frames,f)=>Math.max(...frames.map(f))-Math.min(...frames.map(f));
 assert.ok(span(sample('build'),p=>p.arms[1][3])>7);
 assert.ok(span(sample('eat'),p=>p.arms[1][3])>6);
 assert.ok(span(sample('pump'),p=>p.bob)>1);
 assert.ok(span(sample('craft'),p=>p.arms[1][2])>3.5);
 assert.ok(span(sample('social'),p=>p.arms[0][3])>3);
 assert.equal(blendPoseMotion('garden',100,false,'nora',{from:'idle',at:100}).squash,garden.squash);
});
test('new activity designs are distinct and freeze; movement remains authoritative',()=>{
 const kinds=['plant','harvest','unpack','garden'];
 const seq=k=>Array.from({length:12},(_,i)=>poseMotion(k,i*100,true,'nora'));
 assert.equal(new Set(kinds.map(k=>JSON.stringify(seq(k)))).size,4);
 for(const k of kinds){assert.equal(resolveFigurePose({pose:k}),k);assert.equal(resolveFigurePose({pose:k,moving:true}),'walk');assert.deepEqual(poseMotion(k,0,false),poseMotion(k,1000,false));}
});
