import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from './server.mjs';

const TOKEN='determinism-restart-test-token';

async function advance(port,world,minutes){
  const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
    method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
    body:JSON.stringify({minutes,expectedVersion:world.frame().worldVersion})
  });
  assert.equal(response.status,200,await response.text());
}

async function run(db,blocks){
  let app;
  try{
    for(const minutes of blocks){
      app=createSandboxServer({databaseFile:db,seed:17,port:0,token:TOKEN});
      const port=await app.start();
      await advance(port,app.world,minutes);
      await app.stop();app=null;
    }
    app=createSandboxServer({databaseFile:db,seed:17,port:0,token:TOKEN});
    const proof=app.world.verify();
    await app.stop();app=null;
    const sql=new DatabaseSync(db,{readOnly:true});
    try{
      const events=sql.prepare('SELECT event_json FROM events ORDER BY seq').all().map(row=>{
        const event=JSON.parse(row.event_json);
        // Timestamps are observational, not simulated time or causal identity.
        delete event.recordedAt;
        return event;
      });
      const commandKeys=sql.prepare('SELECT command_key FROM commands ORDER BY command_key').all().map(row=>row.command_key);
      return {proof,events,commandKeys};
    }finally{sql.close();}
  }finally{if(app)await app.stop();}
}

test('cold restart and HTTP chunking preserve every canonical event causation and command key', {timeout:90_000},async()=>{
  const folder=mkdtempSync(join(tmpdir(),'alw-determinism-'));
  try{
    const uninterrupted=await run(join(folder,'once.sqlite'),[20]);
    const restarted=await run(join(folder,'restarted.sqlite'),[10,10]);
    assert.deepEqual(restarted.proof,uninterrupted.proof,'Replaying the same 20 minutes must yield the same verified state');
    assert.deepEqual(restarted.events,uninterrupted.events,
      'Canonical event history, including causation IDs, must be independent of restarts');
    assert.deepEqual(restarted.commandKeys,uninterrupted.commandKeys,
      'Durable command identities must be independent of restarts');
  }finally{rmSync(folder,{recursive:true,force:true});}
});
