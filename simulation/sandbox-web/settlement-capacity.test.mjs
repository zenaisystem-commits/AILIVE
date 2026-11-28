import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSandboxServer} from './server.mjs';
import {prepareWaterAction,WATER_CATCHMENT_DELIVERY_MINUTES,WATER_CATCHMENT_PRICE_CENTS,WATER_CATCHMENT_WORK_MINUTES} from '../dist/core/domain-water.js';

test('P07 approves and installs a paid water catchment through the running world and reopens with the same ledger',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-catchment-'));
 const options={databaseFile:join(dir,'world.sqlite'),port:0,token:'p07-water-catchment-test',layoutRevision:'P07'};
 let app,sequence=0;
 try{
  app=createSandboxServer(options);
  const world=app.world,port=await app.start(),version=()=>world.frame().worldVersion;
  const send=async(path,body)=>{
   const response=await fetch(`http://127.0.0.1:${port}${path}`,{method:body?'POST':'GET',
    headers:{authorization:`Bearer ${options.token}`,'content-type':'application/json',connection:'close'},
    ...(body?{body:JSON.stringify(body)}:{})});
   const data=await response.json();
   assert.equal(response.status,200,`${path}: ${JSON.stringify(data)}`);
   return data;
  };
  const advance=minutes=>send('/api/advance',{minutes,expectedVersion:version()});
  const decide=(actorId,decision,proposalId)=>send('/api/settlement/water-catchment',{
   actorId,decision,proposalId,expectedVersion:version(),idempotencyKey:`water-project-test-case-${++sequence}`});
  const setupAdvance=(minutes,label)=>world.advance({minutes,expectedVersion:version(),idempotencyKey:`test-catchment-prep-${label}`},{includeSnapshot:false});
  const initial=(await send('/api/state')).world;
  assert.equal(initial.settlementCapacity.utilityWater.dailyDemand,42);
  assert.equal(initial.settlementCapacity.utilityWater.renewableLimit,20);
  assert.equal(initial.settlementCapacity.food.minimumDailyBasket.cents,1650);
  const rejected=(await decide('nora','PROPOSE')).world.waterCatchment.proposal;
  await decide('nora','NO',rejected.id);
  assert.equal((await send('/api/state')).world.waterCatchment.state,'REJECTED');
  const proposed=(await decide('nora','PROPOSE')).world.waterCatchment.proposal;
  assert.throws(()=>world.npc('nora').submit({idempotencyKey:'water-project-premature-order',expectedVersion:version(),
   action:{type:'WATER_CATCHMENT_ORDER',actorId:'nora',proposalId:proposed.id}}),/WATER_CATCHMENT_ORDER_UNAVAILABLE/);
  for(const residentId of proposed.electorate)await decide(residentId,'YES',proposed.id);
  await advance(1);
  const ordered=world.waterState().catchment;
  assert.equal(ordered.costCents,WATER_CATCHMENT_PRICE_CENTS);
  assert.equal(ordered.deliveredAt,null);
  assert.throws(()=>world.waterControl({idempotencyKey:'water-control-too-early',expectedVersion:version(),
   action:{type:'WATER_CATCHMENT_DELIVER'}}),/WATER_CATCHMENT_DELIVERY_NOT_DUE/);
  setupAdvance(60,'one');
  setupAdvance(WATER_CATCHMENT_DELIVERY_MINUTES-61,'two');
  const resourceBeforeDelivery=world.waterState().waterAvailable;
  await advance(1);
  assert.equal(world.waterState().catchment.deliveredAt,ordered.orderedAt+WATER_CATCHMENT_DELIVERY_MINUTES);
  assert.equal(world.waterState().waterAvailable,resourceBeforeDelivery);
  const remote=world.frame().residents.find(r=>r.localTile&&r.contextId!=='park');
  assert.ok(remote);
  assert.throws(()=>world.npc(remote.id).submit({idempotencyKey:'water-project-remote-work',expectedVersion:version(),
   action:{type:'WATER_CATCHMENT_WORK',actorId:remote.id}}),/WATER_CATCHMENT_WORK_UNAVAILABLE/);
  for(let i=0;i<5&&world.waterState().catchment.installedAt===null;i++)await advance(20);
  const water=world.waterState(),house=world.householdState(),work=world.livelihoodState();
  assert.ok(water.catchment.installedAt!==null,JSON.stringify(water.catchment));
  assert.equal(water.catchment.workedMinutes,WATER_CATCHMENT_WORK_MINUTES);
  assert.ok(world.npc(water.catchment.lastWorkerId).recall({limit:20}).some(({memory})=>memory.topic==='alltag:wasser:regenwasserzulauf'));
  assert.equal(house.balanceCents+house.reservedCents+house.spentCents+water.catchment.costCents,house.openingBudgetCents+work.earnedCents);
  assert.equal(water.balance.opening+water.balance.recharged,water.balance.used+water.balance.current);
  const completed=(await send('/api/settlement/development')).development;
  assert.equal(completed.waterCatchment.state,'INSTALLED');
  assert.equal(completed.capacity.utilityWater.renewableLimit,60);
  assert.equal(completed.capacity.oneMoreResident.admissionSupported,false);
  const nextRefill=prepareWaterAction({version:version(),simMinute:water.rechargeAt+1440,water},
   {type:'WATER_RECHARGE',actorId:'world'});
  assert.equal(nextRefill.payload.entry.quantity,60);
  const verification=world.verify();
  await app.stop();app=createSandboxServer(options);
  assert.deepEqual(app.world.waterState().catchment,water.catchment);
  assert.deepEqual(app.world.verify(),verification);
 }finally{if(app)await app.stop();rmSync(dir,{recursive:true,force:true});}
});
