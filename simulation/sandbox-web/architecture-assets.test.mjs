import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
import {ARCHITECTURE_FILES} from '../../render/architecture-skin.mjs';

test('P10 architecture assets served from strict allowlist; non-listed paths denied',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,token:'p10-arch-assets-test-secret'});
 let port;
 try{
  port=await app.start();
  const base=`http://127.0.0.1:${port}`;
  for(const n of ARCHITECTURE_FILES){
   const r=await fetch(`${base}/architecture/${n}`);
   assert.equal(r.status,200,n);
   assert.equal(r.headers.get('content-type'),'image/png');
   const b=new Uint8Array(await r.arrayBuffer());
   assert.deepEqual([...b.slice(0,8)],[137,80,78,71,13,10,26,10],n);
  }
  const module=await fetch(`${base}/render/architecture-skin.mjs`);
  assert.equal(module.status,200);assert.match(await module.text(),/skinDoor/);
  for(const url of ['/architecture/not-in-manifest.png','/architecture/../world.sqlite','/render/../../simulation/.env']){
   const r=await fetch(`${base}${url}`);assert.notEqual(r.status,200,url);
  }
  const state=await (await fetch(`${base}/api/state`)).json();
  assert.equal(state.ok,true);assert.equal(state.world.residents.length,6);
 }finally{if(port!==undefined)await app.stop()}
});
