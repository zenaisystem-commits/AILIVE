import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {rankExternalInvitation} from './external-visitor-policy.mjs';

const TOKEN='alw-visitor-test-secret-12345';
const noGuestResident=(state)=>{
 assert.equal(state.residents.length,6,'visitor is not a seventh resident');
 assert.ok(!state.residents.some(r=>r.id==='tessa'),'guest has no resident principal');
};

test('P07 external guest: authorized invitation, physical route, cold reopen, full departure, replay', {timeout:150000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-visitor-')),db=join(dir,'world.sqlite');
 let app=null;
 try {
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});
  let port=await app.start(),first=app.world.frame();
  assert.equal(first.externalVisitors.length,0);
  const unauthorized=await fetch(`http://127.0.0.1:${port}/api/visitors/invite`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(unauthorized.status,401);
  const wrongResident=await fetch(`http://127.0.0.1:${port}/api/visitors/invite`,{method:'POST',headers:{'Authorization':`Bearer ${TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({actorId:'jonas',contactId:'tessa',expectedVersion:first.worldVersion,idempotencyKey:'visitor-invite-wrong-resident-01'})});
  assert.notEqual(wrongResident.status,200,'contact provenance must be checked');
  assert.equal(app.world.frame().worldVersion,first.worldVersion,'rejection must not write events');
  const invite=await fetch(`http://127.0.0.1:${port}/api/visitors/invite`,{method:'POST',headers:{'Authorization':`Bearer ${TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({actorId:'lea',contactId:'tessa',expectedVersion:first.worldVersion,idempotencyKey:'visitor-invite-real-visit-0001'})});
  assert.equal(invite.status,200,JSON.stringify(await invite.json()));
  assert.equal(app.world.externalVisitors()[0].status,'INVITED');
  assert.equal(app.world.externalVisitors()[0].answer,'PENDING');
  assert.throws(()=>app.world.npc('tessa'),/UNKNOWN|PERSON|ACTOR/i);
  assert.throws(()=>app.world.npc('jonas').submit({expectedVersion:app.world.frame().worldVersion,idempotencyKey:'visitor-invite-concurrent-0001',action:{type:'EXTERNAL_VISIT_INVITE',actorId:'jonas',contactId:'emil'}}),/VISITOR_ALREADY_PENDING/);
  app.advance(6);
  assert.ok(app.world.events({after:first.worldVersion,limit:400}).items.some(e=>e.type==='ExternalVisitorRespondedV1'&&e.status==='ACCEPTED'));
  app.advance(28);
  assert.equal(app.world.externalVisitors()[0].answer,'ACCEPTED');
  const guest=app.world.externalVisitors()[0];
  assert.equal(guest.status,'WALKING_IN');
  assert.deepEqual(guest.tile,{x:74,y:40});
  noGuestResident(app.world.frame());
  const admission=(await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()).world.settlementCapacity.oneMoreResident;
  assert.deepEqual(admission.admissionPath.visitorEvidence,{knownVisitor:true,physicalVisit:true});
  assert.ok(admission.admissionPath.blockers.includes('MUTUAL_ADMISSION_CONSENT'));
  assert.equal(admission.admissionSupported,false);
  const before=app.world.frame();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});
  port=await app.start();
  assert.equal(app.world.frame().worldVersion,before.worldVersion);
  assert.equal(app.world.frame().simMinute,before.simMinute);
  assert.deepEqual(app.world.externalVisitors()[0],guest);
  app.advance(180);
  const ended=app.world.externalVisitors()[0];
  assert.equal(ended.status,'LEFT',JSON.stringify(ended));
  assert.equal(ended.tile,null);
  assert.ok(Number.isSafeInteger(ended.metAt),'host and visitor must physically meet');
  assert.ok(ended.metAt>guest.arrivesAt,'do not invent a meeting on arrival');
  assert.ok(ended.leftAt>ended.arrivesAt);
  assert.ok(ended.answeredAt>ended.invitedAt);
  assert.equal(ended.answerReason,'AVAILABLE_FOR_VISIT');
  const personalMemory=app.world.npc('lea').recall({query:'Besuch tessa',limit:32}).map(x=>x.memory);
  assert.ok(personalMemory.some(m=>m.topic==='alltag:besuch:tessa'),
    'a verified physical meeting must create an owned episodic memory');
  noGuestResident(app.world.frame());
  assert.ok(app.world.events({after:Math.max(0,app.world.frame().worldVersion-300),limit:300}).items.some(e=>e.type==='ExternalVisitorAdvancedV2'&&e.status==='LEFT'));
  const final=app.world.frame(),saved=app.world.externalVisitors();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});await app.start();
  assert.equal(app.world.frame().worldVersion,final.worldVersion);
  assert.deepEqual(app.world.externalVisitors(),saved);
  assert.equal(app.world.frame().residents.length,6);
  // This verifies journal replay with the same WorldStore implementation used at startup.
  const verified=app.world.verify();
  assert.ok(verified,'journal verification finished');
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});


