import test from 'node:test';
import assert from 'node:assert/strict';
import {DECOR} from '../../render/decor-catalog.mjs';
import {createSandboxServer} from './server.mjs';

test('bundled textures and renderer modules are explicitly allowlisted',async()=>{
 const app=createSandboxServer({port:0,token:'texture-test-token-123456',databaseFile:':memory:',autoTickMs:0});
 const port=await app.start();
 try{
  const root=`http://127.0.0.1:${port}`;
  const module=await fetch(root+'/render/material-textures.mjs');
  assert.equal(module.status,200);
  assert.match(module.headers.get('content-type'),/javascript/);
  assert.match(await module.text(),/preloadFloorTexture/);
  const p08Module=await fetch(root+'/render/sprite-external-p08.mjs');
  assert.equal(p08Module.status,200);
  assert.match(await p08Module.text(),/P08_SPRITES/);
  for(const path of ['/sprites/p08-vacant-bed.png','/sprites/p08-living-media.png','/sprites/p08-yard-tree.png',
   '/textures/oak-floor.png','/textures/walnut-floor.png','/textures/bathroom-floor.png','/textures/kitchen-limestone.png']){
    const asset=await fetch(root+path);
    assert.equal(asset.status,200,`P08 asset unavailable: ${path}`);
    assert.match(asset.headers.get('content-type'),/image\/png/);
    const body=new Uint8Array(await asset.arrayBuffer());
    assert.equal(Buffer.from(body.subarray(1,4)).toString('ascii'),'PNG');
  }
  const catalog=await fetch(root+'/sprites/Katalog.html');
  assert.equal(catalog.status,200);
  const html=await catalog.text();
  for(const name of Object.keys(DECOR)){
    assert.ok(html.includes('src="'+name+'.png"'),name);
    const image=await fetch(root+'/sprites/'+name+'.png');assert.equal(image.status,200,name);
    assert.match(image.headers.get('content-type'),/image\/png/);
  }
  for(const name of ['world-decor','decor-catalog','scene-motion','scene-raster']){
    const module=await fetch(root+'/render/'+name+'.mjs');assert.equal(module.status,200,name);
  }
  for(const path of ['/textures/private.png','/render/private.mjs','/sprites/unlisted.png']){
    const response=await fetch(root+path);assert.equal(response.status,404,path);
    assert.equal((await response.json()).error,'UNKNOWN_ENDPOINT');
  }
 }finally{await app.stop();}
});
