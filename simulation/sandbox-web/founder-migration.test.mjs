import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorldStore} from '../adapters/sqlite.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {applyEvent,replay} from '../dist/core/runtime.js';
import {createProcurementPort} from './decision-world-ports.mjs';
import {dispatchHouseholdProcurement} from './household-procurement-policy.mjs';
const seed=()=>makeHouseSeed(17,'delivery_delay',4,3,'P07');
const id=seed().worldId;
const key=Buffer.alloc(32,42);
test('migration is append-only, atomic, idempotent and independently verifiable from pre-migration snapshot/checkpoint',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-founder-migration-')),db=join(dir,'world.sqlite');let store=new WorldStore(db,{checkpointKey:key});
 try{
  const s=seed();store.bootstrapWorld(s);const before=store.verify(id),history=store.events(id),snap=store.snapshot(id);store.createVerifiedCheckpoint(id);
  assert.throws(()=>store.enableFounderAuthority(id,{injectFailure:'after_event_insert'}),/FAULT/);
  assert.deepEqual(store.verify(id),before);assert.deepEqual(store.events(id),history);
  const receipt=store.enableFounderAuthority(id);assert.equal(receipt.version,before.version+1);
  assert.deepEqual(store.events(id).slice(0,history.length),history);
  assert.equal(store.enableFounderAuthority(id).duplicate,true);
  const authority=store.load(id).founderAuthority;assert.deepEqual(authority.founderIds,s.people.map(p=>p.id).sort());assert.deepEqual(authority.mandates,{});
  assert.equal(store.reconstructAtVersion(id,snap.seq).founderAuthority,undefined);
  assert.deepEqual(store.reconstructAtVersion(id,receipt.version).founderAuthority,authority);
  assert.deepEqual(store.reconstruct(id,{useSnapshot:true}),store.load(id));
  assert.equal(store.restoreVerifiedCheckpoint(id,{allowStrictFallback:false}).mode,'VERIFIED_CHECKPOINT');
  const after=store.verify(id),save=store.exportWorld(id);const imported=new WorldStore();
  try{imported.importWorld(save);assert.deepEqual(imported.verify(id),after);}finally{imported.close();}
  store.close();store=new WorldStore(db,{checkpointKey:key});assert.deepEqual(store.verify(id),after);assert.deepEqual(store.load(id).founderAuthority,authority);
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
test('migration fails closed without verified genesis and rejects forged rosters and repeat activation',()=>{
 const store=new WorldStore();try{
  const s=seed();store.bootstrapWorld(s);const before=store.load(id);store.enableFounderAuthority(id);const event=store.events(id).at(-1);
  assert.throws(()=>applyEvent(before,event),{code:'FOUNDER_GENESIS_REQUIRED'});
  assert.throws(()=>replay([event],before),{code:'FOUNDER_GENESIS_REQUIRED'});
  const forged=structuredClone(event);forged.payload.founderIds[0]='newcomer';forged.affectedIds[0]='newcomer';
  assert.throws(()=>applyEvent(before,forged,s),{code:'INVALID_EVENT'});
  const repeat={...event,seq:event.seq+1,eventId:`${id}:${event.seq+1}`};assert.throws(()=>applyEvent(store.load(id),repeat,s),{code:'FOUNDER_ALREADY_ENABLED'});
  const archive=store._archive(id);archive.events.at(-1).payload.founderIds[0]='newcomer';
  assert.throws(()=>replay(archive.events),{code:'INVALID_EVENT'});
 }finally{store.close();}
});
test('trusted migration root does not appear on NPC or world port; old import order still settles',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed());const ver=()=>w.frame().worldVersion;
  w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:ver()});
  w.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:ver(),action:{type:'HOUSEHOLD_OPEN'}});
  w.npc('lea').submit({idempotencyKey:'migration-old-order',expectedVersion:ver(),action:{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:12}});
  assert.equal(w.upgradeFounderApprovalPolicy,undefined);assert.equal(w.npc('lea').upgradeFounderApprovalPolicy,undefined);assert.equal(w.enableFounderAuthority,undefined);assert.equal(w.npc('lea').enableFounderAuthority,undefined);
  core.enableFounderAuthority(id);assert.equal(w.householdState().reservedCents,2700);
  w.advance({idempotencyKey:'migration-old-delivery-clock',expectedVersion:ver(),minutes:90},{includeSnapshot:false});
  w.householdControl({idempotencyKey:'household-control-migration-delivery',expectedVersion:ver(),action:{type:'HOUSEHOLD_DELIVER'}});
  assert.equal(w.householdState().spentCents,2700);assert.equal(w.householdState().reservedCents,0);assert.ok(w.verify().stateHash);
 }finally{core.close();}
});
test('autonomous procurement: only willing available founder, narrow scope, separate real purchase',()=>{
 const core=createLivingCore();try{
  const w=core.createWorld(seed());const ver=()=>w.frame().worldVersion;
  w.openLife({idempotencyKey:'life-open-initialize',expectedVersion:ver()});
  w.householdControl({idempotencyKey:'household-control-open-initialize',expectedVersion:ver(),action:{type:'HOUSEHOLD_OPEN'}});
  core.enableFounderAuthority(id);
  const port=createProcurementPort(w);const frame=w.frame();
  assert.throws(()=>port.npc('lea').submit({idempotencyKey:'bad-scope',expectedVersion:ver(),action:{type:'FOUNDER_MANDATE_SET',actorId:'lea',scope:'ADMISSION',expiresAt:frame.simMinute+10}}),{code:'SCOPE_COMMAND_INVALID'});
  dispatchHouseholdProcurement(port);
  const mandates=w.founderAuthorityState().mandates;assert.equal(Object.keys(mandates).length,1);assert.equal(w.householdState().pending,null);
  dispatchHouseholdProcurement(port);assert.ok(w.householdState().pending);assert.equal(w.householdState().pending.orderedBy,Object.keys(mandates)[0]);assert.ok(w.verify().stateHash);
 }finally{core.close();}
});
test('autonomous procurement may decline, never assigns newcomer or busy founder',()=>{
 let commands=[];const traits={initiative:0,persistence:0,quietPreference:10};
 const residents=[{id:'lea',activity:'WAIT',localTile:{x:1,y:1}},{id:'mia',activity:'ACTION',localTile:{x:1,y:1}},{id:'newcomer',activity:'WAIT',localTile:{x:1,y:1}}];
 const w={frame:()=>({worldVersion:2,simMinute:480,residents}),founderAuthorityState:()=>({founderIds:['lea','mia'],mandates:{}}),
  householdState:()=>({marketAvailable:{bread:20,apple:20},marketReserved:{bread:0,apple:0},balanceCents:10000}),
  lifeState:()=>({fridge:{stock:{bread:0,apple:0}},supply:{remaining:{bread:0,apple:0}},residents:{}}),careState:()=>null,waterState:()=>null,
  npc:id=>({personality:()=>({traits:id==='lea'?traits:{initiative:10,persistence:10,quietPreference:0}}),submit:c=>commands.push(c)})};
 dispatchHouseholdProcurement(createProcurementPort(w));assert.deepEqual(commands,[]);
});

