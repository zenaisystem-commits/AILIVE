import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {HOUSE_LAYOUT as P06} from './house-layout.mjs';
import {HOUSE_LAYOUT as P07} from './settlement-layout.mjs';
import {chooseWorkDeskApproach,atWorkDesk,workDeskForLayout} from './livelihood-workstation.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {createSandboxServer} from './server.mjs';
import {prepareLivelihoodAction,applyLivelihoodEvent,validateLivelihood,livelihoodCompletionCount,WORK_DESK,COMMISSION_MINUTES,COMMISSION_PAY_CENTS} from '../dist/core/domain-livelihood.js';
import {validateHousehold} from '../dist/core/domain-household.js';
import {authorizeDomain} from '../dist/core/domain-v2.js';
const token='work-test-token-123456789';
const request=async(port,path,body)=>{
 const r=await fetch(`http://127.0.0.1:${port}${path}`,{method:body?'POST':'GET',
  headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{})});
 const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d.world??d;
};
const advance=async(port,minutes)=>{
 const before=await request(port,'/api/state');
 return request(port,'/api/advance',{minutes,expectedVersion:before.version});
};
for(const [revision,layout,travelMinutes] of [['P06',P06,30],['P07',P07,42]]){
 test(`verified paid work at the ${revision} workstation survives a journal reopen`,async()=>{
  const dir=mkdtempSync(join(tmpdir(),`alw-paid-work-${revision}-`));
  const databaseFile=join(dir,'world.sqlite');let app;
  try{
   app=createSandboxServer({databaseFile,port:0,token,layoutRevision:revision});
   const world=app.world,person='sarah';
   if(revision==='P07'){
    // Reproduce the competing errand from the two-day trial with a canonical
    // soap loan. Travel and the loan happen before the work dispatcher starts.
    const snapshot=world.frame();
    const target=findWaterStationApproach({snapshot,layout,personId:person,
     station:layout.cabinet.access,interaction:layout.cabinet});
    assert.ok(target);
    world.npc(person).submit({idempotencyKey:'livelihood-test-p07-cabinet-walk',expectedVersion:snapshot.worldVersion,
     action:{type:'MOVE_LOCAL',actorId:person,...target.tile}});
    for(let i=0;i<20&&world.frame().residents.find(r=>r.id===person).localGoal;i++){
     world.advance({idempotencyKey:'livelihood-test-p07-cabinet-travel-'+i,expectedVersion:world.frame().worldVersion,
      minutes:i===0?target.steps:1},{includeSnapshot:false});
    }
    world.npc(person).submit({idempotencyKey:'livelihood-test-p07-loan',expectedVersion:world.frame().worldVersion,
     action:{type:'PROPERTY_TAKE',actorId:person,itemId:'soap',quantity:1,receiptId:'prop-auto-livelihood-p07-loan'}});
   }
   const initial=world.frame();
   const approach=chooseWorkDeskApproach({snapshot:initial,layout,personId:person});
   assert.ok(approach?.steps>0,'A real path to a free station must exist');
   assert.notDeepEqual(approach.tile,{x:48,y:11},'the former fixed tile is not the workstation');
   world.npc(person).submit({idempotencyKey:`livelihood-test-accept-${person}`,
    expectedVersion:initial.worldVersion,action:{type:'LIVELIHOOD_ACCEPT',actorId:person}});
   const accepted=world.frame();
   world.npc(person).submit({idempotencyKey:`livelihood-test-walk-${person}`,
    expectedVersion:accepted.worldVersion,action:{type:'MOVE_LOCAL',actorId:person,...approach.tile}});
   // The SDK's canonical navigation physically executes the journey, without
   // a forced location edit or an operator-created work receipt.
   world.advance({idempotencyKey:`livelihood-test-travel-${revision}`,
    expectedVersion:world.frame().worldVersion,minutes:revision==='P07'?Math.max(travelMinutes,approach.steps+2):travelMinutes},
    {includeSnapshot:false});
   assert.ok(atWorkDesk(layout,world.frame().residents.find(r=>r.id===person)),
    'the resident must physically arrive before credit');
   const port=await app.start();
   await advance(port,40); // the actual host dispatcher confirms attendance
   const completed=world.livelihoodState().completed;
   assert.equal(completed.length,1,'an autonomous 25-minute work session must finish');
   assert.equal(completed[0].creditedMinutes,COMMISSION_MINUTES);
   assert.equal(completed[0].payCents,COMMISSION_PAY_CENTS);
   assert.equal(world.livelihoodState().earnedCents,COMMISSION_PAY_CENTS);
   assert.equal(world.householdState().balanceCents+world.householdState().reservedCents+
    world.householdState().spentCents,60000+COMMISSION_PAY_CENTS);
   const before=world.verify();
   await app.stop();app=null;
   app=createSandboxServer({databaseFile,port:0,token});
   assert.equal(app.world.livelihoodState().completed.length,1);
   assert.equal(app.world.livelihoodState().earnedCents,COMMISSION_PAY_CENTS);
   assert.deepEqual(app.world.verify(),before,'journal replay must match after cold reopen');
  }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
 });
}

