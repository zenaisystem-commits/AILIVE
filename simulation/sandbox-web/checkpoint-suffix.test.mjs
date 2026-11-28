import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createSandboxServer} from './server.mjs';
import {WorldStore,digest} from '../adapters/sqlite.mjs';
const key=Buffer.alloc(48,0x7b);

test('nonempty signed suffix matches strict audit, snapshot bytes and rejects altered receipts/events', {timeout:90000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-suffix-test-')), databaseFile=join(dir,'world.sqlite');
 const opts={databaseFile,port:0,seed:17,layoutRevision:'P07'};
 let app,store;
 try{
  app=createSandboxServer(opts);app.advance(2);await app.stop();app=null;
  store=new WorldStore(databaseFile,{checkpointKey:key});
  const {world_id:id}=store.db.prepare('SELECT world_id FROM worlds').get();
  const checkpoint=store.createVerifiedCheckpoint(id);store.close();store=null;
  app=createSandboxServer(opts);app.advance(12);await app.stop();app=null;
  store=new WorldStore(databaseFile,{checkpointKey:key});
  const strict=store.verify(id),restored=store.restoreVerifiedCheckpoint(id);
  assert.equal(restored.mode,'VERIFIED_CHECKPOINT');assert.ok(restored.eventsReplayed>0);
  assert.equal(restored.eventsReplayed,strict.version-checkpoint.seq);
  assert.deepEqual(restored.state,store.load(id));assert.equal(digest(restored.state),strict.stateHash);
  const snapshot=store.snapshot(id),row=store.db.prepare('SELECT state_json,state_hash FROM snapshots WHERE world_id=? AND seq=?').get(id,snapshot.seq);
  assert.equal(createHash('sha256').update(row.state_json).digest('hex'),snapshot.hash);assert.equal(snapshot.hash,strict.stateHash);
  const receipt=store.db.prepare("SELECT command_key,result_json FROM commands WHERE world_id=? AND json_extract(result_json,'$.version')>? LIMIT 1").get(id,checkpoint.seq);
  const update=store.db.prepare('UPDATE commands SET result_json=? WHERE world_id=? AND command_key=?');
  const changed=JSON.parse(receipt.result_json);changed.stateHash='0'.repeat(64);
  update.run(JSON.stringify(changed),id,receipt.command_key);
  assert.throws(()=>store.restoreVerifiedCheckpoint(id),/receipt|hash/i);
  assert.throws(()=>store.verify(id),/hash/i);
  update.run(receipt.result_json,id,receipt.command_key);
  const event=store.db.prepare('SELECT seq,event_json FROM events WHERE world_id=? AND seq>? ORDER BY seq LIMIT 1').get(id,checkpoint.seq);
  const ev=JSON.parse(event.event_json);ev.eventId='wrong';
  const updateEvent=store.db.prepare('UPDATE events SET event_json=? WHERE world_id=? AND seq=?');
  updateEvent.run(JSON.stringify(ev),id,event.seq);
  assert.throws(()=>store.restoreVerifiedCheckpoint(id),/sequence/i);
  updateEvent.run(event.event_json,id,event.seq);
  // Merging two otherwise valid commands must not masquerade as one derived bundle.
  const suffix=store.events(id,checkpoint.seq);
  const firstPair=suffix.findIndex((e,i)=>i+1<suffix.length&&e.type==='HostTimeAdvanced'&&e.causationId!==suffix[i+1].causationId);
  assert.ok(firstPair>=0,'fixture must contain a time boundary');
  const originalNext=suffix[firstPair+1],merged={...originalNext,causationId:suffix[firstPair].causationId};
  const originalRow=store.db.prepare('SELECT event_json FROM events WHERE world_id=? AND seq=?').get(id,originalNext.seq);
  updateEvent.run(JSON.stringify(merged),id,originalNext.seq);
  assert.throws(()=>store.restoreVerifiedCheckpoint(id),/Unrelated derived event/);
  updateEvent.run(originalRow.event_json,id,originalNext.seq);
  assert.deepEqual(store.verify(id),strict);
  const refreshed=store.refreshVerifiedCheckpoint(id);assert.equal(refreshed.hash,strict.stateHash);
  assert.equal(store.restoreVerifiedCheckpoint(id).eventsReplayed,0);
 }finally{if(app)await app.stop();if(store)store.close();rmSync(dir,{recursive:true,force:true});}
});
