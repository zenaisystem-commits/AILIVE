import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareGardenAction,applyGardenEvent,validateGarden,gardenJobs,gardenActorJob,gardenFreeSeeds,gardenGenericFree,GARDEN_CROPS} from '../dist/core/domain-garden.js';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const plots=[{id:'y-garden-1',x:16,y:39,contextId:'park',cropCycle:'adaptive'},{id:'y-garden-2',x:63,y:39,contextId:'park',cropCycle:'adaptive'}];
function fixture(){const s={version:15,simMinute:480,people:{lea:{kind:'NPC',contextId:'park'},tim:{kind:'NPC',contextId:'park'}},scheduler:{agents:{lea:{transit:null},tim:{transit:null}}},localSpace:{config:{schemaVersion:9,blocked:[],zones:[{contextId:'park',x:1,y:34,w:78,h:10}]},positions:{lea:{tile:{x:16,y:39},goal:null},tim:{tile:{x:63,y:39},goal:null}}},life:{schemaVersion:2,fridge:{x:25,y:5,contextId:'cafe',stock:{}},residents:{lea:{hungerBase:30,atMinute:480},tim:{hungerBase:30,atMinute:480}},supply:{task:null}}};
 const act=(type,actorId='lea',extra={})=>{const e=prepareGardenAction(s,{type,actorId,...extra});applyGardenEvent(s,e.type,e.payload);s.version++;validateGarden(s);return e;};
 const time=n=>{s.simMinute=n;for(const p of Object.values(s.life.residents)){p.hungerBase=30;p.atMinute=n;}};
 const assign=(id,index)=>act('GARDEN_ASSIGN',id,{plotId:plots[index].id});
 const step=id=>act('GARDEN_STEP',id);
 const work=()=>{const active=gardenJobs(s.garden).map(j=>j.actorId);for(const id of active)step(id);while(gardenJobs(s.garden).some(j=>j.phase!=='DELIVER')){time(s.simMinute+1);for(const j of [...gardenJobs(s.garden)])if(j.phase!=='DELIVER')step(j.actorId);}};
 act('GARDEN_OPEN','world',{plots,trackProduce:true});act('GARDEN_ADVANCED_ENABLE','world');return {s,act,time,assign,step,work};}
test('parallel physical crop cycles conserve two harvests, and seed saving preserves species',()=>{
 const {s,act,time,assign,step,work}=fixture();assign('lea',0);assert.throws(()=>assign('tim',0),/GARDEN_ASSIGN_UNAVAILABLE/);assert.throws(()=>assign('lea',1),/GARDEN_ASSIGN_UNAVAILABLE/);assign('tim',1);
 const ids=gardenJobs(s.garden).map(j=>j.selectedCrop);assert.notEqual(ids[0],ids[1]);assert.equal(gardenFreeSeeds(s.garden),4);assert.equal(gardenGenericFree(s.garden),3);assert.equal(s.garden.seeds,6);step('lea');step('tim');time(s.simMinute+1);step('lea');step('tim');assert.equal(gardenActorJob(s.garden,'lea').workedMinutes,1);assert.equal(gardenActorJob(s.garden,'tim').workedMinutes,1);
 assert.throws(()=>step('tim'),/GARDEN_DUPLICATE_WORK_MINUTE/);
 while(gardenJobs(s.garden).length){time(s.simMinute+1);for(const j of [...gardenJobs(s.garden)])step(j.actorId);}assert.equal(s.garden.seeds,4);for(const id of ids)assert.equal(s.garden.advanced.seedStock[id],undefined);
 time(Math.max(...s.garden.plots.map(p=>p.plantedAt+GARDEN_CROPS[p.selectedCrop].tendDelay)));assign('lea',0);assign('tim',1);work();
 time(Math.max(...s.garden.plots.map(p=>p.plantedAt+GARDEN_CROPS[p.selectedCrop].growth)));assign('lea',0);assign('tim',1);work();const total=ids.reduce((n,id)=>n+GARDEN_CROPS[id].yield,0);assert.equal(s.garden.harvested,total);assert.equal(s.garden.stored,0);assert.equal(gardenJobs(s.garden).reduce((n,j)=>n+j.carried,0),total);
 for(const id of ['lea','tim']){s.people[id].contextId='cafe';s.localSpace.positions[id].tile={x:25,y:5};step(id);}assert.equal(s.garden.stored,total);assert.equal(gardenJobs(s.garden).length,0);
 const e=act('GARDEN_SAVE_SEED');assert.ok(ids.includes(e.payload.record.cropId));assert.equal(s.garden.advanced.seedStock[e.payload.record.cropId],1);assert.equal(s.garden.stored,total-1);
});
test('release returns reserved seeds; one actor and one plot per lease',()=>{const {s,act,time,assign}=fixture();assign('lea',0);const initial=structuredClone(s.garden.advanced.seedStock);assign('tim',1);time(s.simMinute+180);act('GARDEN_RELEASE','lea');assert.equal(gardenFreeSeeds(s.garden),5);assert.deepEqual(s.garden.advanced.seedStock,initial);assert.equal(gardenJobs(s.garden).length,1);assert.throws(()=>assign('tim',0),/GARDEN_ASSIGN_UNAVAILABLE/);assign('lea',0);assert.equal(gardenJobs(s.garden).length,2);});
test('SQLite advanced activation persists and is not repeatable',()=>{const dir=mkdtempSync(join(tmpdir(),'alw-garden67-'));let core;try{const seed=makeHouseSeed(17,'everyday',4,3,'P07',1,true),databaseFile=join(dir,'world.sqlite');core=createLivingCore({databaseFile});let w=core.createWorld(seed),n=0;const req=prefix=>({idempotencyKey:`${prefix}-advanced-test-${++n}`,expectedVersion:w.frame().worldVersion});w.openLife(req('life-open'));w.gardenControl({...req('garden-control'),action:{type:'GARDEN_OPEN',trackProduce:true,plots}});w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}});for(const [id,i] of [['lea',0],['tim',1]])w.npc(id).submit({...req('npc-garden'),action:{type:'GARDEN_ASSIGN',actorId:id,plotId:plots[i].id}});assert.equal(gardenJobs(w.gardenState()).length,2);const before=w.gardenState(),proof=w.verify();core.close();core=createLivingCore({databaseFile});w=core.createWorld(seed);assert.deepEqual(w.gardenState(),before);assert.deepEqual(w.verify(),proof);assert.throws(()=>w.gardenControl({...req('garden-control'),action:{type:'GARDEN_ADVANCED_ENABLE'}}),/GARDEN_ADVANCED_ENABLE_INVALID/);}finally{core?.close();rmSync(dir,{recursive:true,force:true});}});
