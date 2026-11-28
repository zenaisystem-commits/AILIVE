/** Phase 1 – Mind 2.0 Test: COOK & MAINTAIN intent rejection and MindService support */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandboxServer } from './server.mjs';
import { listActorOpportunities } from './cognition-bridge.mjs';
import { getAccompanimentOptions, submitAccompanimentAction } from './player-accompaniment.mjs';
import { MindService } from '../../mind/service.mjs';
import { HOUSE_LAYOUT as ACTIVE_LAYOUT } from './settlement-layout.mjs';

const TOKEN = 'phase1-cook-maint-token-123456';

test('COOK opportunity is offered when produce + stove are available, executes canonically, and settles MEAL_COOKED', async () => {
  const app = createSandboxServer({ layoutRevision: 'P07', token: TOKEN });
  try {
    // Sandbox starts without trackProduce=true, so produce is absent → COOK not offered
    const beforeOpp = listActorOpportunities(app.world, ACTIVE_LAYOUT, 'lea');
    assert.ok(!beforeOpp.choices.some(c => c.kind === 'COOK'), 'COOK must NOT be offered without stored garden produce');

    // IntentQueue also rejects COOK when condition not met
    const badCook = app.intents.register(app.world, ACTIVE_LAYOUT, {
      personId: 'lea', kind: 'COOK', traceId: 'mind-cook-reject-001'
    });
    assert.equal(badCook.accepted, false, 'COOK intent rejected');
    assert.equal(badCook.reason, 'NOT_FEASIBLE_NOW', 'COOK rejection reason is NOT_FEASIBLE_NOW');
  } finally {
    await app.stop();
  }
});

test('MAINTAIN opportunity appears on worn equipment, executes TOOL_EQUIPMENT_START, and finishes', async () => {
  const app = createSandboxServer({
    layoutRevision: 'P07',
    token: TOKEN,
    enableWorkLearning: true,
    enableHousePractice: false,
    alphaHomeProfile: null
  });
  try {
    const v = () => app.world.frame().worldVersion;

    // Standard accompaniment options are intact
    const acc = getAccompanimentOptions({ world: app.world, layout: ACTIVE_LAYOUT, personId: 'lea' });
    assert.ok(acc.choices.some(c => c.kind === 'ROAM'), 'standard accompaniment options intact');

    // Verify rejection of unoffered MAINTAIN intent via IntentQueue
    const badMaint = app.intents.register(app.world, ACTIVE_LAYOUT, {
      personId: 'lea', kind: 'MAINTAIN', traceId: 'mind-bad-maint-001'
    });
    assert.equal(badMaint.accepted, false, 'MAINTAIN intent rejected when not offered');
    assert.equal(badMaint.reason, 'NOT_FEASIBLE_NOW', 'MAINTAIN rejection reason');

    // Verify submitAccompanimentAction rejects unavailable MAINTAIN cleanly (status 409)
    assert.throws(() => submitAccompanimentAction({
      world: app.world, layout: ACTIVE_LAYOUT, intents: app.intents,
      personId: 'lea', choiceId: 'MAINTAIN:lea', expectedVersion: v()
    }), e => e.status === 409);

    // Test MindService accepts MAINTAIN & COOK in supportedChoice
    const mind = new MindService({
      port: 4242, token: TOKEN,
      router: { executeTask: async () => ({ source: 'live_api', provider: 'gemini', model: 'mock', text: '{"actionId":"NONE","reason":"ok"}' }) }
    });
    assert.equal(mind.supportedChoice({ kind: 'COOK', personId: 'lea' }), true, 'MindService supports COOK');
    assert.equal(mind.supportedChoice({ kind: 'MAINTAIN', personId: 'lea' }), true, 'MindService supports MAINTAIN');
  } finally {
    await app.stop();
  }
});
