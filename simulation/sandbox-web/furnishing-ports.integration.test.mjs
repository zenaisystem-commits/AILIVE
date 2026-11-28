import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyFurnishingUse} from '../scripts/verify-furnishing-use.mjs';
import {createFurnishingPort,createFurnishingUsePort} from './operational-world-ports.mjs';
test('real installed furniture lifecycle through scoped delivery/use ports, SQLite cold reopen', {timeout:120000},()=>{
 const result=verifyFurnishingUse({deliveryPort:createFurnishingPort,usePort:createFurnishingUsePort});
 assert.equal(result.status,'PASS');assert.equal(result.order.lastUse.minutes,12);
});
