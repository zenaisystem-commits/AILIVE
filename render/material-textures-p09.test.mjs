import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preloadAdditionalFloorTextures, readyExternalFloorTextures, drawOptionalFloorTexture, resetFloorTextureForTests } from './material-textures.mjs';
import { HOUSE_LAYOUT } from '../simulation/sandbox-web/settlement-layout.mjs';

test('P09 kitchen surface is limited to canonical kitchen rectangles and leaves geometry unchanged',()=>{
  const kitchen=HOUSE_LAYOUT.sharedRooms.find(r=>r.kind==='kitchen');
  assert.ok(kitchen);
  const before=JSON.stringify(kitchen),images=new Map();
  class FakeImage { naturalWidth=768;naturalHeight=768;set src(v){images.set(v,this);} }
  resetFloorTextureForTests();preloadAdditionalFloorTextures(()=>{},FakeImage);
  assert.ok(images.has('/textures/kitchen-limestone.png'));
  assert.equal(drawOptionalFloorTexture({},'kitchen',kitchen),false,'fallback while loading');
  images.get('/textures/kitchen-limestone.png').onload();
  assert.ok(readyExternalFloorTextures().includes('kitchen-limestone.png'));
  const calls=[];const ctx={save(){calls.push('save')},restore(){calls.push('restore')},beginPath(){},rect(...v){calls.push(['clip-rect',...v])},clip(){},drawImage(...v){calls.push(['image',...v])},set globalAlpha(v){calls.push(['alpha',v])}};
  assert.equal(drawOptionalFloorTexture(ctx,'kitchen',kitchen),true);
  assert.ok(calls.some(a=>Array.isArray(a)&&a[0]==='clip-rect'&&a[1]===kitchen.x*10&&a[2]===kitchen.y*10&&a[3]===kitchen.w*10&&a[4]===kitchen.h*10));
  assert.ok(calls.some(a=>Array.isArray(a)&&a[0]==='alpha'&&a[1]>.95));
  assert.equal(JSON.stringify(kitchen),before);
  assert.equal(calls.at(-1),'restore');
  resetFloorTextureForTests();
});

test('P09 derived material images have correct 768px square PNG encoding',()=>{
  for(const n of ['oak-floor.png','kitchen-limestone.png']){
    const b=readFileSync(new URL('./textures/'+n,import.meta.url));
    assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(b.readUInt32BE(16),768);assert.equal(b.readUInt32BE(20),768);
  }
});
