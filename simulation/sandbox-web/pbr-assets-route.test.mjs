import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxServer} from './server.mjs';
test('PBR assets are served by an exact allowlist, with no directory traversal',async()=>{
 const app=createSandboxServer({databaseFile:':memory:',port:0,token:'pbr-test-token-123456789',autoTickMs:0,layoutRevision:'P07'});
 try{
  const port=await app.start(),base=`http://127.0.0.1:${port}`;
  for(const f of ['oak-floor.png','kitchen-limestone.png','p-seven-counter-wide.png','wall-corner-nw.png']){
   const r=await fetch(`${base}/pbr/${f}`);
   assert.equal(r.status,200,f);assert.match(r.headers.get('content-type')??'',/image\/png/);
   const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  }
  const bad=await fetch(`${base}/pbr/unknown.png`);assert.notEqual(bad.status,200);
  const forbidden=await fetch(`${base}/pbr/../server.mjs`);assert.notEqual(forbidden.status,200);
  const src=await fetch(`${base}/render/pbr-skins.mjs`);assert.equal(src.status,200);
  const state=await (await fetch(`${base}/api/state`)).json();assert.equal(state.world.localLayout.revision,'ALW_OPEN_COMMONSPACE_PROPOSAL_P07');
 }finally{await app.stop();}
});
