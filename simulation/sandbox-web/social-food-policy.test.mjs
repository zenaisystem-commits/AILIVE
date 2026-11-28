import test from 'node:test';
import assert from 'node:assert/strict';
import {proposeFoodSharing,respondToFoodOffer} from '../dist/core/social-food-policy.js';
const giver={id:'mia',tile:{x:17,y:8},goal:null,inTransit:false,hunger:39,
 inventory:{bread:1,apple:0},minute:100};
const receiver={id:'sarah',tile:{x:18,y:8},goal:null,inTransit:false,hunger:85,
 inventory:{bread:0,apple:0},relationship:{inclination:24,familiarity:20,expectation:12}};
test('L2: proximity, personal hunger and subjective relationship influence voluntary offers',()=>{
 assert.deepEqual(proposeFoodSharing({giver,recipients:[receiver]}),{recipientId:'sarah',food:'bread',score:62.6});
 assert.equal(proposeFoodSharing({giver:{...giver,hunger:83},recipients:[receiver]}),null);
 assert.equal(proposeFoodSharing({giver,recipients:[{...receiver,tile:{x:22,y:8}}]}),null);
 assert.equal(proposeFoodSharing({giver,recipients:[{...receiver,relationship:{inclination:-95,familiarity:0,expectation:-40}}]}),null);
 assert.equal(proposeFoodSharing({giver,recipients:[receiver],history:[{kind:'OFFER',actorId:'mia',otherId:'sarah',minute:90}]}),null);
 assert.equal(proposeFoodSharing({giver,recipients:[receiver],offers:{a:{from:'mia',status:'PENDING'}}}),null);
});
test('L2: acceptance is a separate consent decision, not an automatic gift',()=>{
 const offer={from:'mia',to:'sarah',status:'PENDING'};
 assert.equal(respondToFoodOffer({receiver,offer,giver,relationship:{inclination:20}}),'ACCEPT');
 assert.equal(respondToFoodOffer({receiver:{...receiver,hunger:12},offer,giver,relationship:{inclination:20}}),'DECLINE');
 assert.equal(respondToFoodOffer({receiver,offer,giver,relationship:{inclination:-90,expectation:-90}}),'DECLINE');
 assert.equal(respondToFoodOffer({receiver,offer,giver:{...giver,tile:{x:1,y:1}},relationship:{inclination:20}}),null);
});
