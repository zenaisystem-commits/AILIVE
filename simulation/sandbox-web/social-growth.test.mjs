import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {assessResidencyVote,projectResidencyVoteEvidence} from './residency-prospect-policy.mjs';
import {planVisitorPeerContact} from './external-visitor-policy.mjs';

function voteFixture(){
 const frame={simMinute:3300,externalVisitors:[100,1100,2500].map((at,i)=>({
   id:`visit-tessa-${at}`,contactId:'tessa',inviterId:'lea',answer:'ACCEPTED',
   metAt:at+30,status:'LEFT',peerMeetings:i===2?{}:undefined})),
  residencyProspects:[{id:'prospect-tessa',contactId:'tessa',sponsorId:'lea',
    electorate:['emil','lea'],votes:{},status:'INTERESTED'}]};
 const world={npc:()=>({personality:()=>({traits:{uncertaintyTolerance:0,quietPreference:10}})})};
 return {frame,world,prospect:frame.residencyProspects[0]};
}
test('residency vote has inspectable personal evidence: a real peer encounter can change NO to YES',()=>{
 const {frame,world,prospect}=voteFixture();
 const before=assessResidencyVote(world,frame,prospect,'emil');
 assert.equal(before.vote,'NO');
 assert.equal(before.reason,'INSUFFICIENT_PERSONAL_CONFIDENCE');
 assert.deepEqual(before.evidence.directVisitIds,[]);
 // A documented physical encounter is distinct from Lea's original meeting.
 frame.externalVisitors[2].peerMeetings={emil:2540};
 const after=assessResidencyVote(world,frame,prospect,'emil');
 assert.equal(after.vote,'YES');
 assert.equal(after.reason,'FIRSTHAND_AND_REFERRED_TRUST');
 assert.deepEqual(after.evidence.directVisitIds,['visit-tessa-2500']);
 assert.equal(after.confidence-before.confidence,4);
 assert.equal(projectResidencyVoteEvidence(world,frame)[0].voters[0].castVote,null);
 frame.externalVisitors[2].peerMeetings={tim:2540};
 assert.equal(assessResidencyVote(world,frame,prospect,'emil').vote,'NO',
   'somebody else meeting the guest must not become first-hand evidence');
 const inviterWithoutMeeting={id:'visit-tessa-unconfirmed',contactId:'tessa',inviterId:'emil',
   answer:'ACCEPTED',metAt:null,peerMeetings:{tim:3000}};
 frame.externalVisitors[2]=inviterWithoutMeeting;
 assert.equal(assessResidencyVote(world,frame,prospect,'emil').vote,'NO',
   'an invitation without a confirmed host encounter is not first-hand evidence');
});

test('optional peer contact requires arrival acceptance and curiosity; past NO is a motive to ask',()=>{
 const actor={id:'emil',localTile:{x:67,y:39},transit:null,localGoal:null};
 const visit={id:'visit-tessa-4800',contactId:'tessa',inviterId:'lea',answer:'ACCEPTED',
   status:'WAITING',arrivesAt:4830,tile:{x:68,y:39},peerMeetings:{}};
 const frame={simMinute:4842,residents:[actor,{id:'lea',localTile:{x:68,y:38}}],externalVisitors:[visit],residencyProspects:[{contactId:'tessa',
   status:'REJECTED',votes:{emil:'NO'}}]};
 const world={frame:()=>frame,npc:()=>({personality:()=>({traits:{curiosity:6,initiative:5,
   uncertaintyTolerance:2,quietPreference:8}})})};
 const result=planVisitorPeerContact(world,null,()=>true);
 assert.deepEqual(result?.action,{type:'EXTERNAL_VISIT_MEET',visitId:visit.id});
 frame.externalVisitors[0]={...visit,answer:'DECLINED',status:'DECLINED'};
 assert.equal(planVisitorPeerContact(world,null,()=>true),null);
});

test('peer plans a reachable approach before departure and leaves late routes alone',()=>{
 const actor={id:'emil',localTile:{x:65,y:39},transit:null,localGoal:null};
 const visit={id:'visit-tessa-4800',contactId:'tessa',inviterId:'lea',answer:'ACCEPTED',
   status:'MET',metAt:4845,tile:{x:68,y:39},peerMeetings:{}};
 const host={id:'lea',localTile:{x:68,y:38},transit:null,localGoal:null};
 const frame={simMinute:4846,residents:[actor,host],externalVisitors:[visit],residencyProspects:[{contactId:'tessa',
   status:'REJECTED',votes:{emil:'NO'}}]};
 const world={frame:()=>frame,careState:()=>({}),npc:()=>({personality:()=>({traits:{curiosity:6,initiative:5,
   uncertaintyTolerance:2,quietPreference:8}})})};
 const layout={width:80,height:45,obstacles:[],doors:[],structures:[],careRooms:[]};
 const plan=planVisitorPeerContact(world,layout,()=>true);
 assert.ok(plan,'plan must exist during MET visit');
 assert.equal(plan.personId,'emil');
 assert.equal(plan.action.type,'MOVE_LOCAL');
 assert.notDeepEqual({x:plan.action.x,y:plan.action.y},host.localTile,'peer must not target host standing tile');
 actor.localGoal={x:60,y:39};
 frame.simMinute=4902;
 assert.equal(planVisitorPeerContact(world,layout,p=>p.localGoal===null),null,
   'interrupting plus the two walking steps would take until departure');
 actor.localGoal=null;
 assert.equal(planVisitorPeerContact(world,layout,()=>true)?.action.type,'MOVE_LOCAL');
 frame.simMinute=4903;
 assert.equal(planVisitorPeerContact(world,layout,()=>true),null,
   'departure is processed before peers at the same minute');
 actor.localGoal={x:60,y:39};
 frame.simMinute=4832;
 frame.externalVisitors[0]={...visit,status:'WALKING_IN',metAt:null,arrivesAt:4830,tile:{x:76,y:39}};
 assert.equal(planVisitorPeerContact(world,layout,p=>p.localGoal===null),null,
   'another resident cannot interrupt their route for a guest still walking in');
});

