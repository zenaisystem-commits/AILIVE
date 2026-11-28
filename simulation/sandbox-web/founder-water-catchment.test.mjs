import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT,HOUSE_WATER_CONFIG} from './settlement-layout.mjs';
import {createCatchmentPort} from './operational-world-ports.mjs';
import {dispatchWaterCatchment} from './house-supply-policy.mjs';
import {WATER_CATCHMENT_SUMMARY,waterFlow} from '../dist/core/domain-water.js';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {findFoodApproach} from './food-approach.mjs';
import {canStartElective} from './resident-task-arbiter.mjs';

for(const version of [1,2])test(`V${version}: approved catchment, founder mandate, delivery, physical work, real recharge and cold replay`,{timeout:120000},()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-founder-water-')),databaseFile=join(dir,'world.sqlite');
 const seed={...makeHouseSeed(41,'everyday',4,3,'P07'),founderAuthorityVersion:version};seed.localSpace.autonomy.intervalMinutes=1440;
 let core=createLivingCore({databaseFile}),w=core.createWorld(seed),seq=0;
 const req=prefix=>({idempotencyKey:`${prefix}-founder-water-${++seq}`,expectedVersion:w.frame().worldVersion});
 const npc=(actorId,action)=>w.npc(actorId).submit({...req('npc'),action:{...action,actorId}});
 const control=(type,fields={})=>w.waterControl({...req('water-control'),action:{type,...fields}});
 const advance=minutes=>{while(minutes>0){const n=Math.min(60,minutes);w.advance({...req('advance'),minutes:n},{includeSnapshot:false});minutes-=n;}};
 const dispatch=()=>dispatchWaterCatchment(createCatchmentPort(w),HOUSE_LAYOUT);
 try{
  w.openCare(req('house-care'));w.openProperty(req('property-open'));w.openLife(req('life-open'));
  w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});
  control('WATER_OPEN',{config:HOUSE_WATER_CONFIG});
  const proposalId='founder-water-catchment';npc('nora',{type:'COMMUNITY_PROPOSE',proposalId,areaId:'courtyard-commons',summary:WATER_CATCHMENT_SUMMARY});
  dispatch();assert.deepEqual(w.founderAuthorityState().mandates,{});assert.equal(w.waterState().catchment,undefined);
  for(const id of w.communityConsentState().proposals[proposalId].electorate)npc(id,{type:'COMMUNITY_VOTE',proposalId,vote:'YES'});
  assert.throws(()=>npc('nora',{type:'WATER_CATCHMENT_ORDER',proposalId}),{code:'FOUNDER_MANDATE_REQUIRED'});
  dispatch();const signers=Object.keys(w.founderAuthorityState().mandates);assert.equal(signers.length,1);assert.equal(w.waterState().catchment,undefined);
  dispatch();let project=w.waterState().catchment;assert.ok(project);assert.equal(w.householdState().balanceCents,51000);assert.equal(project.deliveredAt,null);
  assert.throws(()=>control('WATER_CATCHMENT_DELIVER'),{code:'WATER_CATCHMENT_DELIVERY_NOT_DUE'});
  // Prepare a willing worker with ordinary food, movement and time, not state edits.
  const worker='tim';
  const go=(station,isFood=false)=>{
   const approach=(isFood?findFoodApproach:findWaterStationApproach)({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:worker,...(isFood?{fridge:station}:{station})});assert.ok(approach);
   if(approach.steps){npc(worker,{type:'MOVE_LOCAL',...(approach.target??approach.tile)});for(let i=0;i<120&&w.frame().residents.find(r=>r.id===worker).localGoal;i++)advance(1);}
   assert.equal(w.frame().residents.find(r=>r.id===worker).localGoal,null);
  };
  go(w.lifeState().fridge,true);
  for(let i=0;i<4&&w.lifeState().hunger[worker]>=35;i++){npc(worker,{type:'LIFE_TAKE',food:'bread',receiptId:`food-catchment-take-${++seq}`});npc(worker,{type:'LIFE_EAT',food:'bread',receiptId:`food-catchment-eat-${++seq}`});}
  go(HOUSE_WATER_CONFIG.well);
  advance(Math.max(0,project.orderedAt+90-w.frame().simMinute));dispatch();project=w.waterState().catchment;assert.ok(project.deliveredAt>=project.orderedAt+90);
  assert.equal(w.waterState().waterAvailable,60);assert.deepEqual(waterFlow(w.waterState()),{rechargePerDay:20,maxExtractionPerDay:40});
  for(let i=0;i<160&&w.waterState().catchment.installedAt===null;i++){advance(1);dispatch();}
  project=w.waterState().catchment;assert.ok(project.installedAt!==null,JSON.stringify({project,residents:w.frame().residents.map(r=>({id:r.id,activity:r.activity,goal:r.localGoal,tile:r.localTile,hunger:w.lifeState().hunger[r.id],care:w.careState().needs[r.id],eligible:canStartElective(w,r)}))}));
  assert.equal(project.workedMinutes,12);assert.deepEqual(waterFlow(w.waterState()),{rechargePerDay:60,maxExtractionPerDay:60});
  assert.equal(w.waterState().waterAvailable,60);assert.equal(w.householdState().balanceCents,51000);
  // Advance the existing clock, not a synthetic state. No other host jobs run
  // during this controlled interval; the actual recharge goes into SQLite.
  advance(w.waterState().rechargeAt+1440-w.frame().simMinute);control('WATER_RECHARGE');
  assert.equal(w.waterState().waterAvailable,120);assert.equal(w.waterState().recharged,60);
  assert.throws(()=>control('WATER_RECHARGE'),{code:'WATER_NOT_DUE'});
  const before=w.verify();core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed);assert.deepEqual(w.verify(),before);
  assert.equal(w.waterState().waterAvailable,120);assert.equal(w.waterState().catchment.workedMinutes,12);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});

