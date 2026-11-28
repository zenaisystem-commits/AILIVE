import test from 'node:test';
import assert from 'node:assert/strict';
import {projectFoodSocialEvidence} from '../dist/core/life-social-evidence.js';
import {proposeFoodSharing,proposePantryAid,respondToFoodOffer,foodExperienceModifier} from '../dist/core/social-food-policy.js';
import {createSandboxServer} from './server.mjs';

const base={id:'mia',tile:{x:17,y:8},goal:null,inTransit:false,hunger:35,
 inventory:{bread:0,apple:0},minute:120};
const hungry={id:'sarah',tile:{x:18,y:8},goal:null,inTransit:false,hunger:92,
 inventory:{bread:0,apple:0},minute:120,relationship:{inclination:25,familiarity:20,expectation:12}};
const fridge={x:17,y:8,stock:{bread:2,apple:1}};
const history=[];

test('L3: an available, satiated helper can fetch food for a hungry neighbor – without inventing transfer',()=>{
 const idea=proposePantryAid({giver:base,recipients:[hungry],fridge,history});
 assert.equal(idea?.recipientId,'sarah');assert.equal(idea?.food,'bread');
 const held={...base,inventory:{bread:1,apple:0}};
 assert.equal(proposePantryAid({giver:held,recipients:[hungry],fridge}),null);
 assert.equal(proposeFoodSharing({giver:held,recipients:[hungry]})?.recipientId,'sarah');
 assert.equal(proposePantryAid({giver:base,recipients:[hungry],fridge:{...fridge,stock:{bread:0,apple:0}}}),null);
 assert.equal(proposePantryAid({giver:{...base,tile:{x:25,y:2}},recipients:[hungry],fridge}),null);
 assert.equal(proposePantryAid({giver:{...base,hunger:75},recipients:[hungry],fridge}),null);
 assert.equal(proposePantryAid({giver:base,recipients:[{...hungry,relationship:{inclination:-95}}],fridge}),null);
});

test('L3: ONLY canonical offer outcomes influence future sharing preferences',()=>{
 const accepted={id:'offer-mia-sarah-x',kind:'ACCEPT',actorId:'sarah',otherId:'mia',food:'bread',minute:30,hungerAfter:null};
 const declined={...accepted,id:'offer-mia-sarah-y',kind:'DECLINE'};
 assert.equal(foodExperienceModifier('mia','sarah',[]),0);
 assert.equal(foodExperienceModifier('mia','sarah',[accepted]),8);
 assert.equal(foodExperienceModifier('mia','sarah',[declined]),-15);
 assert.equal(foodExperienceModifier('mia','sarah',[declined,declined,declined]),-30);
 assert.equal(foodExperienceModifier('mia','sarah',[accepted,accepted,accepted,accepted]),24);
 assert.equal(foodExperienceModifier('mia','other',[accepted]),0);
 const giver={...base,inventory:{bread:1,apple:0}};
 const score=proposeFoodSharing({giver,recipients:[hungry]})?.score;
 assert.equal(proposeFoodSharing({giver,recipients:[hungry],history:[accepted]})?.score,score+8);
 assert.equal(proposeFoodSharing({giver,recipients:[hungry],history:[declined]})?.score,score-15);
 assert.equal(respondToFoodOffer({receiver:hungry,giver,offer:{id:'offer-001',from:'mia',to:'sarah',kind:'bread',status:'PENDING',createdAt:120,resolvedAt:null},relationship:{inclination:-40,expectation:-40},history:[accepted,accepted,accepted]}),'ACCEPT');
});

test('L3: independent receipt-based inspector distinguishes offers from accepted transfers',()=>{
 const offer={id:'offer-mia-sarah-x',from:'mia',to:'sarah',kind:'apple',status:'ACCEPTED',createdAt:100,resolvedAt:103};
 const pending={id:'offer-mia-sarah-z',from:'mia',to:'sarah',kind:'bread',status:'PENDING',createdAt:120,resolvedAt:null};
 const life={residents:{mia:{inventory:{bread:0,apple:0}},sarah:{inventory:{bread:0,apple:1}}},
  fridge:{stock:{bread:0,apple:1}},offers:{[offer.id]:offer,[pending.id]:pending},
  history:[{id:offer.id,kind:'OFFER',actorId:'mia',otherId:'sarah',food:'apple',minute:100},
   {id:offer.id+':ACCEPT',kind:'ACCEPT',actorId:'sarah',otherId:'mia',food:'apple',minute:103},
   {id:'food-mia-take',kind:'TAKE',actorId:'mia',food:'apple',minute:99}]};
 const projected=projectFoodSocialEvidence(life,'mia');
 assert.deepEqual(projected.offers[0].receiptIds,[pending.id]);
 assert.deepEqual(projected.offers[1].receiptIds,[offer.id,offer.id+':ACCEPT']);
 assert.equal(projected.offers[1].transferred,true);assert.equal(projected.offers[0].transferred,false);
 assert.equal(projected.witnessedFoodActions[0].kind,'TAKE');
 assert.equal(projectFoodSocialEvidence(life,'unknown'),null);
});

test('L3: protected inspector reads only canonical receipts and rejects unknown actors',async()=>{
 const token='grounded-social-evidence-test-123';
 const app=createSandboxServer({port:0,token,seed:17});
 const port=await app.start(),base=`http://127.0.0.1:${port}`;
 try{
  assert.equal((await fetch(base+'/api/life/inspect?personId=mia')).status,401);
  const h={Authorization:`Bearer ${token}`};
  assert.equal((await fetch(base+'/api/life/inspect?personId=intruder',{headers:h})).status,400);
  // The household world opens its food supply at startup (journaled once); evidence is actor-bound.
  const status=await(await fetch(base+'/api/state')).json();
  assert.equal(status.world.lifeEnabled,true);
  const evidence=await(await fetch(base+'/api/life/inspect?personId=mia',{headers:h})).json();
  assert.equal(evidence.evidence.actorId,'mia');assert.deepEqual(evidence.evidence.offers,[]);
  assert.equal(evidence.evidence.shortage.fridgeEmpty,false);
 }finally{await app.stop()}
});
