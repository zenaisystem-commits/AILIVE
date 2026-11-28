import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {preloadAdditionalFloorTextures,readyExternalFloorTextures,drawOptionalFloorTexture,resetFloorTextureForTests} from './material-textures.mjs';
test('P08 materials and P09 derived limestone can load; no corrupted source is shipped',()=>{
 resetFloorTextureForTests();
 const images=new Map();class FakeImage{naturalWidth=768;naturalHeight=768;set src(path){images.set(path,this)}}
 let changed=0;preloadAdditionalFloorTextures(()=>changed++,FakeImage);
 assert.deepEqual([...images.keys()].sort(),['/textures/bathroom-floor.png','/textures/kitchen-limestone.png','/textures/walnut-floor.png']);
 for(const name of ['walnut-floor','bathroom-floor','kitchen-limestone']){
  const path=new URL(`./textures/${name}.png`,import.meta.url);
  assert.ok(existsSync(path));const b=readFileSync(path);assert.equal(b.readUInt32BE(16),768);assert.equal(b.readUInt32BE(20),768);
  images.get(`/textures/${name}.png`).onload();
 }
 assert.equal(changed,3);
 assert.deepEqual(readyExternalFloorTextures().sort(),['bathroom-floor.png','kitchen-limestone.png','walnut-floor.png']);
 const calls=[];const c={save(){},restore(){},beginPath(){},rect(...a){calls.push(['rect',...a])},clip(){},drawImage(...a){calls.push(['draw',...a])},set globalAlpha(v){}};
 assert.equal(drawOptionalFloorTexture(c,'bath',{x:5,y:4,w:10,h:10}),true);
 assert.ok(calls.some(x=>x[0]==='draw'));
 assert.equal(drawOptionalFloorTexture(c,'living',{x:5,y:4,w:10,h:10}),true);
 assert.equal(drawOptionalFloorTexture(c,'kitchen',{x:5,y:4,w:10,h:10}),true);
 assert.equal(drawOptionalFloorTexture(c,'entrance',{x:5,y:4,w:10,h:10}),false);
 resetFloorTextureForTests();
});