test('V1 approval policy upgrades atomically without changing genesis, history or mandates',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-founder-v2-')),db=join(dir,'world.sqlite');let store=new WorldStore(db,{checkpointKey:key});
 try{
  store.bootstrapWorld(seed());assert.throws(()=>store.upgradeFounderApprovalPolicy(id),{code:'FOUNDER_APPROVAL_UPGRADE_REQUIRES_V1'});
  store.enableFounderAuthority(id);const before=store.verify(id),history=store.events(id),snap=store.snapshot(id);store.createVerifiedCheckpoint(id);
  const oldAuthority=structuredClone(store.load(id).founderAuthority);
  assert.throws(()=>store.upgradeFounderApprovalPolicy(id,{injectFailure:'after_event_insert'}),/FAULT/);
  assert.deepEqual(store.verify(id),before);assert.deepEqual(store.events(id),history);
  const receipt=store.upgradeFounderApprovalPolicy(id);assert.equal(receipt.version,before.version+1);
  assert.deepEqual(store.events(id).slice(0,history.length),history);assert.equal(store.upgradeFounderApprovalPolicy(id).duplicate,true);
  assert.deepEqual(store.load(id).founderAuthority,{...oldAuthority,ruleVersion:2});
  assert.deepEqual(store.reconstructAtVersion(id,snap.seq).founderAuthority,oldAuthority);
  assert.deepEqual(store.reconstruct(id,{useSnapshot:true}),store.load(id));
  assert.equal(store.restoreVerifiedCheckpoint(id,{allowStrictFallback:false}).mode,'VERIFIED_CHECKPOINT');
  const after=store.verify(id),save=store.exportWorld(id);const imported=new WorldStore();
  try{imported.importWorld(save);assert.deepEqual(imported.verify(id),after);}finally{imported.close();}
  store.close();store=new WorldStore(db,{checkpointKey:key});assert.deepEqual(store.verify(id),after);
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
