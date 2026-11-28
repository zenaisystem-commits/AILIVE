import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {projectSocialExperience} from './social-experience-evidence.mjs';
import {chooseFoodHelper,dispatchFoodAid,projectFoodAid} from './food-aid-policy.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {createFoodAidPort,createFoodSoftSubmit} from './operational-world-ports.mjs';
import {applyLifeEvent,newLifeResident,prepareLifeAction} from '../dist/core/domain-life.js';

// A voluntary meeting is not a deterministic deadline. Test delayed delivery
// independently, and validate every actual aid outcome if one occurs. The
// controlled encounter below is the mandatory positive transfer/memory test.
test('P07 offline: delayed delivery respects reservation, deadline and cold replay',{timeout:180000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-delivery-delay-'));
 const start=()=>createSandboxServer({port:0,seed:17,databaseFile:join(dir,'world.sqlite'),
  layoutRevision:'P07',scenarioId:'delivery_delay',verificationRun:true});
 let app;
 try{
  app=start();
  let port=await app.start();
  const advance=async minutes=>{
   const result=await fetch(`http://127.0.0.1:${port}/api/advance`,{method:'POST',
    headers:{Authorization:`Bearer ${app.token}`,'Content-Type':'application/json',Connection:'close'},
    body:JSON.stringify({minutes,expectedVersion:app.world.frame().worldVersion})});
   const body=await result.json();
   assert.equal(result.status,200,JSON.stringify(body));
   return body.world;
  };
  await advance(60);
  const before=await advance(60);
  const delay=before.household.deliveryDelay;
  const order=before.household.pending;
  assert.equal(before.scenario.id,'delivery_delay');
  assert.equal(order.id,delay.orderId);
  assert.equal(delay.deliverAfter,order.deliverAt+60);
  assert.equal(before.household.reservedCents,order.amountCents);
  assert.equal(before.household.delivered[order.food],0);
  const earlyProof=app.world.verify();
  assert.throws(()=>app.world.householdControl({idempotencyKey:'household-control-early-test',
   expectedVersion:before.version,action:{type:'HOUSEHOLD_DELIVER'}}),e=>e.code==='HOUSEHOLD_DELIVERY_NOT_DUE');
  assert.deepEqual(app.world.verify(),earlyProof);
  const preDelivery=await advance(delay.deliverAfter-before.simMinute-1);
  assert.equal(preDelivery.simMinute,delay.deliverAfter-1);
  assert.equal(preDelivery.household.pending.id,order.id);
  assert.equal(preDelivery.household.reservedCents,order.amountCents);
  assert.equal(preDelivery.household.delivered[order.food],0);
  const life=app.world.lifeState();
  const meals=projectFoodAid(life).filter(item=>item.mealId);
  for(const aid of meals){
   const transfer=life.history.find(e=>e.id===aid.transferId);
   const meal=life.history.find(e=>e.id===aid.mealId);
   assert.equal(transfer?.kind,'ACCEPT');assert.equal(transfer.otherId,aid.helperId);
   assert.equal(meal?.kind,'EAT');assert.equal(meal.actorId,aid.requesterId);
   assert.ok(aid.minute>=order.deliverAt&&aid.minute<delay.deliverAfter);
  }
  console.log(`autonomous food aid meals before delivery: ${meals.length} (observation, not a required encounter)`);
  const proof=app.world.verify();
  await app.stop();
  app=start();port=await app.start();
  assert.deepEqual(app.world.verify(),proof);
  const arrived=await advance(1);
  assert.equal(arrived.simMinute,delay.deliverAfter);
  const deliveries=arrived.household.history.filter(e=>e.id===order.id&&e.kind==='DELIVERED');
  assert.equal(deliveries.length,1);assert.equal(deliveries[0].minute,delay.deliverAfter);
  assert.equal(arrived.household.delivered[order.food],order.quantity);
  assert.ok(app.world.verify().stateHash);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});

test('a nearby helper may decline and cannot answer twice or transfer anything by declining',()=>{
 const state={version:99,simMinute:600,people:{nora:{kind:'NPC',contextId:'cafe'},lea:{kind:'NPC',contextId:'cafe'}},
  localSpace:{positions:{nora:{tile:{x:38,y:5}},lea:{tile:{x:39,y:5}}}},scheduler:{agents:{}},
  household:{pending:{id:'order-1'},deliveryDelay:{orderId:'order-1',deliverAfter:631}},
  life:{residents:{nora:newLifeResident('nora',600),lea:newLifeResident('lea',600)},offers:{},history:[]}};
 const ask={type:'LIFE_AID_REQUEST',actorId:'nora',helperId:'lea',food:'apple'};
 const apply=action=>{
  const event=prepareLifeAction(state,action);
  applyLifeEvent(state,event.type,event.payload);
  return event.payload.entry;
 };
 const request=apply(ask);
 const answer={type:'LIFE_AID_ANSWER',actorId:'lea',requestId:request.id,response:'DECLINE'};
 assert.throws(()=>prepareLifeAction(state,{...answer,response:'OFFER'}),e=>e.code==='LIFE_NOT_OWNED');
 assert.throws(()=>prepareLifeAction(state,{...answer,actorId:'nora'}),e=>e.code==='LIFE_AID_REQUEST_NOT_OPEN');
 assert.equal(apply(answer).kind,'AID_REFUSED');
 assert.throws(()=>prepareLifeAction(state,answer),e=>e.code==='LIFE_AID_REQUEST_NOT_OPEN');
 assert.deepEqual(state.life.offers,{});
 assert.deepEqual(state.life.residents.nora.inventory,{bread:0,apple:0});
});

// Separate controlled encounter from the autonomous timing acceptance above.
// Real P07 movement, food transactions, actor decisions, port and SQLite;
// only background wandering is extended to hold the encounter stable.
test('delayed food aid at a controlled real encounter completes and cold-replays',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-delay-encounter-')),databaseFile=join(dir,'world.sqlite');
 const seed=makeHouseSeed(17,'delivery_delay',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;
 let core,w,n=0;
 const cmd=(prefix='qa11-aid-')=>({expectedVersion:w.frame().worldVersion,idempotencyKey:`${prefix}verified-${++n}`});
 const submit=(id,action)=>w.npc(id).submit({...cmd(),action:{actorId:id,...action}});
 const advance=minutes=>w.advance({...cmd(),minutes},{includeSnapshot:false});
 try{
  core=createLivingCore({databaseFile});w=core.createWorld(seed);w.openLife(cmd('life-open-'));w.householdControl({...cmd('household-control-'),action:{type:'HOUSEHOLD_OPEN'}});
  submit('lea',{type:'MOVE_LOCAL',x:38,y:5});advance(70);submit('mia',{type:'MOVE_LOCAL',x:39,y:5});advance(70);
  for(const id of ['lea','mia'])assert.equal(w.frame().residents.find(p=>p.id===id).localGoal,null);
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-qa11-helper-bread'});submit('lea',{type:'LIFE_EAT',food:'bread',receiptId:'food-qa11-helper-eat'});submit('lea',{type:'LIFE_TAKE',food:'apple',receiptId:'food-qa11-helper-apple'});
  submit('lea',{type:'HOUSEHOLD_ORDER',food:'apple',quantity:12});w.householdControl({...cmd('household-control-'),action:{type:'HOUSEHOLD_DELAY_DELIVERY'}});advance(90);
  const h=w.householdState();assert.ok(w.frame().simMinute>=h.pending.deliverAt&&w.frame().simMinute<h.deliveryDelay.deliverAfter);
  const port=createFoodAidPort(w);dispatchFoodAid(port,createFoodSoftSubmit(port));
  const life=w.lifeState(),aid=projectFoodAid(life).find(e=>e.mealId);assert.ok(aid);assert.equal(aid.helperId,'lea');assert.equal(aid.requesterId,'mia');
  assert.equal(life.history.find(e=>e.id===aid.transferId)?.kind,'ACCEPT');assert.equal(life.history.find(e=>e.id===aid.mealId)?.kind,'EAT');assert.ok(life.hunger.mia<78);assert.equal(life.consumed.apple,1);
  const memory=w.npc('mia').recall({limit:32}).find(({memory})=>memory.topic==='alltag:essenshilfe:lea')?.memory;assert.ok(memory?.sourceEventId);assert.ok(memory.evidenceIds.includes(memory.sourceEventId));
  const readSocial=id=>{const f=w.frame();return projectSocialExperience({npc:w.npc(id),personId:id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
  const ownSocial=readSocial(aid.requesterId),ownAid=ownSocial.episodes.find(e=>e.sourceEventId===memory.sourceEventId);
  assert.equal(ownAid?.domain,'FOOD_AID');assert.equal(ownAid.partnerId,aid.helperId);assert.equal(ownAid.outcome,'RECEIVED');
  assert.ok(!readSocial(aid.helperId).episodes.some(e=>e.sourceEventId===memory.sourceEventId),'helper does not inherit recipient memory');
  const requester={id:aid.requesterId},neighbors=[{id:'jonas'},{id:aid.helperId}];
  assert.equal(chooseFoodHelper(requester,neighbors,[]).id,'jonas');
  assert.equal(chooseFoodHelper(requester,neighbors,life.history).id,aid.helperId);
  const proof=w.verify();core.close();core=createLivingCore({databaseFile});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(w.verify(),proof);
  assert.deepEqual(w.npc('mia').recall({limit:32}).find(({memory})=>memory.topic==='alltag:essenshilfe:lea')?.memory,memory);
  assert.deepEqual(readSocial(aid.requesterId),ownSocial);
  const reopenedPort=createFoodAidPort(w);dispatchFoodAid(reopenedPort,createFoodSoftSubmit(reopenedPort));assert.deepEqual(w.verify(),proof);
 }finally{core?.close();rmSync(dir,{recursive:true,force:true});}
});
