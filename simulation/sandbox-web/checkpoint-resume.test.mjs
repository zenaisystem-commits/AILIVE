import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from './server.mjs';
const key=Buffer.alloc(48,0xa9);

test('an attested local world resumes from a verified prefix plus suffix, then re-attests on stop', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-checkpoint-resume-'));
 const databaseFile=join(dir,'world.sqlite');
 const opts={databaseFile,port:0,seed:17,layoutRevision:'P07',checkpointKey:key,fastResume:true};
 let app;
 try{
  app=createSandboxServer(opts);
  app.advance(3);
  const baseline={frame:app.world.frame(),market:app.world.localMarketState(),life:app.world.lifeState()};
  await app.stop();app=null;
  const db=new DatabaseSync(databaseFile);
  const signed=db.prepare('SELECT seq FROM verified_checkpoints LIMIT 1').get();
  assert.ok(signed?.seq>1,'clean stop must sign validated history');
  db.close();
  app=createSandboxServer(opts);
  assert.deepEqual(app.world.frame(),baseline.frame);
  assert.deepEqual(app.world.lifeState(),baseline.life);
  assert.deepEqual(app.world.localMarketState(),baseline.market);
  assert.deepEqual(app.world.verify().version,baseline.frame.worldVersion,'full independent audit still works');
  await app.stop();app=null;
 }finally{if(app)await app.stop();rmSync(dir,{force:true,recursive:true});}
});

test('tampering with an already sealed event rejects startup and leaves journal unchanged', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-checkpoint-tamper-'));
 const databaseFile=join(dir,'world.sqlite');
 const opts={databaseFile,port:0,seed:17,layoutRevision:'P07',checkpointKey:key,fastResume:true};
 let app;
 try{
  app=createSandboxServer(opts);
  app.advance(1);
  await app.stop();app=null;
  const db=new DatabaseSync(databaseFile);
  const original=db.prepare('SELECT event_json FROM events WHERE seq=1').get().event_json;
  const changed=original.replace('WorldInitialized','WorldInitiaLized');
  assert.notEqual(changed,original);
  db.prepare('UPDATE events SET event_json=? WHERE seq=1').run(changed);
  db.close();
  assert.throws(()=>createSandboxServer(opts),/CHECKPOINT|CORRUPT|prefix/i);
  const inspect=new DatabaseSync(databaseFile);
  assert.equal(inspect.prepare('SELECT event_json FROM events WHERE seq=1').get().event_json,changed,
    'failed fast restore never silently overwrites or repairs the existing journal');
  inspect.close();
 }finally{if(app)await app.stop();rmSync(dir,{force:true,recursive:true});}
});

test('an older unsigned P07 journal is audited once and attested without changing its gameplay events', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-checkpoint-upgrade-'));
 const databaseFile=join(dir,'world.sqlite');
 const base={databaseFile,port:0,seed:17,layoutRevision:'P07'};
 let app;
 try{
  app=createSandboxServer(base);app.advance(2);
  const original={frame:app.world.frame(),life:app.world.lifeState(),verification:app.world.verify()};
  await app.stop();app=null;
  const dbBefore=new DatabaseSync(databaseFile),eventsBefore=dbBefore.prepare('SELECT event_json FROM events ORDER BY seq').all();
  assert.equal(dbBefore.prepare('SELECT count(*) AS n FROM verified_checkpoints').get().n,0);
  dbBefore.close();
  app=createSandboxServer({...base,checkpointKey:key,fastResume:true});
  assert.deepEqual(app.world.frame(),original.frame);
  assert.deepEqual(app.world.lifeState(),original.life);
  assert.deepEqual(app.world.verify(),original.verification);
  const dbDuring=new DatabaseSync(databaseFile,{readOnly:true});
  assert.equal(dbDuring.prepare('SELECT count(*) AS n FROM verified_checkpoints').get().n,1,
   'existing world is fully audited and attested once at first keyed resume');
  assert.deepEqual(dbDuring.prepare('SELECT event_json FROM events ORDER BY seq').all(),eventsBefore,
   'attestation does not alter existing history');
  dbDuring.close();
  await app.stop();app=null;
 }finally{if(app)await app.stop();rmSync(dir,{force:true,recursive:true});}
});
