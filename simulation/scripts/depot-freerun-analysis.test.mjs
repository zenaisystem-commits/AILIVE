import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseFreerunRoute, parseDepotFreerunArgs} from './depot-freerun-analysis.mjs';

const routes = [{tile:{x:10,y:37},steps:4}, {tile:{x:9,y:37},steps:5}];

test('a carrier can avoid a previously delayed approach and the reason is visible', () => {
  const result = chooseFreerunRoute(routes, [{approachId:'10,37', delay:4, outcomeId:'world:42'}], 'learned');
  assert.equal(result.index, 1);
  assert.equal(result.candidates[0].evidenceId, 'world:42');
  assert.equal(result.candidates[0].estimatedSteps, 8);
  assert.equal(result.candidates[1].evidenceId, null);
  assert.equal(chooseFreerunRoute(routes, [], 'control').index, 0);
});

test('exploration tries a nearby untried route while long detours stay excluded', () => {
  const evidence = [{approachId:'10,37', delay:0, outcomeId:'world:42'}];
  assert.equal(chooseFreerunRoute(routes, evidence, 'train').index, 1);
  assert.equal(chooseFreerunRoute([routes[0], {...routes[1], steps:7}], evidence, 'train').index, 0);
});

test('freerun windows are bounded and defaults preserve the existing comparison', () => {
  assert.deepEqual(parseDepotFreerunArgs([]), {seed:17, trainMinutes:960, testMinutes:480});
  assert.deepEqual(parseDepotFreerunArgs(['41','--test-minutes','1440','--train-minutes','1920']),
    {seed:41, trainMinutes:1920, testMinutes:1440});
  for (const args of [['--test-minutes','0'], ['--train-minutes','10081'], ['-1'], ['--test-minutes'],
    ['--test-minutes','2','--test-minutes','3'], ['bogus']]) assert.throws(() => parseDepotFreerunArgs(args));
});