test('P07 cognition offers and validates work at the actual shared desk',async()=>{
 const app=createSandboxServer({port:0,token,layoutRevision:'P07'});
 try{
  const port=await app.start();
  const world=app.world;
  world.npc('lea').submit({idempotencyKey:'livelihood-test-p07-purchase',
   expectedVersion:world.frame().worldVersion,
   action:{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'apple',quantity:12}});
  const {choices}=await request(port,'/api/cognition/choices');
  const work=choices.find(choice=>choice.kind==='WORK');
  assert.ok(work,'A reachable P07 workstation must appear in the model choices');
  const intent=await request(port,'/api/cognition/intent',{intent:{
   personId:work.personId,kind:'WORK',traceId:'p07-work-choice-test'}});
  assert.equal(intent.accepted,true,intent.reason);
 }finally{await app.stop();}
});

test('workstation access is layout-specific and rejects fake/unreachable attendance',()=>{
 assert.deepEqual(workDeskForLayout(P06),{x:57,y:11,w:1,h:2});
 assert.deepEqual(workDeskForLayout(P07),{x:72,y:7,w:1,h:2});
 assert.throws(()=>workDeskForLayout({...P07,furniture:[]}),/LIVELIHOOD_LAYOUT_DESK_MISMATCH/);
 assert.equal(atWorkDesk(P07,{contextId:'work',localTile:{x:48,y:11},localGoal:null,transit:null}),false);
 assert.equal(atWorkDesk(P07,{contextId:'work',localTile:{x:71,y:9},localGoal:null,transit:null}),true);
 assert.equal(atWorkDesk(P07,{contextId:'cafe',localTile:{x:71,y:9},localGoal:null,transit:null}),false);
});

test('finite offers, authorizations and the physical attendance gate reject phantom pay',()=>{
 const state={version:15,simMinute:480,people:{tim:{id:'tim',contextId:'work',kind:'NPC'}},
  scheduler:{agents:{tim:{transit:null}}},localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{x:10,y:37}}},positions:{tim:{tile:{...WORK_DESK},goal:null}}},
  life:{schemaVersion:2},household:{schemaVersion:1,currency:'EUR',openingBudgetCents:60000,balanceCents:60000,reservedCents:0,spentCents:0,
   pricesCents:{bread:225,apple:120},marketOpening:{bread:96,apple:96},marketAvailable:{bread:96,apple:96},
   marketReserved:{bread:0,apple:0},delivered:{bread:0,apple:0},pending:null,history:[]}};
 assert.throws(()=>authorizeDomain(state,{type:'LIVELIHOOD_ACCEPT',actorId:'tim'},'system'),e=>e.code==='POLICY_DENIED');
 let e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_OPEN',actorId:'world'});
 applyLivelihoodEvent(state,e.type,e.payload);validateLivelihood(state);validateHousehold(state);
 e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_ACCEPT',actorId:'tim'});
 applyLivelihoodEvent(state,e.type,e.payload);validateLivelihood(state);
 assert.throws(()=>prepareLivelihoodAction(state,{type:'LIVELIHOOD_OBSERVE',actorId:'world'}),/LIVELIHOOD_DUPLICATE_MINUTE/);
 state.simMinute++;state.localSpace.positions.tim.tile={x:1,y:1};
 assert.throws(()=>prepareLivelihoodAction(state,{type:'LIVELIHOOD_OBSERVE',actorId:'world'}),/LIVELIHOOD_NOT_AT_DESK/);
 assert.equal(state.household.balanceCents,60000);
 state.localSpace.positions.tim.tile={...WORK_DESK};
 for(let i=0;i<COMMISSION_MINUTES;i++){
  if(i>0)state.simMinute++;
  e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_OBSERVE',actorId:'world'});
  applyLivelihoodEvent(state,e.type,e.payload);validateLivelihood(state);validateHousehold(state);
 }
 assert.equal(state.livelihood.earnedCents,COMMISSION_PAY_CENTS);
 assert.equal(state.household.balanceCents,60000+COMMISSION_PAY_CENTS);
 assert.equal(state.livelihood.availableOffers,5);
 assert.throws(()=>prepareLivelihoodAction(state,{type:'LIVELIHOOD_ACCEPT',actorId:'tim'}),/LIVELIHOOD_CANNOT_ACCEPT/,
  'A resident cannot take the next paid contract immediately after finishing');
});

test('cancelled contract restores limited offer and never pays unverified work',()=>{
 const state={version:10,simMinute:480,people:{mia:{id:'mia',contextId:'work',kind:'NPC'}},
  scheduler:{agents:{mia:{transit:null}}},localSpace:{config:{schemaVersion:9},positions:{mia:{tile:{x:1,y:1},goal:null}}},
  household:{balanceCents:60000}};
 let e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_OPEN',actorId:'world'});
 applyLivelihoodEvent(state,e.type,e.payload);
 e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_ACCEPT',actorId:'mia'});
 applyLivelihoodEvent(state,e.type,e.payload);
 state.simMinute+=90;
 assert.throws(()=>prepareLivelihoodAction(state,{type:'LIVELIHOOD_OBSERVE',actorId:'world'}),/LIVELIHOOD_NOT_AT_DESK/);
 e=prepareLivelihoodAction(state,{type:'LIVELIHOOD_CANCEL',actorId:'world'});
 applyLivelihoodEvent(state,e.type,e.payload);
 validateLivelihood(state);
 assert.equal(state.livelihood.availableOffers,6);
 assert.equal(state.livelihood.earnedCents,0);
 assert.equal(state.household.balanceCents,60000);
});

