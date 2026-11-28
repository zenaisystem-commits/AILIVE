import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from '../sandbox-web/server.mjs';
import {applyDomainEvent,TRUSTED_REPLAY_VALIDATION} from '../dist/core/domain-v2.js';
import {replay} from '../dist/core/runtime.js';
import {canonical} from '../dist/core/canonical.js';

// Only 12 synthetic sim minutes. Use real, validated journal events instead
// of hand-authored fake envelopes; no old or user-supplied world is opened.
test('trusted local COW reproduces full-clone reducers without touching the prior state', {timeout:45_000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-local-cow-'));
 const file=join(dir,'world.sqlite');
 const token='cow-replay-test-token';
 let app;
 try{
  app=createSandboxServer({databaseFile:file,seed:73,port:0,token});
  const port=await app.start();
  const response=await fetch(`http://127.0.0.1:${port}/api/advance`,{
   method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
   body:JSON.stringify({minutes:12,expectedVersion:app.world.frame().worldVersion})
  });
  assert.equal(response.status,200,await response.text());
  await app.stop();app=null;
  const db=new DatabaseSync(file,{readOnly:true});
  let events;
  try{events=db.prepare('SELECT event_json FROM events ORDER BY seq').all().map(row=>JSON.parse(row.event_json));}
  finally{db.close();}
  for(const kind of ['HostTimeAdvanced','LocalGoalChosenV2','LocalPerceptionEvaluatedV2','LocalPositionAdvancedV2']){
   const index=events.findIndex(e=>e.type===kind);
   assert.ok(index>0,`Missing real journal example of ${kind}`);
   const before=replay(events.slice(0,index));
   const original=canonical(before);
   const expected=applyDomainEvent(before,events[index]); // full clone, untrusted boundary
   const actual=applyDomainEvent(before,events[index],TRUSTED_REPLAY_VALIDATION);
   assert.equal(canonical(actual),canonical(expected),`${kind}: canonical state`);
   assert.equal(canonical(before),original,`${kind}: input state was mutated`);
   // A caller holding the old snapshot must not observe later mutations.
   if(kind!=='HostTimeAdvanced'){
    actual.scheduler.processedTasks=987654321;
    assert.equal(canonical(before),original,`${kind}: scheduler alias leak`);
    const id=events[index].payload.personId;
    if(id&&actual.localSpace?.positions[id]?.tile){
     actual.localSpace.positions[id].tile.x=999;
     assert.equal(canonical(before),original,`${kind}: position alias leak`);
    }
   }
  }
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
