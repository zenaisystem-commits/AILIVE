import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';

test('trusted live frame matches the canonical state without claiming a historic event feed',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-frame-'));
 const databaseFile=join(dir,'world.sqlite');
 let app=null;
 try{
  app=createSandboxServer({port:0,databaseFile,seed:17,token:'frame-test-token-123456789'});
  let port=await app.start();
  for(const minutes of [0,2,5]){
   if(minutes){
    const res=await fetch(`http://127.0.0.1:${port}/api/advance`,{
      method:'POST',headers:{Authorization:`Bearer ${app.token}`,'Content-Type':'application/json'},
      body:JSON.stringify({minutes,expectedVersion:app.world.frame().worldVersion})});
    assert.equal(res.status,200,await res.text());
   }
   const original=app.world.snapshot({after:0,limit:1});
   const frame=app.world.frame();
   assert.equal(frame.worldId,original.worldId);
   assert.equal(frame.worldVersion,original.worldVersion);
   assert.equal(frame.simMinute,original.simMinute);
   assert.equal(frame.initialMinute,original.initialMinute);
   assert.deepEqual(frame.residents,original.residents);
   assert.deepEqual(frame.contexts,original.contexts);
   assert.deepEqual(frame.localDoors,original.localDoors);
   assert.deepEqual(frame.worldGeometry,original.worldGeometry);
   assert.equal(frame.stats.processedTasks,original.stats.processedTasks);
   assert.equal(Object.hasOwn(frame,'feed'),false);
   assert.equal(Object.hasOwn(frame.stats,'publicEvents'),false);
   assert.equal(app.world.verify().version,frame.worldVersion);
  }
  const before=app.world.verify();
  await app.stop();app=null;
  app=createSandboxServer({port:0,databaseFile,seed:17,token:'frame-test-token-123456789'});
  port=await app.start();
  assert.deepEqual(app.world.verify(),before,'Cold reopen must retain journal unchanged');
  assert.equal(app.world.frame().worldVersion,before.version);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
