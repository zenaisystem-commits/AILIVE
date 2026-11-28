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
import {foodAidOfferId} from '../dist/core/domain-life.js';
import {foodExperienceModifier} from '../dist/core/social-food-policy.js';
import {createSandboxServer} from './server.mjs';
import {alphaHomeOptions,BASKET_RESEARCH_ID} from './alpha-home-profile.mjs';
import {prepareBasketResearchSave,isBasketResearchDir} from './alpha-home-save.mjs';

test('local request: actual six-resident world, independent dispatcher answer and consent, deadlines, withdrawal, private memory and replay',{timeout:90000},()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-local-food-')),databaseFile=join(root,'world.sqlite');let core;
 try{
  const seed=makeHouseSeed(17,'everyday',4,4,'P07',3,true,true);seed.localSpace.autonomy.intervalMinutes=1440;
  core=createLivingCore({databaseFile});let w=core.createWorld(seed),serial=0;
  const submit=(id,action)=>{w.npc(id).submit({expectedVersion:w.frame().worldVersion,idempotencyKey:`local-food-${++serial}`,action:{actorId:id,...action}});return true;};
  const advance=minutes=>w.advance({idempotencyKey:`local-walk-${++serial}`,expectedVersion:w.frame().worldVersion,minutes},{includeSnapshot:false});
  const read=id=>{const f=w.frame();return projectSocialExperience({npc:w.npc(id),personId:id,worldId:f.worldId,simMinute:f.simMinute,worldVersion:f.worldVersion});};
  const reject=(id,action,code)=>{const proof=w.verify();assert.throws(()=>submit(id,action),e=>e.code===code);assert.deepEqual(w.verify(),proof);};
  const ask={type:'LIFE_AID_REQUEST_LOCAL',helperId:'lea',food:'bread'};
  const opts={cooperationPilot:true,timedOffers:true,localRequests:true,protectedActorIds:['mia','jonas','sarah','tim']};
  submit('lea',{type:'MOVE_LOCAL',x:38,y:5});advance(70);submit('nora',{type:'MOVE_LOCAL',x:39,y:5});advance(70);
  w.openLife({idempotencyKey:'life-open-local-cooperation',expectedVersion:w.frame().worldVersion});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-local-helper-meal'});submit('lea',{type:'LIFE_EAT',food:'bread',receiptId:'food-local-helper-eat'});
  submit('lea',{type:'LIFE_TAKE',food:'bread',receiptId:'food-local-owned-portion'});
  // Move both beyond the immediately accessible pantry; no delivery-delay event.
  submit('lea',{type:'MOVE_LOCAL',x:38,y:7});advance(12);submit('nora',{type:'MOVE_LOCAL',x:39,y:7});advance(12);
  const before=w.lifeState();assert.ok(before.hunger.nora>=78);
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),opts);
  const req=w.lifeState().history.find(e=>e.kind==='AID_REQUEST'&&e.actorId==='nora'&&e.otherId==='lea');assert.ok(req,'request from actual dispatcher');
  assert.equal(w.lifeState().offers[foodAidOfferId(req.id)],undefined);
  reject('nora',ask,'LIFE_AID_UNAVAILABLE');
  reject('mia',{type:'LIFE_AID_ANSWER_LOCAL',requestId:req.id,response:'OFFER'},'LIFE_AID_REQUEST_NOT_OPEN');
  advance(1);dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),opts);
  const offerId=foodAidOfferId(req.id),offer=w.lifeState().offers[offerId];assert.equal(offer.status,'PENDING');assert.equal(offer.expiresAt,offer.createdAt+15);
  assert.deepEqual(w.lifeState().residents.nora.inventory,before.residents.nora.inventory);
  reject('nora',{type:'LIFE_WITHDRAW_OFFER',offerId},'LIFE_OFFER_NOT_AVAILABLE');
  reject('lea',{type:'LIFE_AID_ANSWER_LOCAL',requestId:req.id,response:'OFFER'},'LIFE_AID_REQUEST_NOT_OPEN');
  // A withdrawal is a choice of the giver, not a recipient refusal.
  submit('lea',{type:'LIFE_WITHDRAW_OFFER',offerId});
  assert.equal(w.lifeState().offers[offerId].status,'WITHDRAWN');assert.equal(foodExperienceModifier('lea','nora',w.lifeState().history),0);
  assert.equal(read('nora').episodes.filter(e=>e.domain==='FOOD_AID').length,0);
  assert.equal(projectFoodSocialEvidence(w.lifeState(),'nora').offers.find(o=>o.offerId===offerId).receiptIds[1],offerId+':WITHDRAW');
  reject('nora',{type:'LIFE_RESPOND',offerId,response:'ACCEPT'},'LIFE_OFFER_NOT_AVAILABLE');
  advance(16);submit('nora',ask);const expired=w.lifeState().history.filter(e=>e.kind==='AID_REQUEST').at(-1);advance(10);
  reject('lea',{type:'LIFE_AID_ANSWER_LOCAL',requestId:expired.id,response:'OFFER'},'LIFE_AID_REQUEST_NOT_OPEN');
  advance(6);submit('nora',ask);const refused=w.lifeState().history.filter(e=>e.kind==='AID_REQUEST').at(-1);
  submit('lea',{type:'LIFE_AID_ANSWER_LOCAL',requestId:refused.id,response:'DECLINE'});assert.equal(w.lifeState().offers[foodAidOfferId(refused.id)],undefined);
  advance(16);submit('nora',ask);const success=w.lifeState().history.filter(e=>e.kind==='AID_REQUEST').at(-1);
  submit('lea',{type:'LIFE_AID_ANSWER_LOCAL',requestId:success.id,response:'OFFER'});
  const acceptedId=foodAidOfferId(success.id);dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),opts);
  const after=w.lifeState();assert.equal(after.offers[acceptedId].status,'ACCEPTED');assert.equal(after.residents.nora.inventory.bread,1);assert.equal(after.residents.lea.inventory.bread,0);assert.deepEqual(after.fridge.stock,before.fridge.stock);
  const own=read('nora');assert.equal(own.episodes.filter(e=>e.domain==='FOOD_AID'&&e.partnerId==='lea').length,1);assert.equal(read('mia').episodes.filter(e=>e.domain==='FOOD_AID').length,0);
  reject('nora',ask,'LIFE_AID_UNAVAILABLE');
  submit('nora',{type:'LIFE_OFFER_TIMED',recipientId:'lea',food:'bread',offerId:'offer-local-own-need'});
  dispatchSocialFood(createSocialFoodPort(w),createFoodSoftSubmit(createSocialFoodPort(w)),opts);assert.equal(w.lifeState().offers['offer-local-own-need'].status,'WITHDRAWN');
  assert.deepEqual(w.lifeState().residents.nora.inventory,after.residents.nora.inventory);
  const finalLife=w.lifeState(),finalOwn=read('nora');assert.deepEqual(finalOwn.episodes,own.episodes);
  const proof=w.verify();console.log('LOCAL_REQUEST_PROOF',JSON.stringify({req,withdrawn:after.offers[offerId],expired,refused,accepted:after.offers[acceptedId],autoWithdrawal:finalLife.offers['offer-local-own-need'],memory:own.episodes,proof}));
  core.close();core=createLivingCore({databaseFile});w=core.world(seed.worldId,{domainContractVersion:2});assert.deepEqual(w.verify(),proof);assert.deepEqual(w.lifeState(),finalLife);assert.deepEqual(read('nora'),finalOwn);
 }finally{core?.close();rmSync(root,{recursive:true,force:true});}
});

