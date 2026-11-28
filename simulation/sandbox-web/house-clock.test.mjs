import assert from 'node:assert/strict';
import test from 'node:test';
import {createSandboxServer} from './server.mjs';

async function advance(app,port,minutes){
 const res=await fetch(`http://127.0.0.1:${port}/api/advance`,{method:'POST',
  headers:{Authorization:`Bearer ${app.token}`,'Content-Type':'application/json'},
  body:JSON.stringify({minutes,expectedVersion:app.world.frame().worldVersion})});
 return {status:res.status,body:await res.json()};
}

test('failed minute rolls back and can be replayed without changing the outcome',{timeout:30000},async()=>{
 const interrupted=createSandboxServer({port:0,layoutRevision:'P07'});
 const reference=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const port=await interrupted.start(),referencePort=await reference.start();
  const initialMinute=interrupted.world.frame().simMinute;
  const consume=interrupted.intents.consume;
  interrupted.intents.consume=function(...args){
   if(interrupted.world.frame().simMinute===initialMinute+2)throw new Error('Injected host policy error');
   return consume.apply(this,args);
  };
  const failed=await advance(interrupted,port,2);
  assert.equal(failed.status,500);
  assert.equal(failed.body.advancedMinutes,1);
  assert.equal(failed.body.simMinute,initialMinute+1);
  assert.equal((await advance(reference,referencePort,1)).status,200);
  assert.deepEqual(interrupted.world.verify(),reference.world.verify());
  interrupted.intents.consume=consume;
  assert.equal((await advance(interrupted,port,1)).status,200);
  assert.equal((await advance(reference,referencePort,1)).status,200);
  assert.deepEqual(interrupted.world.verify(),reference.world.verify());
 }finally{await interrupted.stop();await reference.stop();}
});