test('voluntary invitation is read-only and needs a free, outgoing, known resident',()=>{
 const visitors=[];let minute=600;
 const traits={jonas:{initiative:7,quietPreference:2},lea:{initiative:8,quietPreference:9}};
 const fake={frame:()=>({simMinute:minute,externalVisitors:visitors}),npc:id=>({personality:()=>({traits:traits[id]})})};
 const free=[{id:'lea',localTile:{x:8,y:9}},{id:'jonas',localTile:{x:42,y:38}}];
 assert.deepEqual(rankExternalInvitation(fake,free),{kind:'VISIT',personId:'jonas',contactId:'emil',score:48,steps:0,reason:'KNOWN_CONTACT_AND_FREE_SOCIAL_TIME'});
 assert.equal(rankExternalInvitation(fake,[free[0]]),null,'quiet residents are not recruited into hosting');
 assert.equal(rankExternalInvitation(fake,[]),null,'no free resident means no invitation');
 visitors.push({status:'INVITED',contactId:'emil',invitedAt:590});
 assert.equal(rankExternalInvitation(fake,free),null,'cannot invite over a live visit');
 visitors[0].status='LEFT';
 assert.equal(rankExternalInvitation(fake,free),null,'one-day cooldown protects the visitor');
 minute=1440+600;
 assert.equal(rankExternalInvitation(fake,free)?.contactId,'emil');
 minute=1440+200;
 assert.equal(rankExternalInvitation(fake,free),null,'protected night/early morning');
});


test('an outside contact may refuse without arriving, entering a home or consuming household capacity', {timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-visitor-refusal-'));let app=null;
 try{
  app=createSandboxServer({databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',port:0,token:TOKEN});
  const port=await app.start(),before=app.world.frame();
  // Aylin is genuinely unavailable at the initial 08:00 P07 clock time.
  app.world.npc('mia').submit({expectedVersion:before.worldVersion,
   idempotencyKey:'visitor-invite-aylin-refusal-001',
   action:{type:'EXTERNAL_VISIT_INVITE',actorId:'mia',contactId:'aylin'}});
  app.advance(6);
  const refusal=app.world.externalVisitors()[0];
  assert.equal(refusal.status,'DECLINED');
  assert.equal(refusal.answer,'DECLINED');
  assert.equal(refusal.answerReason,'CONTACT_HAS_OTHER_PLANS');
  assert.equal(refusal.tile,null);
  assert.equal(refusal.metAt,null);
  assert.equal(refusal.leftAt,null);
  assert.throws(()=>app.world.npc('aylin'),/UNKNOWN|PERSON|ACTOR/i);
  assert.throws(()=>app.world.visitorControl({expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:'visitor-control-refusal-forbidden-001'}),/NO_PENDING_EXTERNAL_VISIT/);
  const state=(await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()).world;
  assert.equal(state.settlementCapacity.oneMoreResident.admissionPath.visitorEvidence.physicalVisit,false);
  noGuestResident(app.world.frame());
  const snapshot=app.world.frame();
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:join(dir,'world.sqlite'),layoutRevision:'P07',port:0,token:TOKEN});await app.start();
  assert.deepEqual(app.world.externalVisitors()[0],refusal);
  assert.equal(app.world.frame().worldVersion,snapshot.worldVersion);
  assert.ok(app.world.verify());
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
