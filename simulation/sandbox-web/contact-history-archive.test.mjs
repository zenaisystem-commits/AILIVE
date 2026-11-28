import test from 'node:test';
import assert from 'node:assert/strict';
import {initialDomainState} from '../dist/core/domain-v2.js';
import {prepareContactAction,applyContactChange,validateContactState} from '../dist/core/domain-contacts.js';
import {makeHouseSeed} from './house-fixture.mjs';
import {createSandboxServer} from './server.mjs';

function populated(){
 const s=initialDomainState(makeHouseSeed(17,'everyday',4,3,'P07'));
 s.simMinute=9000;s.version=1000;s.scheduler.enabled=true;
 for(let i=0;i<215;i++){
  const id=`contact-archival-${String(i).padStart(5,'0')}`;
  s.socialContacts.records[id]={id,initiatorId:'mia',recipientId:'lea',contextId:'home',
   status:'DECLINED',invitedAt:6000+i*10,repliedAt:6001+i*10,endedAt:6001+i*10,
   invitationEventId:`fake:invite:${i}`,responseEventId:`fake:respond:${i}`,terminalEventId:`fake:respond:${i}`};
 }
 return s;
}
test('V3 contact archive preserves recent pair history and active invitations, rejects old IDs',()=>{
 const s=populated(),first='contact-archival-00000';
 // Put one unresolved invitation before archiving; it must remain active.
 s.socialContacts.records['contact-open-00001']={id:'contact-open-00001',initiatorId:'sarah',recipientId:'nora',
  contextId:'home',status:'INVITED',invitedAt:9000,repliedAt:null,endedAt:null,
  invitationEventId:'fake:invite:open',responseEventId:null,terminalEventId:null};
 validateContactState(s);
 const event=prepareContactAction(s,{type:'ARCHIVE_CONTACTS',actorId:'world'});
 assert.equal(event.type,'ContactHistoryArchivedV1');
 assert.equal(event.payload.ids.length,64);
 applyContactChange(s,{type:event.type,payload:event.payload,eventId:'fake:archive:1'});
 validateContactState(s);
 assert.equal(s.socialContacts.archived.count,64);
 assert.ok(!s.socialContacts.records[first]);
 assert.ok(s.socialContacts.records['contact-archival-00214']);
 assert.ok(s.socialContacts.records['contact-open-00001']);
 assert.throws(()=>prepareContactAction(s,{type:'INVITE_CONTACT',actorId:'mia',recipientId:'lea',contactId:first}),
  e=>e.code==='CONTACT_LIMIT');
});

test('archive is host-only and refuses a ledger without eligible closed contacts',()=>{
 const s=populated();
 assert.throws(()=>prepareContactAction(s,{type:'ARCHIVE_CONTACTS',actorId:'mia'}),e=>e.code==='CONTACT_ARCHIVE_DENIED');
 for(const id of Object.keys(s.socialContacts.records))delete s.socialContacts.records[id];
 assert.throws(()=>prepareContactAction(s,{type:'ARCHIVE_CONTACTS',actorId:'world'}),e=>e.code==='CONTACT_ARCHIVE_NOT_READY');
});

test('real host contact-control port refuses premature archive without changing SQLite world',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07',autoTickMs:0});
 try{
  const before=app.world.verify();
  assert.throws(()=>app.world.contactControl({idempotencyKey:'contact-control-archive-premature-2026',
   expectedVersion:app.world.frame().worldVersion,action:{type:'ARCHIVE_CONTACTS'}}),
   e=>e.code==='CONTACT_ARCHIVE_NOT_READY');
  assert.deepEqual(app.world.verify(),before);
 }finally{await app.stop();}
});