test('a ready peer encounter takes precedence over a more curious resident still far away',()=>{
 const host={id:'lea',localTile:{x:68,y:38}};
 const nearby={id:'mia',localTile:{x:69,y:39},localGoal:null};
 const distant={id:'emil',localTile:{x:62,y:39},localGoal:null};
 const visit={id:'visit-tessa-4800',contactId:'tessa',inviterId:'lea',answer:'ACCEPTED',
   status:'MET',metAt:4845,tile:{x:68,y:39}};
 const frame={simMinute:4846,residents:[distant,nearby,host],externalVisitors:[visit]};
 const world={frame:()=>frame,careState:()=>({}),npc:id=>({personality:()=>({
   traits:{curiosity:id==='emil'?9:5}})})};
 const layout={width:80,height:45,obstacles:[],doors:[],structures:[],careRooms:[]};
 const plan=planVisitorPeerContact(world,layout,()=>true);
 assert.equal(plan?.personId,'mia');
 assert.deepEqual(plan?.action,{type:'EXTERNAL_VISIT_MEET',visitId:visit.id});
 const withoutBusyPeer=planVisitorPeerContact(world,layout,p=>p.id!=='mia');
 assert.equal(withoutBusyPeer?.personId,'emil');
 assert.equal(withoutBusyPeer?.action.type,'MOVE_LOCAL');
});

test('a resident cannot forge an outside meeting; verified proximity is persisted and replayed',
 {timeout:120000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-peer-encounter-'));
 const db=join(dir,'world.sqlite');let app=createSandboxServer({databaseFile:db,layoutRevision:'P07',seed:17});
 try{
  const meetingRequest=()=>({type:'EXTERNAL_VISIT_MEET',actorId:'nora',
    visitId:app.world.frame().externalVisitors[0].id});
  const invite=()=>app.world.npc('lea').submit({expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:'visitor-invite-tessa-peer-0001',
    action:{type:'EXTERNAL_VISIT_INVITE',actorId:'lea',contactId:'tessa'}});
  invite();
  assert.throws(()=>app.world.npc('nora').submit({expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:'visitor-meet-too-early-0001',action:meetingRequest()}),
    /VISITOR_MEETING_NOT_CONFIRMED/);
  app.world.npc('nora').submit({expectedVersion:app.world.frame().worldVersion,
    idempotencyKey:'visitor-test-approach-nora-0001',
    action:{type:'MOVE_LOCAL',actorId:'nora',x:69,y:39}});
  let reached=false;
  for(let i=0;i<150;i++){
   const frame=app.advance(1),visit=frame.externalVisitors[0];
   const actor=frame.residents.find(p=>p.id==='nora');
   if(!visit?.tile||!['WAITING','MET'].includes(visit.status)||!actor?.localTile||
      Math.abs(visit.tile.x-actor.localTile.x)+Math.abs(visit.tile.y-actor.localTile.y)>2)continue;
   app.world.npc('nora').submit({expectedVersion:frame.worldVersion,
     idempotencyKey:'visitor-meet-nora-tessa-0001',action:meetingRequest()});
   reached=true;break;
  }
  assert.equal(reached,true,'real navigated approach must reach speaking distance');
  const saved=app.world.frame(),visit=saved.externalVisitors[0];
  assert.ok(Number.isSafeInteger(visit.peerMeetings?.nora));
  const publicFeed=app.world.events({after:Math.max(0,saved.worldVersion-30),limit:100});
  assert.ok(publicFeed.items.some(e=>e.type==='ExternalVisitorPeerMetV1'&&e.personId==='nora'&&e.status==='MET'),
    'verified encounter must be visible in public world journal');
  assert.throws(()=>app.world.npc('nora').submit({expectedVersion:saved.worldVersion,
    idempotencyKey:'visitor-meet-nora-duplicate-0001',action:meetingRequest()}),
    /VISITOR_MEETING_NOT_CONFIRMED/);
  assert.ok(app.world.npc('nora').recall({query:'Tessa',limit:30})
    .some(row=>row.memory.topic==='alltag:besuch:tessa'));
  assert.equal(app.world.verify().version,saved.worldVersion);
  await app.stop();
  app=createSandboxServer({databaseFile:db,layoutRevision:'P07',seed:17});
  assert.deepEqual(app.world.frame().externalVisitors[0],visit);
  assert.equal(app.world.verify().version,saved.worldVersion);
 }finally{await app.stop();rmSync(dir,{recursive:true,force:true});}
});
