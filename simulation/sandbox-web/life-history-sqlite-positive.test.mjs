import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';

test('trusted SQLite WorldStore archives verified food receipts and reopens byte-identically', {timeout:90_000}, async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-life-archive-positive-'));
 const databaseFile=join(dir,'world.sqlite');let core;
 try{
  core=createLivingCore({databaseFile});
  const seed=makeHouseSeed(17,'everyday',4,3,'P07');
  // Controlled test-only autonomy interval. No positions, receipts or SQLite rows are edited.
  seed.localSpace.autonomy.intervalMinutes=1440;
  const world=core.createWorld(seed);let n=0;
  const submit=(actorId,action)=>world.npc(actorId).submit({expectedVersion:world.frame().worldVersion,
    idempotencyKey:`archive-real-food-action-${++n}-verified`,action:{...action,actorId}});
  submit('mia',{type:'MOVE_LOCAL',x:38,y:5});
  submit('lea',{type:'MOVE_LOCAL',x:39,y:5});
  world.advance({idempotencyKey:'archive-real-food-walk-70m',expectedVersion:world.frame().worldVersion,minutes:70},{includeSnapshot:false});
  const people=world.frame().residents;
  for(const id of ['mia','lea']){
   const person=people.find(x=>x.id===id);
   assert.equal(person.localGoal,null,`${id} must arrive on their own path`);
   assert.ok(Math.max(Math.abs(person.localTile.x-38),Math.abs(person.localTile.y-5))<=1);
  }
  world.openLife({idempotencyKey:'life-open-positive-archive-2026',expectedVersion:world.frame().worldVersion});
  submit('mia',{type:'LIFE_TAKE',food:'bread',receiptId:'food-positive-archive-initial'});
  for(let i=0;i<192;i++){
   const offerId=`offer-positive-archive-${String(i).padStart(6,'0')}`;
   submit('mia',{type:'LIFE_OFFER',recipientId:'lea',food:'bread',offerId});
   submit('lea',{type:'LIFE_RESPOND',offerId,response:'DECLINE'});
   if(i===96)world.lifeControl({expectedVersion:world.frame().worldVersion,
    idempotencyKey:'life-control-positive-offers-archive-2026',action:{type:'LIFE_ARCHIVE'}});
  }
  assert.equal(world.lifeState().history.length,385);
  const stockBefore=structuredClone(world.lifeState().fridge.stock);
  world.lifeControl({expectedVersion:world.frame().worldVersion,
   idempotencyKey:'life-control-positive-receipts-archive-2026',action:{type:'LIFE_ARCHIVE'}});
  const after=world.lifeState();
  assert.ok(after.archived.count>=256,'trusted host must archive real receipt history');
  assert.ok(after.history.length<385);
  assert.deepEqual(after.fridge.stock,stockBefore,'archival never changes stock');
  const sql=new DatabaseSync(databaseFile);
  const events=sql.prepare("SELECT event_json FROM events WHERE json_extract(event_json,'$.type')='LifeHistoryArchivedV1' ORDER BY seq").all()
    .map(x=>JSON.parse(x.event_json));sql.close();
  assert.ok(events.some(e=>e.payload.foodCount===256),'actual journal must contain a positive food-archive event');
  const proof=world.verify();
  core.close();core=null;
  core=createLivingCore({databaseFile});
  const reloaded=core.world(seed.worldId,{domainContractVersion:2});
  assert.deepEqual(reloaded.verify(),proof);
  assert.equal(reloaded.lifeState().archived.count,after.archived.count);
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});
