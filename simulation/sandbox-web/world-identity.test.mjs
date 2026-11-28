import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createSandboxServer} from './server.mjs';
import {WORLD_ID,makeHouseSeed} from './house-fixture.mjs';
import {createLivingCore} from '../index.mjs';

const opts={port:0,token:'identity-test-token-123456789'};
test('persistent database refuses a different canonical world identity without changing existing journal',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-identity-'));
 const file=join(dir,'world.sqlite');
 try{
   const db=new DatabaseSync(file);
   db.exec('CREATE TABLE worlds(world_id TEXT PRIMARY KEY,current_seq INTEGER NOT NULL,state_json TEXT NOT NULL,state_hash TEXT NOT NULL)');
   db.prepare('INSERT INTO worlds VALUES(?,?,?,?)').run('abandoned-scenario',1,'{}','legacy');
   db.close();
   const before=readFileSync(file);
   assert.throws(()=>createSandboxServer({...opts,databaseFile:file}),/WORLD_IDENTITY_CONFLICT/);
   const after=readFileSync(file);
   assert.deepEqual(after,before,'refused startup must not modify or fork the journal');
   const check=new DatabaseSync(file,{readOnly:true});
   assert.deepEqual(check.prepare('SELECT world_id FROM worlds').all().map(x=>x.world_id),['abandoned-scenario']);
   check.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('reopening canonical world restores same journal and identity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-single-world-'));
 const file=join(dir,'world.sqlite');
 let app;
 try{
   app=createSandboxServer({...opts,databaseFile:file});
   await app.start();
   const before=app.world.verify();
   assert.equal(app.world.snapshot().worldId,WORLD_ID);
   await app.stop();app=null;
   app=createSandboxServer({...opts,databaseFile:file});
   await app.start();
   assert.deepEqual(app.world.verify(),before);
   const db=new DatabaseSync(file,{readOnly:true});
   assert.deepEqual(db.prepare('SELECT world_id FROM worlds').all().map(x=>x.world_id),[WORLD_ID]);
   db.close();
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('an existing non-world file is not overwritten',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-identity-nonworld-'));
 const file=join(dir,'notworld.sqlite');
 try{
   const db=new DatabaseSync(file);db.exec('CREATE TABLE external_data(id INTEGER)');db.close();
   assert.throws(()=>createSandboxServer({...opts,databaseFile:file}),/WORLD_DATABASE_SCHEMA_MISMATCH/);
   const verify=new DatabaseSync(file,{readOnly:true});
   assert.deepEqual(verify.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name),['external_data']);
   verify.close();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('transactional single-world invariant prevents a second bootstrap in the same database',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-atomic-world-'));
 const file=join(dir,'world.sqlite');
 let core;
 try{
   core=createLivingCore({databaseFile:file,exclusiveWorldId:WORLD_ID});
   core.createWorld(makeHouseSeed(17));
   assert.throws(()=>core.createWorld({...makeHouseSeed(17),worldId:'unexpected-world'}),err=>err?.code==='WORLD_IDENTITY_CONFLICT');
   const db=new DatabaseSync(file,{readOnly:true});
   assert.deepEqual(db.prepare('SELECT world_id FROM worlds').all().map(x=>x.world_id),[WORLD_ID]);
   db.close();
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
});


test('previously journaled navigation V2 seed reopens with its original policy, not a silent upgrade',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-nav-v2-'));
 const file=join(dir,'world.sqlite');
 let core,app;
 try{
  core=createLivingCore({databaseFile:file,exclusiveWorldId:WORLD_ID});
  core.createWorld(makeHouseSeed(17,'everyday',2));
  core.close();core=null;
  app=createSandboxServer({...opts,databaseFile:file,seed:17});
  await app.start();
  const before=app.world.verify();
  assert.ok(before.stateHash);
  assert.equal(app.world.frame().simMinute,480);
  const db=new DatabaseSync(file,{readOnly:true});
  assert.equal(JSON.parse(db.prepare('SELECT seed_json FROM initial_packages').get().seed_json).localSpace.houseProfile.navigation.schemaVersion,2);
  db.close();
 }finally{if(app)await app.stop();core?.close();rmSync(dir,{recursive:true,force:true});}
});

test('new journal opts into navigation V4 without changing existing V2/V3 journals',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-nav-v3-'));
 const file=join(dir,'world.sqlite');
 let app;
 try{
  app=createSandboxServer({...opts,databaseFile:file,seed:17});
  await app.start();
  const db=new DatabaseSync(file,{readOnly:true});
  assert.equal(JSON.parse(db.prepare('SELECT seed_json FROM initial_packages').get().seed_json).localSpace.houseProfile.navigation.schemaVersion,4);
  db.close();
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('AP04 practice is explicit and requires V4; refusing a V3 save leaves the journal unchanged',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-practice-gate-')),file=join(dir,'world.sqlite');let app;
 try{
  assert.throws(()=>createSandboxServer({...opts,workshopPilotPurpose:'PRACTICE'}),/INVALID_WORKSHOP_PILOT_PURPOSE/);
  assert.throws(()=>createSandboxServer({...opts,workshopPilotPurpose:'PRACTICE',workshopPilotPersonIds:['nora']}),/WORKSHOP_PRACTICE_REQUIRES_MEMORY_V4/);
  app=createSandboxServer({...opts,databaseFile:file});const original=app.world.verify();await app.stop();app=null;
  const bytes=readFileSync(file);assert.throws(()=>createSandboxServer({...opts,databaseFile:file,workshopPilotPurpose:'PRACTICE',workshopPilotPersonIds:['nora']}),/WORKSHOP_PRACTICE_REQUIRES_MEMORY_V4/);
  assert.deepEqual(readFileSync(file),bytes);
  app=createSandboxServer({...opts,databaseFile:file});assert.deepEqual(app.world.verify(),original);await app.stop();app=null;
  app=createSandboxServer({...opts,layoutRevision:'P07',memoryRuleVersion:4,workshopPilotPurpose:'PRACTICE',workshopPilotPersonIds:['nora']});
  app.advance(1);assert.equal(app.world.propertyState().workshop,undefined,'no fabricated workshop or practice');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
