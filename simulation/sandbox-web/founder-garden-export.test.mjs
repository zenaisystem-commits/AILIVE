import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareGardenAction,applyGardenEvent,validateGarden,gardenExportIncome,gardenExportedUnits,GARDEN_CROPS,GARDEN_ARCHIVE_AT} from '../dist/core/domain-garden.js';
import {prepareHouseholdAction,applyHouseholdEvent,validateHousehold} from '../dist/core/domain-household.js';
import {authorizeDomain,initialDomainState,applyDomainEvent} from '../dist/core/domain-v2.js';
import {dispatchGardenExport} from './garden-policy.mjs';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {HOUSE_LAYOUT} from './settlement-layout.mjs';
import {findFoodApproach} from './food-approach.mjs';
import {findWaterStationApproach} from './water-station-approach.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}];
const seed=()=>({...makeHouseSeed(17,'everyday',4,3,'P07'),founderAuthorityVersion:2});
function fixture(){
 const s={version:15,simMinute:480,people:{lea:{kind:'NPC',contextId:'park'},tim:{kind:'NPC',contextId:'cafe'}},scheduler:{agents:{lea:{transit:null},tim:{transit:null}}},localSpace:{config:{schemaVersion:9,houseProfile:{foodDepot:{}},blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:16,y:39},goal:null},tim:{tile:{x:25,y:5},goal:null}}},life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe',stock:{bread:8,apple:8}},residents:{lea:{hungerBase:30,atMinute:480,inventory:{bread:0,apple:0}},tim:{hungerBase:30,atMinute:480,inventory:{bread:0,apple:0}}},supply:{task:null,remaining:{bread:0,apple:0}}},founderAuthority:{ruleVersion:2,founderIds:['lea'],mandates:{}}};
 const h=prepareHouseholdAction(s,{type:'HOUSEHOLD_OPEN',actorId:'world'});applyHouseholdEvent(s,h.type,h.payload);
 const act=(type,extra={},actorId='lea')=>{const e=prepareGardenAction(s,{type,actorId,...extra});applyGardenEvent(s,e.type,e.payload);s.version++;validateGarden(s);validateHousehold(s);return e;};
 const time=n=>{s.simMinute=n;for(const p of Object.values(s.life.residents)){p.hungerBase=30;p.atMinute=n;}};
 const step=()=>act('GARDEN_STEP');
 const work=phase=>{step();while(s.garden.job?.phase===phase){time(s.simMinute+1);step();}};
 act('GARDEN_OPEN',{plots,trackProduce:true},'world');
 const kitchen=()=>{s.people.lea.contextId='cafe';s.localSpace.positions.lea.tile={x:25,y:5};};
 const field=()=>{s.people.lea.contextId='park';s.localSpace.positions.lea.tile={x:16,y:39};};
 const mandate=()=>{s.founderAuthority.mandates.lea={EXTERNAL_WORK:s.simMinute+60};};
 const crop=()=>{field();act('GARDEN_ASSIGN',{plotId:plots[0].id});work('PLANT');const p=s.garden.plots[0],c=GARDEN_CROPS[p.selectedCrop];time(p.plantedAt+c.tendDelay);act('GARDEN_ASSIGN',{plotId:p.id});work('TEND');time(p.plantedAt+c.growth);act('GARDEN_ASSIGN',{plotId:p.id});work('HARVEST');return p.selectedCrop;};
 const harvest=()=>{const id=crop();kitchen();step();return id;};
 return {s,act,time,step,kitchen,field,mandate,crop,harvest};
}
test('harvest, physical kitchen storage, founder sale and exact cash/produce conservation',()=>{
 const {s,act,step,kitchen,field,mandate,crop,time}=fixture();const cropId=crop();const qty=GARDEN_CROPS[cropId].yield;
 const sale={cropId,quantity:2};mandate();assert.throws(()=>act('GARDEN_EXPORT',sale),{code:'GARDEN_EXPORT_UNAVAILABLE'});
 kitchen();step();assert.equal(s.garden.stored,qty);assert.throws(()=>act('GARDEN_EXPORT',sale,'tim'),{code:'FOUNDER_REQUIRED'});
 delete s.founderAuthority.mandates.lea;assert.throws(()=>act('GARDEN_EXPORT',sale),{code:'FOUNDER_MANDATE_REQUIRED'});
 mandate();field();assert.throws(()=>act('GARDEN_EXPORT',sale),{code:'GARDEN_EXPORT_UNAVAILABLE'});kitchen();
 assert.throws(()=>act('GARDEN_EXPORT',{...sale,quantity:0}),{code:'GARDEN_EXPORT_UNAVAILABLE'});
 assert.throws(()=>act('GARDEN_EXPORT',{...sale,quantity:5}),{code:'GARDEN_EXPORT_UNAVAILABLE'});
 assert.throws(()=>act('GARDEN_EXPORT',{...sale,incomeCents:100000}),{code:'GARDEN_EXPORT_UNAVAILABLE'});
 const e=act('GARDEN_EXPORT',sale);assert.equal(e.payload.incomeCents,300);assert.equal(s.household.balanceCents,60300);assert.equal(s.garden.stored,qty-2);assert.equal(s.garden.produce[cropId],qty-2);assert.equal(s.garden.consumed,0);assert.equal(gardenExportedUnits(s.garden),2);
 time(s.simMinute+60);assert.throws(()=>act('GARDEN_EXPORT',sale),{code:'FOUNDER_MANDATE_REQUIRED'});mandate();
 s.household.balanceCents++;assert.throws(()=>validateHousehold(s),{code:'HOUSEHOLD_BALANCE_INVALID'});s.household.balanceCents--;
});
test('export receipts survive garden history archival; proceeds can fund real external purchases',()=>{
 const {s,act,harvest,mandate}=fixture();let exported=0,archives=0;
 for(let n=0;n<18;n++){
  if(!s.garden.seeds)act('GARDEN_SAVE_SEED');
  const cropId=harvest();mandate();act('GARDEN_EXPORT',{cropId,quantity:1});exported++;
  if(s.garden.records.length>=GARDEN_ARCHIVE_AT){act('GARDEN_ARCHIVE',{},'world');archives++;}
 }
 assert.ok(archives>0);assert.ok(s.garden.archived.exported>0);assert.equal(gardenExportedUnits(s.garden),exported);assert.equal(gardenExportIncome(s.garden),exported*150);assert.equal(s.household.balanceCents,60000+exported*150);
 const o=prepareHouseholdAction(s,{type:'HOUSEHOLD_ORDER',actorId:'lea',food:'bread',quantity:2});applyHouseholdEvent(s,o.type,o.payload);validateHousehold(s);assert.equal(s.household.reservedCents,450);assert.equal(s.household.balanceCents,60000+exported*150-450);
});
test('cooking ingredients are reserved; no untyped produce or expired authorization may be exported',()=>{
 const {s,act,harvest,mandate}=fixture();const id=harvest();mandate();const count=s.garden.produce[id];
 s.garden.cooking={session:{actorId:'tim',recipeId:Object.keys({lettuce:'radishSalad',radish:'radishSalad',carrot:'peaStew',tomato:'tomatoOnion',potato:'potatoSoup',pepper:'pepperOnion',spinach:'spinachPotato',cucumber:'cucumberRadish',onion:'tomatoOnion',zucchini:'zucchiniTomato',peas:'peaStew',strawberry:'strawberrySalad'}).includes(id)?({lettuce:'radishSalad',radish:'radishSalad',carrot:'peaStew',tomato:'tomatoOnion',potato:'potatoSoup',pepper:'pepperOnion',spinach:'spinachPotato',cucumber:'cucumberRadish',onion:'tomatoOnion',zucchini:'zucchiniTomato',peas:'peaStew',strawberry:'strawberrySalad'})[id]:'salad'}};
 // Focused preparation-only fixture: a recipe holds one unit of this crop.
 const qty=Math.min(4,count);s.garden.produce[id]=qty;s.garden.stored=qty;
 assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_EXPORT',actorId:'lea',cropId:id,quantity:qty}),{code:'GARDEN_EXPORT_UNAVAILABLE'});
 delete s.garden.cooking;delete s.garden.produce;assert.throws(()=>prepareGardenAction(s,{type:'GARDEN_EXPORT',actorId:'lea',cropId:id,quantity:1}),{code:'GARDEN_EXPORT_UNAVAILABLE'});
});
test('autonomous surplus policy requests a mandate before sale, refuses hunger and preserves reserve',()=>{
 const calls=[],f={founderIds:['lea'],mandates:{}},g={produce:{carrot:8},stored:8,seeds:2,records:[],job:null},life={hunger:{lea:30,tim:30},fridge:{x:25,y:5,contextId:'cafe',stock:{bread:4,apple:2}},supply:{task:null}},r={id:'lea',activity:'WAIT',contextId:'cafe',localTile:{x:24,y:5}};
 const w={gardenState:()=>g,lifeState:()=>life,householdState:()=>({balanceCents:40000}),founderAuthorityState:()=>f,frame:()=>({residents:[r,{...r,id:'tim'}],simMinute:100,worldVersion:10}),careState:()=>null,waterState:()=>null,livelihoodState:()=>null,npc:()=>({personality:()=>({traits:{initiative:9,persistence:8,quietPreference:2}}),submit:req=>calls.push(req.action)})};
 assert.equal(dispatchGardenExport(w,{excludeActorIds:['lea']}),false);assert.equal(dispatchGardenExport(w),true);assert.equal(calls[0].type,'FOUNDER_MANDATE_SET');f.mandates.lea={EXTERNAL_WORK:160};assert.equal(dispatchGardenExport(w),true);assert.deepEqual(calls[1],{type:'GARDEN_EXPORT',actorId:'lea',cropId:'carrot',quantity:4});life.hunger.tim=65;assert.equal(dispatchGardenExport(w),false);life.hunger.tim=30;g.stored=2;g.produce={carrot:2};assert.equal(dispatchGardenExport(w),false);assert.equal(calls.length,2);
});
test('canonical reducer and SQLite reject unauthorized or unstocked exports without modifying history',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-export-'));const databaseFile=join(dir,'world.sqlite');let core=createLivingCore({databaseFile});
 try{const w=core.createWorld(seed());let n=0;const req=prefix=>({idempotencyKey:`${prefix}-export-${++n}`,expectedVersion:w.frame().worldVersion});w.openLife(req('life-open'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});
 const a={type:'GARDEN_EXPORT',actorId:'lea',cropId:'carrot',quantity:1};assert.throws(()=>w.npc('lea').submit({...req('npc'),action:a}),{code:'FOUNDER_MANDATE_REQUIRED'});w.npc('lea').submit({...req('npc'),action:{type:'FOUNDER_MANDATE_SET',actorId:'lea',scope:'EXTERNAL_WORK',expiresAt:w.frame().simMinute+60}});const before=w.verify();assert.throws(()=>w.npc('lea').submit({...req('npc'),action:a}),{code:'GARDEN_EXPORT_UNAVAILABLE'});assert.deepEqual(w.verify(),before);core.close();core=createLivingCore({databaseFile});assert.deepEqual(core.createWorld(seed()).verify(),before);
 const s=initialDomainState(seed());s.version=1;assert.throws(()=>authorizeDomain(s,a,'system'),{code:'POLICY_DENIED'});const e={schemaVersion:2,rulesetVersion:2,worldId:s.worldId,seq:2,eventId:`${s.worldId}:2`,simMinute:s.simMinute,actorId:'lea',affectedIds:['lea'],authorizationRef:null,causationId:'forged-export',recordedAt:new Date(0).toISOString(),type:'GardenExportedV1',visibility:'INTERNAL',payload:{action:a,incomeCents:999999}};assert.throws(()=>applyDomainEvent(s,e),{code:'FOUNDER_MANDATE_REQUIRED'});
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});

