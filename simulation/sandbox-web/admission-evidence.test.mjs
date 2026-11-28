import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from './settlement-layout.mjs';
import {projectSettlementCapacity} from './settlement-capacity.mjs';
import {createSandboxServer} from './server.mjs';

test('P07 admission evidence uses two actual cycles and counts only recurring pay',()=>{
 const id='nora';
 const fixture={residentCount:1,simMinute:3000,layout:HOUSE_LAYOUT,
  household:{pricesCents:{bread:225,apple:120},balanceCents:10000,history:[{kind:'DELIVERED',minute:1600}]},
  livelihood:{payCents:2400,completed:[{completedAt:800,payCents:2400}]},
  water:{config:HOUSE_WATER_CONFIG,openedAt:120,catchment:{installedAt:400},history:[
   {kind:'DEPOSITED',minute:1000,quantity:10},{kind:'RECHARGED',minute:1560,quantity:60},
   {kind:'DEPOSITED',minute:2200,quantity:10},{kind:'RECHARGED',minute:3000,quantity:60}]},
  life:{residents:{nora:{}},hunger:{nora:72},history:[700,2400].map(minute=>({kind:'EAT',minute,actorId:id,food:'apple'})),
   supply:{history:[700,2400].map(minute=>({kind:'DELIVERED',minute,food:'apple',quantity:4}))}},
  garden:{records:[]},
  care:{waterRemaining:40,history:[{personId:id,kind:'SHOWER',result:'COMPLETED',minute:710},
   ...[710,2510].map(minute=>({personId:id,kind:'TOILET',result:'COMPLETED',minute}))]}};
 const first=projectSettlementCapacity(fixture).oneMoreResident;
 assert.equal(first.spaceForBed,true);
 assert.equal(first.admissionSupported,false);
 assert.equal(first.admissionPath.supplyStatus,'BLOCKED');
 assert.equal(first.admissionPath.status,'AVAILABLE');
 assert.equal(first.evidence.waterCycles,2);
 assert.deepEqual(first.evidence.residents.nora.meals,[1,1]);
 assert.deepEqual(first.evidence.blockers,['RECURRING_INCOME']);

 fixture.livelihood.recurring={day:2,archivedCompleted:5};
 fixture.livelihood.completed.push({completedAt:2200,payCents:2400});
 const funded=projectSettlementCapacity(fixture).oneMoreResident;
 assert.equal(funded.evidence.recurringIncomeCents,2400);
 assert.deepEqual(funded.evidence.blockers,[]);
 assert.equal(funded.admissionSupported,false);
 assert.equal(funded.admissionPath.supplyStatus,'EVIDENCED');
 assert.equal(funded.admissionPath.status,'AVAILABLE');
 assert.deepEqual(funded.admissionPath.blockers,[
  'VERIFIED_EXTERNAL_VISITOR','PHYSICAL_VISIT','MUTUAL_ADMISSION_CONSENT']);

 fixture.care.waterRemaining=4;
 fixture.care.history.pop();
 assert.deepEqual(projectSettlementCapacity(fixture).oneMoreResident.evidence.blockers,['WATER_IN_HOUSE','SANITATION']);

 fixture.life.archived={lastMinute:360};
 assert.equal(projectSettlementCapacity(fixture).oneMoreResident.evidence.phase,'MEASURING');
});

test('the P07 operator state exposes the free bed and pending supply evidence',async()=>{
 const app=createSandboxServer({port:0,layoutRevision:'P07'});
 try{
  const port=await app.start();
  const response=await fetch('http://127.0.0.1:'+port+'/api/state');
  assert.equal(response.status,200);
  const state=(await response.json()).world;
  assert.equal(state.settlementCapacity.oneMoreResident.spaceForBed,true);
  assert.equal(state.settlementCapacity.oneMoreResident.evidence.phase,'MEASURING');
  assert.equal(state.settlementCapacity.oneMoreResident.evidence.waterCycles,0);
  assert.ok(state.settlementCapacity.oneMoreResident.evidence.blockers.includes('WATER_CAPACITY'));
 }finally{await app.stop();}
});


test('admission readiness remains blocked when supply history is not yet measurable',()=>{
 const value=projectSettlementCapacity({residentCount:6,household:null,livelihood:null,water:null,care:null,
  layout:HOUSE_LAYOUT,life:null,garden:null,simMinute:480}).oneMoreResident;
 assert.equal(value.spaceForBed,true);
 assert.equal(value.evidence,null);
 assert.equal(value.admissionSupported,false);
 assert.equal(value.admissionPath.supplyStatus,'UNKNOWN');
 assert.ok(value.admissionPath.blockers.includes('PHYSICAL_VISIT'));
});


test('journaled courtyard visit updates only visit evidence, never admission authorization',()=>{
 const empty={residentCount:6,household:null,livelihood:null,water:null,care:null,
  layout:HOUSE_LAYOUT,life:null,garden:null,simMinute:600};
 const invited=projectSettlementCapacity({...empty,externalVisitors:[
  {contactId:'tessa',invitedAt:550,status:'INVITED',tile:null,leftAt:null}
 ]}).oneMoreResident.admissionPath;
 assert.deepEqual(invited.visitorEvidence,{knownVisitor:true,physicalVisit:false});
 assert.ok(invited.blockers.includes('PHYSICAL_VISIT'));
 assert.ok(!invited.blockers.includes('VERIFIED_EXTERNAL_VISITOR'));
 const arrived=projectSettlementCapacity({...empty,externalVisitors:[
  {contactId:'tessa',invitedAt:550,status:'WAITING',tile:{x:68,y:39},leftAt:null}
 ]}).oneMoreResident;
 assert.deepEqual(arrived.admissionPath.visitorEvidence,{knownVisitor:true,physicalVisit:true});
 assert.ok(!arrived.admissionPath.blockers.includes('PHYSICAL_VISIT'));
 assert.ok(arrived.admissionPath.blockers.includes('MUTUAL_ADMISSION_CONSENT'));
 assert.equal(arrived.admissionSupported,false);
 assert.equal(arrived.admissionPath.status,'AVAILABLE');
});

test('an actual housing offer temporarily excludes the room from *other* open capacity, without assigning any resident',()=>{
 const base={residentCount:6,household:null,livelihood:null,water:null,care:null,
  layout:HOUSE_LAYOUT,life:null,garden:null,simMinute:800,
  residencyProspects:[{status:'SUPPORTED'}]};
 const offer={prospectId:'prospect-visit-tessa-480',status:'HELD',expiresAt:2240,unit:{buildingId:'main-dwelling',roomId:'room-vacant'}};
 const held=projectSettlementCapacity({...base,housingOffers:[offer]}).oneMoreResident;
 assert.equal(held.spaceForBed,false);
 assert.equal(held.admissionPath.status,'ROOM_OFFERED');
 assert.equal(held.admissionPath.heldRooms[0].roomId,'room-vacant');
 assert.equal(held.admissionSupported,false);
 const expired=projectSettlementCapacity({...base,simMinute:2240,housingOffers:[offer]}).oneMoreResident;
 assert.equal(expired.spaceForBed,true);
 assert.equal(expired.admissionPath.heldRooms.length,0);
});
