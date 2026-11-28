import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleDelay} from './verify-crisis-adaptation.mjs';
const order={id:'x',food:'apple',quantity:12,amountCents:1440,deliverAt:570};
test('only matching outstanding future order can be delayed',()=>{assert.equal(eligibleDelay({pending:order},480,order),true);for(const h of [null,{}, {pending:null},{pending:order,deliveryDelay:{orderId:'x'}},{pending:{...order,id:'y'}},{pending:{...order,quantity:1}},{pending:{...order,food:'bread'}},{pending:{...order,amountCents:1}},{pending:{...order,deliverAt:571}}])assert.equal(eligibleDelay(h,480,order),false);});
test('due, late, invalid time and missing comparison cannot trigger intervention',()=>{for(const m of [570,571,NaN,480.1])assert.equal(eligibleDelay({pending:order},m,order),false);assert.equal(eligibleDelay({pending:order},480,null),false);});
