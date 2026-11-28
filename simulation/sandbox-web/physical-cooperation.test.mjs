import {createSocialFoodPort,createFoodSoftSubmit} from './operational-world-ports.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLivingCore} from '../index.mjs';
import {makeHouseSeed} from './house-fixture.mjs';
import {dispatchSocialFood} from './social-food-dispatch.mjs';
import {projectSocialExperience} from './social-experience-evidence.mjs';
import {createSandboxServer} from './server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from './alpha-home-profile.mjs';
import {prepareBasketResearchSave} from './alpha-home-save.mjs';

test('physical six-person household: guarded offer, separate consent, actual meal, journal receipt, cold reopen',{timeout:60000},()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-physical-cooperation-')),databaseFile=join(root,'world.sqlite');let core;
 try{
  const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;
  core=createLivingCore({databaseFile});let w=core.createWorld(seed),serial=0;
  const submit=(id,action,key=`physical-cooperation-${++serial}`)=>{w.npc(id).submit({expectedVersion:w.frame().worldVersion,idempotencyKey:key,action:{actorId:id,...action}});return true;};
  const advance=minutes=>w.advance({idempotencyKey:`physical-walk-${++serial}`,expectedVersion:w.frame().worldVersion,minutes},{includeSnapshot:false});
  submit('lea',{type:'MOVE_LOCAL',x:38,y:5});advance(70);submit('nora',{type:'MOVE_LOCAL',x:39,y:5});advance(70);
  for(const id of ['lea','nora'])assert.equal(w.frame().residents.find(r=>r.id===id).localGoal,null);
  w.openLife({idempotencyKey:'life-open-physical-cooperation',expectedVersion:w.frame().worldVersion});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-coop-helper-meal'});submit('lea',{type:'LIFE_EAT',food:'bread',receiptId:'food-coop-helper-eat'});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-coop-owned-portion'});
  const before=w.lifeState(),initialProof=w.verify();
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true,protectedActorIds:['lea']});assert.deepEqual(w.verify(),initialProof);
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true,protectedActorIds:['nora']});assert.deepEqual(w.verify(),initialProof);
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true});
  const offer=Object.values(w.lifeState().offers).find(o=>o.from==='lea'&&o.to==='nora');assert.equal(offer?.status,'PENDING');
  assert.equal(w.lifeState().residents.lea.inventory.bread,1);assert.equal(w.lifeState().residents.nora.inventory.bread,0);
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true,protectedActorIds:['nora']});assert.equal(w.lifeState().offers[offer.id].status,'PENDING');
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true});const accepted=w.lifeState();assert.equal(accepted.offers[offer.id].status,'ACCEPTED');
  assert.equal(accepted.residents.lea.inventory.bread,0);assert.equal(accepted.residents.nora.inventory.bread,1);assert.deepEqual(accepted.fridge.stock,before.fridge.stock);
  submit('nora',{type:'LIFE_EAT',food:'bread',receiptId:'food-coop-recipient-meal'});const after=w.lifeState();assert.equal(after.hunger.nora,before.hunger.nora-35);
  const read=id=>{const f=w.frame();return projectSocialExperience({npc:w.npc(id),personId:id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
  const own=read('nora');assert.ok(!own.episodes.some(e=>e.domain==='FOOD_AID'),'ordinary offers do not yet generate the explicit food-aid memory');assert.ok(!read('mia').episodes.some(e=>e.domain==='FOOD_AID'));assert.ok(after.history.some(e=>e.kind==='ACCEPT'&&e.id===offer.id+':ACCEPT'&&e.actorId==='nora'&&e.otherId==='lea'));assert.ok(after.history.some(e=>e.kind==='EAT'&&e.id==='food-coop-recipient-meal')); 
  const proof=w.verify();console.log('PHYSICAL_COOPERATION_PROOF',JSON.stringify({residents:w.frame().residents.length,minute:after.simMinute,offer,accepted:accepted.offers[offer.id],hungerBefore:before.hunger.nora,hungerAfter:after.hunger.nora,fridge:after.fridge.stock,recipientEvidence:own.episodes,proof}));
  core.close();core=createLivingCore({databaseFile});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(w.verify(),proof);assert.deepEqual(w.lifeState(),after);assert.deepEqual(read('nora'),own);
 }finally{core?.close();rmSync(root,{recursive:true,force:true});}
});

test('COOPERATION profile inherits the full CONTINUITY seed and can reopen',{timeout:60000},async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-cooperation-profile-'));let a,b;
 try{const p=prepareBasketResearchSave(root,73,'COOPERATION'),c=prepareBasketResearchSave(root,73,'CONTINUITY');assert.notEqual(p.db,c.db);
 const opts=(db,mode)=>({databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
 a=createSandboxServer(opts(p.db,'COOPERATION'));b=createSandboxServer(opts(c.db,'CONTINUITY'));assert.deepEqual(a.world.verify(),b.world.verify());assert.equal(a.world.lifeState().supply.depot.x,46);
 a.advance(3);b.advance(3);assert.deepEqual(a.world.verify(),b.world.verify());const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(opts(p.db,'COOPERATION'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}
});