test('renewed commissions stay at one offer per day and pay only verified work',()=>{
 const actorId='sarah';
 const s={version:0,simMinute:0,people:{sarah:{contextId:'work',kind:'NPC'}},
  scheduler:{agents:{sarah:{transit:null}}},localSpace:{config:{schemaVersion:9,houseProfile:{layoutRevision:P07.revision}},
  positions:{sarah:{contextId:'work',tile:{x:71,y:9},goal:null}}},household:{balanceCents:60000}};
 const act=(type,actorId='world')=>{
  const e=prepareLivelihoodAction(s,{type,actorId});
  applyLivelihoodEvent(s,e.type,e.payload);s.version++;
  validateLivelihood(s);
  return e;
 };
 const finish=()=>{
  act('LIVELIHOOD_ACCEPT',actorId);
  for(let i=0;i<COMMISSION_MINUTES;i++){s.simMinute++;act('LIVELIHOOD_OBSERVE_V2');}
 };
 act('LIVELIHOOD_OPEN');
 assert.throws(()=>act('LIVELIHOOD_RENEW'),/LIVELIHOOD_RENEWAL_NOT_DUE/);
 for(let i=0;i<6;i++){s.simMinute=i*180;finish();}
 assert.equal(s.livelihood.availableOffers,0);
 s.simMinute=1440;
 assert.equal(act('LIVELIHOOD_RENEW').type,'LivelihoodOffersRenewedV1');
 assert.throws(()=>act('LIVELIHOOD_RENEW'),/LIVELIHOOD_RENEWAL_NOT_DUE/);
 act('LIVELIHOOD_ACCEPT',actorId);
 const expired=s.livelihood.active.id;
 s.simMinute=2880;
 assert.throws(()=>act('LIVELIHOOD_OBSERVE_V2'),/LIVELIHOOD_COMMISSION_EXPIRED/);
 assert.equal(act('LIVELIHOOD_RENEW').payload.expiredCommissionId,expired);
 assert.equal(s.livelihood.active,null);
 assert.equal(s.household.balanceCents,60000+6*COMMISSION_PAY_CENTS);
 s.simMinute=4320-10;
 assert.throws(()=>act('LIVELIHOOD_ACCEPT',actorId),/LIVELIHOOD_CANNOT_ACCEPT/);
 // Wrapping over multiple days neither saves missed offers nor drops income.
 for(let day=4;day<=10;day++){
  s.simMinute=day*1440;
  act('LIVELIHOOD_RENEW');
  assert.equal(s.livelihood.availableOffers,1);
  finish();
  assert.equal(s.livelihood.availableOffers,0);
 }
 assert.equal(s.livelihood.completed.length,12);
 assert.equal(s.livelihood.recurring.archivedCompleted,1);
 assert.equal(livelihoodCompletionCount(s.livelihood),13);
 assert.equal(s.household.balanceCents,60000+13*COMMISSION_PAY_CENTS);
});

test('V2 work credits require the saved layout access while V1 remains replay-compatible',()=>{
 const s={version:11,simMinute:480,people:{sarah:{id:'sarah',contextId:'work',kind:'NPC'}},
  scheduler:{agents:{sarah:{transit:null}}},localSpace:{config:{schemaVersion:9,houseProfile:{layoutRevision:P07.revision}},
  positions:{sarah:{contextId:'work',tile:{x:48,y:11},goal:null}}},household:{balanceCents:60000}};
 let ev=prepareLivelihoodAction(s,{type:'LIVELIHOOD_OPEN',actorId:'world'});applyLivelihoodEvent(s,ev.type,ev.payload);
 ev=prepareLivelihoodAction(s,{type:'LIVELIHOOD_ACCEPT',actorId:'sarah'});applyLivelihoodEvent(s,ev.type,ev.payload);
 s.simMinute++;
 assert.throws(()=>prepareLivelihoodAction(s,{type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'}),/LIVELIHOOD_NOT_AT_DESK/);
 ev=prepareLivelihoodAction(s,{type:'LIVELIHOOD_OBSERVE',actorId:'world'});
 assert.equal(ev.type,'LivelihoodMinuteConfirmedV1','the historical receipt semantics must not change');
 s.localSpace.positions.sarah.tile={x:71,y:9};
 ev=prepareLivelihoodAction(s,{type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'});
 assert.equal(ev.type,'LivelihoodMinuteConfirmedV2');
 s.people.sarah.contextId='cafe';
 assert.throws(()=>prepareLivelihoodAction(s,{type:'LIVELIHOOD_OBSERVE_V2',actorId:'world'}),/LIVELIHOOD_NOT_AT_DESK/);
});