test('SQLite: real movement, planting, tending, growth, harvest, storage, sale, idempotency and cold replay',()=>{
 const dir=mkdtempSync(join(tmpdir(),'alw-export-full-')),databaseFile=join(dir,'world.sqlite');
 // Slower autonomous sightseeing prevents unrelated movement from interrupting
 // this controlled integration scenario. This is not a free-running test.
 const config=seed();config.localSpace.autonomy.intervalMinutes=1440;
 let core=createLivingCore({databaseFile});
 try{
  const w=core.createWorld(config);let n=0;
  const req=prefix=>({idempotencyKey:`${prefix}-export-full-${++n}`,expectedVersion:w.frame().worldVersion});
  const submit=(type,extra={})=>w.npc('lea').submit({...req('npc'),action:{type,actorId:'lea',...extra}});
  const advance=minutes=>{if(minutes>0)w.advance({...req('clock'),minutes},{includeSnapshot:false});};
  w.openLife(req('life-open'));w.householdControl({...req('household-control'),action:{type:'HOUSEHOLD_OPEN'}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});
  function go(station,kitchen=false){
   for(let i=0;i<20&&w.frame().residents.find(r=>r.id==='lea').localGoal;i++)advance(10);
   const approach=(kitchen?findFoodApproach:findWaterStationApproach)({snapshot:w.frame(),layout:HOUSE_LAYOUT,personId:'lea',...(kitchen?{fridge:station}:{station})});assert.ok(approach);
   if(approach.steps){submit('MOVE_LOCAL',approach.target??approach.tile);advance(approach.steps+2);for(let i=0;i<12&&w.frame().residents.find(r=>r.id==='lea').localGoal;i++)advance(10);}
   const actor=w.frame().residents.find(r=>r.id==='lea');assert.equal(actor.localGoal,null);assert.ok(Math.max(Math.abs(actor.localTile.x-station.x),Math.abs(actor.localTile.y-station.y))<=1);
  }
  function feed(){go(w.lifeState().fridge,true);for(let i=0;i<4&&w.lifeState().hunger.lea>=40;i++){submit('LIFE_TAKE',{food:'bread',receiptId:`food-export-take-${++n}`});submit('LIFE_EAT',{food:'bread',receiptId:`food-export-eat-${++n}`});}assert.ok(w.lifeState().hunger.lea<40);}
  function work(phase){submit('GARDEN_STEP');for(let i=0;i<30&&w.gardenState().advanced.jobs.some(j=>j.phase===phase);i++){advance(1);submit('GARDEN_STEP');}assert.ok(!w.gardenState().advanced.jobs.some(j=>j.phase===phase));}
  feed();go(plots[0]);submit('GARDEN_ASSIGN',{plotId:plots[0].id});work('PLANT');const p=w.gardenState().plots[0],c=GARDEN_CROPS[p.selectedCrop];assert.equal(p.selectedCrop,'lettuce');
  advance(p.plantedAt+c.tendDelay-w.frame().simMinute);go(plots[0]);submit('GARDEN_ASSIGN',{plotId:p.id});work('TEND');advance(p.plantedAt+c.growth-w.frame().simMinute);
  feed();go(plots[0]);submit('GARDEN_ASSIGN',{plotId:p.id});work('HARVEST');assert.equal(w.gardenState().stored,0);go(w.lifeState().fridge,true);submit('GARDEN_STEP');assert.equal(w.gardenState().stored,3);
  submit('FOUNDER_MANDATE_SET',{scope:'EXTERNAL_WORK',expiresAt:w.frame().simMinute+60});
  const sale={...req('npc'),action:{type:'GARDEN_EXPORT',actorId:'lea',cropId:p.selectedCrop,quantity:1}};
  w.npc('lea').submit(sale);assert.equal(w.npc('lea').submit(sale).duplicate,true);assert.equal(w.gardenState().stored,2);assert.equal(w.householdState().balanceCents,60150);assert.equal(gardenExportIncome(w.gardenState()),150);
  const proof=w.verify(),g=w.gardenState();core.close();core=createLivingCore({databaseFile});const reopened=core.createWorld(config);assert.deepEqual(reopened.verify(),proof);assert.deepEqual(reopened.gardenState(),g);assert.equal(reopened.householdState().balanceCents,60150);
 }finally{core.close();rmSync(dir,{recursive:true,force:true});}
});