test('approved project waits for consenting willing founders; a different founder mandate does not grant authority',()=>{
 const actions=[],f={founderIds:['lea','tim'],mandates:{tim:{PROCUREMENT:600}}};
 const residents=['lea','tim','newcomer'].map(id=>({id,activity:'WAIT',localTile:{x:1,y:1}}));
 const care={needs:{}},life={hunger:{lea:80}},water={simMinute:480};let balance=60000;
 const proposal={id:'water-test',summary:WATER_CATCHMENT_SUMMARY,status:'APPROVED',proposerId:'newcomer',electorate:['lea','newcomer'],votes:{lea:'YES',newcomer:'YES'}};
 const w={waterState:()=>water,frame:()=>({worldVersion:4,simMinute:480,residents}),founderAuthorityState:()=>f,communityConsentState:()=>({proposals:{test:proposal}}),householdState:()=>({balanceCents:balance}),careState:()=>care,lifeState:()=>life,gardenState:()=>null,livelihoodState:()=>null,npc:id=>({personality:()=>({traits:{initiative:8,persistence:8,quietPreference:2}}),submit:c=>actions.push(c.action)})};
 dispatchWaterCatchment(w,HOUSE_LAYOUT);assert.deepEqual(actions,[]);
 life.hunger.lea=20;balance=17999;dispatchWaterCatchment(w,HOUSE_LAYOUT);assert.deepEqual(actions,[]);
 balance=18000;dispatchWaterCatchment(w,HOUSE_LAYOUT);assert.deepEqual(actions,[{actorId:'lea',type:'FOUNDER_MANDATE_SET',scope:'PROCUREMENT',expiresAt:540}]);
 f.mandates.lea={PROCUREMENT:540};dispatchWaterCatchment(w,HOUSE_LAYOUT);assert.deepEqual(actions.at(-1),{actorId:'lea',type:'WATER_CATCHMENT_ORDER',proposalId:'water-test'});
 water.catchment={installedAt:null,lastWorkerId:'lea',lastWorkedAt:479};
 assert.equal(canStartElective(w,residents[0]),false);assert.equal(canStartElective(w,residents[0],{allowCatchmentWorker:true}),true);
 life.hunger.lea=90;assert.equal(canStartElective(w,residents[0],{allowCatchmentWorker:true}),false);
 water.simMinute=481;life.hunger.lea=20;assert.equal(canStartElective(w,residents[0]),true);
});
