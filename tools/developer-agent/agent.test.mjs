/** Developer Agent test suite.
 *  Tests: config security, cost manager budget reservation, model router selection,
 *  discovery, verifier gates, and patch engine isolation. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Config & sanitize
import { config, resolveApiKey, sanitize } from './config.mjs';

describe('config', () => {
  it('resolves API key only from environment', () => {
    assert.equal(resolveApiKey({}), null);
    assert.equal(resolveApiKey({ RADIUM_API_KEY: '' }), null);
    assert.equal(resolveApiKey({ RADIUM_API_KEY: 'short' }), null);
    assert.equal(resolveApiKey({ RADIUM_API_KEY: 'sk_test_1234567890abcdef' }), 'sk_test_1234567890abcdef');
  });

  it('sanitizes sensitive patterns', () => {
    assert.ok(!sanitize('key sk_duMV_20N3fWuNYFwvZ2uwpf5cWCnmfVe7OnKd').includes('sk_duMV'));
    assert.ok(sanitize('key sk_duMV_20N3fWuNYFwvZ2uwpf5cWCnmfVe7OnKd').includes('[REDACTED]'));
    assert.equal(sanitize('normal text'), 'normal text');
  });

  it('has correct model pricing', () => {
    assert.equal(config.radium.models['tycho-1.0'].inputPer1M, 0.10);
    assert.equal(config.radium.models['clarke-1.0'].outputPer1M, 4.50);
    assert.equal(config.radium.models['hal-1.0'].outputPer1M, 10.00);
  });
});

// Cost Manager
import { CostManager } from './cost-manager.mjs';

describe('CostManager', () => {
  it('starts with full budget', () => {
    const cm = new CostManager(2.00);
    assert.equal(cm.available(), 2.00);
    assert.equal(cm.isExhausted(), false);
  });

  it('reserves budget before API call', () => {
    const cm = new CostManager(2.00);
    const ticket = cm.reserve('tycho-1.0', 2000, 1024);
    assert.ok(ticket !== null);
    assert.ok(cm.available() < 2.00, 'Available should decrease after reservation');
    assert.ok(cm.reserved > 0);
  });

  it('rejects reservation when budget insufficient', () => {
    const cm = new CostManager(0.001);
    const ticket = cm.reserve('hal-1.0', 100000, 32768);
    assert.equal(ticket, null);
  });

  it('settles reservation with actual usage', () => {
    const cm = new CostManager(2.00);
    const ticket = cm.reserve('tycho-1.0', 2000, 1024);
    const before = cm.reserved;
    cm.settle(ticket, 1500, 500, true);
    assert.equal(cm.reserved, 0);
    assert.ok(cm.spent > 0);
    assert.equal(cm.log.length, 1);
    assert.equal(cm.modelStats['tycho-1.0'].successes, 1);
  });

  it('cancels reservation without spending', () => {
    const cm = new CostManager(2.00);
    const ticket = cm.reserve('clarke-1.0', 5000, 2048);
    cm.cancel(ticket);
    assert.equal(cm.reserved, 0);
    assert.equal(cm.spent, 0);
  });

  it('hard-stops at $2.00 budget', () => {
    const cm = new CostManager(2.00);
    // Simulate spending nearly everything
    cm.spent = 1.999;
    assert.ok(cm.isExhausted());
    const ticket = cm.reserve('tycho-1.0', 1000, 512);
    assert.equal(ticket, null, 'Should not reserve when budget exhausted');
  });

  it('tracks model statistics accurately', () => {
    const cm = new CostManager(10.00);
    const t1 = cm.reserve('tycho-1.0', 1000, 512);
    cm.settle(t1, 1000, 500, true);
    const t2 = cm.reserve('tycho-1.0', 1000, 512);
    cm.settle(t2, 800, 400, false);
    assert.equal(cm.modelStats['tycho-1.0'].calls, 2);
    assert.equal(cm.modelStats['tycho-1.0'].successes, 1);
    assert.equal(cm.modelStats['tycho-1.0'].failures, 1);
  });

  it('produces a correct report', () => {
    const cm = new CostManager(2.00);
    const report = cm.report();
    assert.equal(report.totalBudget, 2.00);
    assert.equal(report.spent, 0);
    assert.equal(report.available, 2.00);
  });
});

// Model Router
import { ModelRouter } from './model-router.mjs';

describe('ModelRouter', () => {
  it('prefers local solutions for deterministic tasks', () => {
    const cm = new CostManager(2.00);
    const router = new ModelRouter(cm);
    const result = router.selectModel({ type: 'architecture_check', difficulty: 'trivial' });
    assert.equal(result.method, 'local');
  });

  it('selects cheapest capable model for simple API tasks', () => {
    const cm = new CostManager(2.00);
    const router = new ModelRouter(cm);
    const result = router.selectModel({
      type: 'code_generation', difficulty: 'simple',
      estimatedInputTokens: 2000, maxOutputTokens: 1024,
    });
    assert.equal(result.method, 'api');
    assert.equal(result.model, 'tycho-1.0', 'Should prefer cheapest model for simple task');
  });

  it('selects stronger model for complex tasks', () => {
    const cm = new CostManager(2.00);
    const router = new ModelRouter(cm);
    const result = router.selectModel({
      type: 'code_generation', difficulty: 'complex',
      estimatedInputTokens: 5000, maxOutputTokens: 4096,
    });
    assert.equal(result.method, 'api');
    assert.notEqual(result.model, 'tycho-1.0', 'Should NOT pick Tycho for complex task');
  });

  it('reports budget exhaustion', () => {
    const cm = new CostManager(0.0001);
    cm.spent = 0.0001;
    const router = new ModelRouter(cm);
    const result = router.selectModel({
      type: 'code_generation', difficulty: 'simple',
      estimatedInputTokens: 2000, maxOutputTokens: 1024,
    });
    assert.equal(result.method, 'budget_exhausted');
  });

  it('incorporates success history into scoring', () => {
    const cm = new CostManager(10.00);
    // Simulate Clarke having a great track record
    cm.modelStats['clarke-1.0'] = { calls: 10, totalCost: 1, totalInput: 50000, totalOutput: 20000, successes: 9, failures: 1 };
    cm.modelStats['tycho-1.0'] = { calls: 10, totalCost: 0.1, totalInput: 50000, totalOutput: 20000, successes: 2, failures: 8 };
    const router = new ModelRouter(cm);
    const result = router.selectModel({
      type: 'code_generation', difficulty: 'moderate',
      estimatedInputTokens: 3000, maxOutputTokens: 2048,
    });
    assert.equal(result.method, 'api');
    // With Tycho's 20% success rate, Clarke should be preferred despite higher cost
    assert.equal(result.model, 'clarke-1.0');
  });
});

// Discovery
import { discoverProject } from './discovery.mjs';

describe('discovery', () => {
  it('discovers project blocks and test commands', () => {
    const overview = discoverProject();
    assert.ok(overview.blocks.length > 0, 'Should find architecture blocks');
    assert.ok(overview.testCommands.length > 0, 'Should find test commands');
    assert.ok(overview.architectureContract?.schemaVersion === 1);
    assert.ok(Array.isArray(overview.knownOpenGates));
  });
});

// Verifier
import { Verifier } from './verifier.mjs';

describe('Verifier', () => {
  it('passes architecture check on clean project', () => {
    const v = new Verifier();
    const result = v.checkArchitecture();
    assert.ok(result.ok, `Architecture check should pass: ${result.error ?? result.output}`);
  });

  it('passes build fingerprint check', () => {
    const v = new Verifier();
    const result = v.checkBuild();
    assert.ok(result.ok, `Build check should pass: ${result.error ?? result.output}`);
  });

  it('rejects suspicious test paths', () => {
    const v = new Verifier();
    const result = v.runTest('../../../etc/passwd');
    assert.equal(result.ok, false);
  });
});

// Radium Client (without real API key – structural test only)
import { RadiumClient } from './radium-client.mjs';

describe('RadiumClient', () => {
  it('reports unavailable when no API key', () => {
    const client = new RadiumClient({ env: {} });
    assert.equal(client.isAvailable(), false);
  });

  it('throws on unknown model', async () => {
    const client = new RadiumClient({ env: { RADIUM_API_KEY: 'sk_test_1234567890abcdef' } });
    await assert.rejects(() => client.complete('nonexistent-model', 'sys', 'usr'), /UNKNOWN_MODEL/);
  });
});
