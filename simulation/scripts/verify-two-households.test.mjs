import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCottageService} from './verify-two-households.mjs';
const request={type:'CottageProcurementRequestedV1',personId:'tessa',requestId:'r',sequence:1,at:100,expiresAt:280,food:'bread',costCents:900};
const approval={type:'CottageProcurementApprovedV1',personId:'lea',residentId:'tessa',requestId:'r',sequence:2,at:110,food:'bread',costCents:900};
const delivery={type:'CottageFoodDeliveredV1',sequence:3,at:200,personId:'tessa',food:'bread',quantity:4};
const match=events=>matchCottageService(events,'tessa',['lea','jonas']);
test('matched request approval delivery is evidence',()=>assert.deepEqual(match([request,approval,delivery]),{request,approval,delivery}));
test('delivery or approval alone is not service evidence',()=>{assert.equal(match([delivery]),null);assert.equal(match([approval,delivery]),null);assert.equal(match([request,approval]),null);});
test('rejects nonfounder, wrong beneficiary, changed price, expiry and wrong delivery',()=>{
 for(const changed of [{personId:'emil'},{residentId:'emil'},{costCents:1},{at:280}])assert.equal(match([request,{...approval,...changed},delivery]),null);
 assert.equal(match([request,approval,{...delivery,food:'apple'}]),null);
 assert.equal(match([request,approval,{...delivery,personId:'emil'}]),null);
 assert.equal(match([request,approval,{...delivery,at:199}]),null);
});
test('cancelled or superseded requests cannot certify service',()=>{
 assert.equal(match([request,{type:'CottageProcurementCancelledV1',requestId:'r'},approval,delivery]),null);
 assert.equal(match([request,approval,{type:'CottageFoodOrderedV1'},delivery]),null);
});
