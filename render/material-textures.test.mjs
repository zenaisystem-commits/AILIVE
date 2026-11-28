import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOOR_TEXTURE_FILE,isFloorTextureReady,preloadFloorTexture,drawOptionalFloorTexture,resetFloorTextureForTests} from './material-textures.mjs';

test('missing external texture is a no-op and cannot affect canonical geometry',()=>{
 resetFloorTextureForTests();
 assert.equal(FLOOR_TEXTURE_FILE,'oak-floor.png');
 assert.equal(isFloorTextureReady(),false);
 assert.equal(drawOptionalFloorTexture({},'kitchen',{x:1,y:2,w:10,h:8}),false);
});

test('external texture is drawn only for existing wood floor rectangles and never changes room data',()=>{
 resetFloorTextureForTests();
 let image,changed=0;
 class FakeImage {naturalWidth=1024;naturalHeight=1024;set src(url){this.url=url;image=this;}}
 preloadFloorTexture(()=>changed++,FakeImage);
 assert.equal(image.url,'/textures/oak-floor.png');
 assert.equal(isFloorTextureReady(),false);
 image.onload();
 assert.equal(isFloorTextureReady(),true);
 assert.equal(changed,1);
 const calls=[],ctx={save(){calls.push('save')},restore(){calls.push('restore')},beginPath(){calls.push('begin')},rect(...args){calls.push(['rect',...args])},clip(){calls.push('clip')},drawImage(...args){calls.push(['image',...args])},set globalAlpha(v){calls.push(['alpha',v])}};
 const room=Object.freeze({x:3,y:5,w:11,h:9});
 assert.equal(drawOptionalFloorTexture(ctx,'bath',room),false);
 assert.equal(calls.length,0);
 assert.equal(drawOptionalFloorTexture(ctx,'private',room),true);
 assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='rect'&&c[1]===30&&c[2]===50&&c[3]===110&&c[4]===90));
 assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='image'&&c[4]===120&&c[5]===120));
 assert.deepEqual(room,{x:3,y:5,w:11,h:9});
 assert.equal(calls.at(-1),'restore');
 resetFloorTextureForTests();
});
