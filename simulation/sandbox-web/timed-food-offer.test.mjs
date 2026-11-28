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
import {projectFoodSocialEvidence} from '../dist/core/life-social-evidence.js';
import {foodExperienceModifier} from '../dist/core/social-food-policy.js';
import {createSandboxServer} from './server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from './alpha-home-profile.mjs';
import {prepareBasketResearchSave,isBasketResearchDir} from './alpha-home-save.mjs';

test('timed offers: real household, owner-only expiry, neutral lapse, consent and private memory, replay',{timeout:90000},()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-timed-food-')),databaseFile=join(root,'world.sqlite');let core;
 try{
  const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;
  core=createLivingCore({databaseFile});let w=core.createWorld(seed),serial=0;
  const submit=(id,action)=>{w.npc(id).submit({expectedVersion:w.frame().worldVersion,idempotencyKey:`timed-${++serial}`,action:{actorId:id,...action}});return true;};
  const advance=minutes=>w.advance({idempotencyKey:`timed-walk-${++serial}`,expectedVersion:w.frame().worldVersion,minutes},{includeSnapshot:false});
  const read=id=>{const f=w.frame();return projectSocialExperience({npc:w.npc(id),personId:id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
  const reject=(id,action)=>{const proof=w.verify();assert.throws(()=>submit(id,action),e=>e.code==='LIFE_OFFER_NOT_AVAILABLE');assert.deepEqual(w.verify(),proof);};
  submit('lea',{type:'MOVE_LOCAL',x:38,y:5});advance(70);submit('nora',{type:'MOVE_LOCAL',x:39,y:5});advance(70);
  w.openLife({idempotencyKey:'life-open-timed-cooperation',expectedVersion:w.frame().worldVersion});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-timed-helper-meal'});submit('lea',{type:'LIFE_EAT',food:'bread',receiptId:'food-timed-helper-eat'});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-timed-owned-portion'});
  const initial=w.lifeState();dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true,timedOffers:true});
  const o=Object.values(w.lifeState().offers).find(o=>o.from==='lea'&&o.to==='nora');assert.equal(o.status,'PENDING');assert.equal(o.expiresAt,o.createdAt+15);
  reject('lea',{type:'LIFE_EXPIRE_OFFER',offerId:o.id});advance(14);reject('lea',{type:'LIFE_EXPIRE_OFFER',offerId:o.id});advance(1);
  reject('nora',{type:'LIFE_RESPOND',offerId:o.id,response:'ACCEPT'});reject('nora',{type:'LIFE_RESPOND',offerId:o.id,response:'DECLINE'});reject('mia',{type:'LIFE_EXPIRE_OFFER',offerId:o.id});
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),{cooperationPilot:true,timedOffers:true,protectedActorIds:['lea','nora','mia','jonas','sarah','tim']});
  const expired=w.lifeState();assert.equal(expired.offers[o.id].status,'EXPIRED');assert.equal(expired.offers[o.id].resolvedAt,o.expiresAt);assert.deepEqual(expired.residents.lea.inventory,initial.residents.lea.inventory);assert.deepEqual(expired.residents.nora.inventory,initial.residents.nora.inventory);assert.equal(foodExperienceModifier('lea','nora',expired.history),0);
  assert.equal(read('nora').episodes.filter(e=>e.domain==='FOOD_AID').length,0);const evidence=projectFoodSocialEvidence(expired,'nora').offers.find(e=>e.offerId===o.id);assert.equal(evidence.outcome,'EXPIRED');assert.equal(evidence.transferred,false);assert.ok(evidence.receiptIds.includes(o.id+':EXPIRE'));
  reject('lea',{type:'LIFE_EXPIRE_OFFER',offerId:o.id});
  // New explicit offer after expiry; manual command tests domain contract, not cooldown policy.
  submit('lea',{type:'LIFE_OFFER_TIMED',recipientId:'nora',food:'bread',offerId:'offer-timed-refusal'});
  submit('nora',{type:'LIFE_RESPOND',offerId:'offer-timed-refusal',response:'DECLINE'});assert.equal(read('nora').episodes.filter(e=>e.domain==='FOOD_AID').length,0);
  submit('lea',{type:'LIFE_OFFER_TIMED',recipientId:'nora',food:'bread',offerId:'offer-timed-success'});
  reject('mia',{type:'LIFE_RESPOND',offerId:'offer-timed-success',response:'ACCEPT'});
  submit('nora',{type:'LIFE_RESPOND',offerId:'offer-timed-success',response:'ACCEPT'});
  const accepted=w.lifeState();assert.equal(accepted.residents.lea.inventory.bread,0);assert.equal(accepted.residents.nora.inventory.bread,1);assert.deepEqual(accepted.fridge.stock,initial.fridge.stock);assert.equal(accepted.offers['offer-timed-success'].status,'ACCEPTED');
  const own=read('nora');const aid=own.episodes.filter(e=>e.domain==='FOOD_AID');assert.equal(aid.length,1);assert.equal(aid[0].partnerId,'lea');assert.equal(read('mia').episodes.filter(e=>e.domain==='FOOD_AID').length,0);assert.equal(read('lea').episodes.filter(e=>e.domain==='FOOD_AID').length,0);
  reject('nora',{type:'LIFE_RESPOND',offerId:'offer-timed-success',response:'ACCEPT'});
  const proof=w.verify();console.log('TIMED_OFFER_PROOF',JSON.stringify({expired:expired.offers[o.id],refused:accepted.offers['offer-timed-refusal'],accepted:accepted.offers['offer-timed-success'],aid,proof}));
  core.close();core=createLivingCore({databaseFile});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(w.verify(),proof);assert.deepEqual(w.lifeState(),accepted);assert.deepEqual(read('nora'),own);
 }finally{core?.close();rmSync(root,{recursive:true,force:true});}
});

test('COOPERATIONTIMED: separate profile, same initial world, cold reopen',{timeout:60000},async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-timed-profile-'));let a,b;
 try{const p=prepareBasketResearchSave(root,73,'COOPERATIONTIMED'),c=prepareBasketResearchSave(root,73,'COOPERATION');assert.notEqual(p.db,c.db);assert.ok(isBasketResearchDir(p.db.slice(0,p.db.lastIndexOf('/'))));
 const opts=(db,mode)=>({databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
 a=createSandboxServer(opts(p.db,'COOPERATIONTIMED'));b=createSandboxServer(opts(c.db,'COOPERATION'));assert.deepEqual(a.world.verify(),b.world.verify());a.advance(3);b.advance(3);assert.deepEqual(a.world.verify(),b.world.verify());const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(opts(p.db,'COOPERATIONTIMED'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}
});
