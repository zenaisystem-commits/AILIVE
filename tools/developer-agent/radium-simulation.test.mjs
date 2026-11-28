import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MindService } from '../../mind/service.mjs';
import { createSandboxServer } from '../../simulation/sandbox-web/server.mjs';
import { prepareRadiumSimulation } from './radium-simulation.mjs';

const env = { RADIUM_API_KEY: 'account-key-for-mock', ALW_MAX_DAILY_RADIUM_DECISIONS: '1' };

test('Radium discovers the current host contract, selects a real action and journals the result', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'alw-radium-'));
  const databaseFile = join(directory, 'world.sqlite');
  const token = 'radium-operator-test-token';
  const options = { databaseFile, port: 0, token, layoutRevision: 'P07' };
  let app = createSandboxServer(options);
  try {
    const port = await app.start();
    const endpoint = `http://127.0.0.1:${port}/api/cognition/capabilities`;
    assert.equal((await fetch(endpoint)).status, 401);
    let calls = 0;
    let offered;
    const session = await prepareRadiumSimulation({ port, token, env, budgetPath: join(directory, 'quota.json'),
      fetchProvider: async (url, options) => {
        calls++;
        assert.equal(url, 'https://api.radium.cloud/v1/messages');
        assert.equal(options.headers['x-api-key'], env.RADIUM_API_KEY);
        assert.ok(!options.body.includes(token));
        const { model, messages } = JSON.parse(options.body);
        const prompt = messages[0].content;
        const actor = JSON.parse(prompt.split('\n').find(line => line.startsWith('MY_PERSONAL_STATE:')).slice(18));
        const available = JSON.parse(prompt.split('\n').find(line => line.startsWith('AVAILABLE:')).slice(10));
        assert.ok(available.length > 0 && available.every(choice => choice.personId === actor.id));
        offered = available.find(choice => choice.kind === 'PANTRY');
        assert.ok(offered, 'The actor receives a real available food action');
        return Response.json({
          model, stop_reason: 'end_turn', usage: { input_tokens: 314, output_tokens: 20 },
          content: [{ type: 'text', text: JSON.stringify({ actionId: offered.id, reason: 'Ich hole etwas zu essen.' }) }],
        });
      } });
    assert.equal(session.profile.layoutId, 'P07');
    assert.equal(session.profile.opportunityVersion, 1);
    assert.ok(session.profile.contracts.some(contract => contract.path.endsWith('work-capabilities.json')));
    assert.equal(calls, 0, 'Discovery itself is local');
    const mind = new MindService({ port, token, ...session.mindOptions });
    const decision = await mind.step();
    assert.equal(calls, 1);
    assert.equal(decision.chosen, offered.id);
    assert.equal(decision.accepted, true);
    assert.equal(app.intents.status().pending[0]?.traceId, decision.traceId);
    app.advance(90);
    const outcome = app.intents.status().recent.find(intent => intent.traceId === decision.traceId);
    assert.equal(outcome?.stage, 'CONFIRMED');
    assert.equal(outcome?.reason, 'FOOD_EATEN');
    assert.equal(mind.quota().used, 1);
    assert.equal(mind.spend(), false);
    assert.equal(calls, 1);

    await app.stop();
    app = createSandboxServer(options);
    const state = app.world.cognitionState();
    assert.equal(state.byProvider.radium, 1);
    assert.equal(state.recent[0].traceId, decision.traceId);
    assert.equal(state.inputTokens, 314);
    assert.equal(state.outputTokens, 20);
    assert.equal(app.intents.status().recent.find(intent => intent.traceId === decision.traceId)?.stage, 'CONFIRMED');
  } finally {
    await app.stop();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('Radium stops at an unsupported host contract and cannot call the provider on an insufficient budget', async () => {
  const capabilities = { protocolVersion: 1, opportunityVersion: 1, layoutId: 'another-layout',
    providers: ['radium'], tasks: ['resident_intention'] };
  let calls = 0;
  const fetchProvider = async () => { calls++; throw new Error('Unexpected request'); };
  const fakeHost = profile => async () => Response.json({ ok: true, capabilities: profile });
  const context = { port: 4242, token: 'radium-operator-test-token', fetchProvider };
  await assert.rejects(prepareRadiumSimulation({ ...context, env,
    fetchHost: fakeHost({ ...capabilities, opportunityVersion: 2 }) }), /HOST_CONTRACT_UNSUPPORTED/);
  const offline = await prepareRadiumSimulation({ ...context, env: {}, fetchHost: fakeHost(capabilities) });
  assert.equal(offline.status, 'missing_key');
  assert.equal(offline.mindOptions.enabled, false);
  assert.equal(offline.profile.layoutId, 'another-layout');
  const budget = await prepareRadiumSimulation({ ...context, env: { ...env, ALW_RADIUM_BUDGET_USD: '0.0001' },
    fetchHost: fakeHost(capabilities) });
  assert.equal((await budget.mindOptions.router.executeTask('resident_intention', { prompt: 'Test' })).source,
    'radium_budget_exhausted');
  assert.equal(calls, 0);
});
