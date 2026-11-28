import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
const TOKEN='alw-housing-int-operator-2026';

test('P07: supported outside contact can receive exactly one conditional room offer, preserved by SQLite reopen', {timeout:170000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-prospect-int-'));let app=null;
 try{
  const db=join(dir,'world.sqlite');
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});const port=await app.start();
  const first=app.world.frame();
  assert.equal(first.residents.length,6);
  const before=first.worldVersion;
  assert.throws(()=>app.world.npc('lea').submit({expectedVersion:before,idempotencyKey:'prospect-open-rejected-before-meeting',
   action:{type:'RESIDENCE_EXPLORE',actorId:'lea',visitId:'visit-tessa-480'}}),/RESIDENCE_NO_CONFIRMED_RELATION/);
  assert.equal(app.world.frame().worldVersion,before);
  const noAuth=await fetch(`http://127.0.0.1:${port}/api/residency/prospects`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(noAuth.status,401);
  app.world.npc('lea').submit({expectedVersion:before,idempotencyKey:'visitor-invite-prospect-real-001',
    action:{type:'EXTERNAL_VISIT_INVITE',actorId:'lea',contactId:'tessa'}});
  app.advance(134);
  const visit=app.world.externalVisitors().find(v=>v.contactId==='tessa');
  assert.ok(visit?.metAt!==null,`expected a physical meeting: ${JSON.stringify(visit)}`);
  let prospect=app.world.residencyProspects().find(p=>p.contactId==='tessa');
  if(!prospect){const f=app.world.frame();app.world.npc('lea').submit({expectedVersion:f.worldVersion,
    idempotencyKey:'prospect-open-manual-integration-001',action:{type:'RESIDENCE_EXPLORE',actorId:'lea',visitId:visit.id}});}
  if(app.world.residencyProspects()[0].status==='ASKED')app.advance(16);
  prospect=app.world.residencyProspects().find(p=>p.contactId==='tessa');
  assert.equal(prospect.status,'INTERESTED');
  const voter=app.world.frame().residents.find(r=>r.id!==prospect.sponsorId);
  assert.ok(voter);
  const rejected=await fetch(`http://127.0.0.1:${port}/api/residency/vote`,{method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
   body:JSON.stringify({actorId:'tessa',prospectId:prospect.id,vote:'YES',expectedVersion:app.world.frame().worldVersion,idempotencyKey:'prospect-vote-visitor-forbidden-01'})});
  assert.notEqual(rejected.status,200);
  const f=app.world.frame();
  app.world.npc(voter.id).submit({expectedVersion:f.worldVersion,idempotencyKey:'prospect-vote-real-resident-001',
   action:{type:'RESIDENCE_VOTE',actorId:voter.id,prospectId:prospect.id,vote:'YES'}});
  for(const resident of app.world.frame().residents.filter(r=>r.id!==voter.id)){
   const current=app.world.frame();
   app.world.npc(resident.id).submit({expectedVersion:current.worldVersion,
    idempotencyKey:`prospect-vote-housing-${resident.id}-001`,action:{type:'RESIDENCE_VOTE',actorId:resident.id,prospectId:prospect.id,vote:'YES'}});
  }
  assert.equal(app.world.residencyProspects()[0].status,'SUPPORTED');
  const beforeOffer=app.world.frame();
  const unauthorized=await fetch(`http://127.0.0.1:${port}/api/residency/room-offers`,{method:'POST',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({actorId:'lea',prospectId:prospect.id,
    buildingId:'main-dwelling',roomId:'room-vacant',expectedVersion:beforeOffer.worldVersion,idempotencyKey:'housing-offer-no-token-0001'})});
  assert.equal(unauthorized.status,401);
  const made=await fetch(`http://127.0.0.1:${port}/api/residency/room-offers`,{method:'POST',headers:{Authorization:`Bearer ${TOKEN}`,'Content-Type':'application/json'},
   body:JSON.stringify({actorId:'lea',prospectId:prospect.id,buildingId:'main-dwelling',roomId:'room-vacant',expectedVersion:beforeOffer.worldVersion,idempotencyKey:'housing-offer-integration-001'})});
  assert.equal(made.status,200,await made.text());
  const firstOffer=app.world.housingOffers()[0];
  assert.equal(firstOffer.unit.roomId,'room-vacant');
  assert.equal(firstOffer.status,'HELD');
  assert.throws(()=>app.world.npc('lea').submit({expectedVersion:app.world.frame().worldVersion,idempotencyKey:'housing-offer-duplicated-001',
   action:{type:'RESIDENCE_ROOM_OFFER',actorId:'lea',prospectId:prospect.id,buildingId:'main-dwelling',roomId:'room-vacant'}}),/HOUSING_ALREADY_HELD/);
  const state=app.world.frame();
  assert.equal(state.residents.length,6);
  assert.equal(state.residencyProspects[0].votes[voter.id],'YES');
  assert.throws(()=>app.world.npc('tessa'),/UNKNOWN|PERSON|ACTOR/i);
  const capacity=(await (await fetch(`http://127.0.0.1:${port}/api/state`)).json()).world.settlementCapacity;
  assert.equal(capacity.oneMoreResident.admissionPath.status,'ROOM_OFFERED');
  assert.equal(capacity.oneMoreResident.admissionPath.availableRooms.length,0);
  assert.equal(capacity.oneMoreResident.admissionPath.heldRooms[0].roomId,'room-vacant');
  assert.equal(capacity.oneMoreResident.admissionSupported,false);
  await app.stop();app=null;
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',port:0,token:TOKEN});await app.start();
  assert.equal(app.world.frame().worldVersion,state.worldVersion);
  assert.deepEqual(app.world.residencyProspects()[0],state.residencyProspects[0]);
  assert.deepEqual(app.world.housingOffers()[0],firstOffer);
  assert.equal(app.world.frame().residents.length,6);
  // The cold reopen reconstructs the journal with full integrity checks. A
  // separate exhaustive verify is significantly slower and is not duplicated here.

 }finally{if(app)await app.stop();rmSync(dir,{force:true,recursive:true});}
});
