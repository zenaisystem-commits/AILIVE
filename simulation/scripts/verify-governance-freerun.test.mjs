import assert from 'node:assert/strict';
import test from 'node:test';
import {electionCheckpoint} from './verify-governance-freerun.mjs';

test('free-run audit reads public vote participation without private ballot fields',()=>{
 assert.equal(electionCheckpoint(null),null);
 assert.deepEqual(electionCheckpoint({openedAt:4800,closesAt:5520,electorate:['a','b','c'],voted:[]}),
  {openedAt:4800,closesAt:5520,turnout:0});
 assert.deepEqual(electionCheckpoint({openedAt:4800,closesAt:5520,electorate:['a','b','c'],voted:['a','b']}),
  {openedAt:4800,closesAt:5520,turnout:2});
});