test('COOPERATIONREQUEST inherits timed profile, separate storage and cold reopen',{timeout:60000},async()=>{
 const root=mkdtempSync(join(tmpdir(),'alw-local-request-profile-'));let a,b;
 try{const p=prepareBasketResearchSave(root,73,'COOPERATIONREQUEST'),c=prepareBasketResearchSave(root,73,'COOPERATIONTIMED');assert.notEqual(p.db,c.db);assert.ok(isBasketResearchDir(p.db.slice(0,p.db.lastIndexOf('/'))));
 const opts=(db,mode)=>({databaseFile:db,port:0,seed:73,alphaHomeProfile:BASKET_RESEARCH_ID,basketResearchMode:mode,...alphaHomeOptions()});
 a=createSandboxServer(opts(p.db,'COOPERATIONREQUEST'));b=createSandboxServer(opts(c.db,'COOPERATIONTIMED'));assert.deepEqual(a.world.verify(),b.world.verify());a.advance(3);b.advance(3);assert.deepEqual(a.world.verify(),b.world.verify());const proof=a.world.verify();await a.stop();a=null;a=createSandboxServer(opts(p.db,'COOPERATIONREQUEST'));assert.deepEqual(a.world.verify(),proof);
 }finally{if(a)await a.stop();if(b)await b.stop();rmSync(root,{recursive:true,force:true});}
});
