import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';

test('real SQLite contacts pass a small active cap with verified meetings and cold replay',{timeout:90_000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-contact-sqlite-'));const databaseFile=join(dir,'world.sqlite');let core;
 try{
  core=createLivingCore({databaseFile});const seed=makeHouseSeed(17,'everyday',4,3,'P07');
  seed.localSpace.autonomy.intervalMinutes=1440;
  seed.socialContacts.maxRecords=12;seed.socialContacts.autoRespond=false;
  seed.socialContacts.cooldownMinutes=30;seed.socialContacts.intervalMinutes=1440;
  const world=core.createWorld(seed);let n=0;
  const submit=(id,action)=>world.npc(id).submit({expectedVersion:world.frame().worldVersion,
   idempotencyKey:`contact-sqlite-verified-${++n}-action`,action:{...action,actorId:id}});
  submit('mia',{type:'MOVE_LOCAL',x:38,y:5});submit('lea',{type:'MOVE_LOCAL',x:39,y:5});
  world.advance({expectedVersion:world.frame().worldVersion,idempotencyKey:'contact-sqlite-approach-70m',minutes:70},{includeSnapshot:false});
  for(let i=0;i<10;i++){
   const contactId=`contact-sqlite-verified-${i}`;
   submit('mia',{type:'INVITE_CONTACT',recipientId:'lea',contactId});
   submit('lea',{type:'RESPOND_CONTACT',contactId,response:'DECLINED'});
   if(i===8)world.contactControl({expectedVersion:world.frame().worldVersion,
    idempotencyKey:'contact-control-sqlite-positive-2026',action:{type:'ARCHIVE_CONTACTS'}});
   if(i<9)world.advance({expectedVersion:world.frame().worldVersion,
    idempotencyKey:`contact-sqlite-cooldown-${i}`,minutes:31},{includeSnapshot:false});
  }
  const history=world.contactState();
  assert.ok(history.archived.count>=1);
  assert.ok(history.archived.ids.includes('contact-sqlite-verified-0'));
  assert.ok(Object.keys(history.records).length<12);
  const proof=world.verify();core.close();core=null;
  core=createLivingCore({databaseFile});
  const reopened=core.world(seed.worldId,{domainContractVersion:2});
  assert.deepEqual(reopened.verify(),proof);
  assert.equal(reopened.contactState().archived.count,history.archived.count);
 }finally{if(core)core.close();rmSync(dir,{recursive:true,force:true});}
});
