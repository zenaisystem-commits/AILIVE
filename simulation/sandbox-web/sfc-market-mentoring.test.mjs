import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { projectLiveExpansion } from './expansion-facade.mjs';
import { dynamicMarketUnitPrice, effectiveMarketPrice } from '../dist/core/local-market-state.js';
import { ASSEMBLY_RECIPES, guidedPracticeProgress } from '../dist/core/workshop-recipes.js';
import { projectFurnishings } from '../dist/core/domain-furnishings.js';
import { GARDEN_DAILY_EXPORT_CAP_V1 } from '../dist/core/domain-garden.js';

const TOKEN = 'sfc-market-mentoring-test-token-123';

test('Canonical SFC fiscal ledger separates HOUSEHOLD/PERSONAL/ENTERPRISE/MUNICIPAL accounts and replays identically', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-fiscal-'));
 const db = join(dir, 'world.sqlite');
 let app;
 try {
  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableFiscalLedger: true });
  const w = app.world;
  const v = () => w.frame().worldVersion;
  const open = w.fiscalState();
  assert.ok(open);
  assert.equal(open.accounts['household:main'].kind, 'HOUSEHOLD');
  const initial = open.initialCents;

  // Open ENTERPRISE, MUNICIPAL, and PERSONAL accounts (0 opening balance -> zero money creation)
  w.fiscalControl({ idempotencyKey: 'fiscal-control-open-ent-01', expectedVersion: v(), action: { type: 'FISCAL_OPEN_ACCOUNT', accountId: 'enterprise:market-1', kind: 'ENTERPRISE', ownerId: 'lea', label: 'Marktbetrieb Nord' } });
  w.fiscalControl({ idempotencyKey: 'fiscal-control-open-mun-01', expectedVersion: v(), action: { type: 'FISCAL_OPEN_ACCOUNT', accountId: 'municipal:treasury', kind: 'MUNICIPAL', ownerId: null, label: 'Gemeindekasse' } });
  w.fiscalControl({ idempotencyKey: 'fiscal-control-open-per-01', expectedVersion: v(), action: { type: 'FISCAL_OPEN_ACCOUNT', accountId: 'personal:lea', kind: 'PERSONAL', ownerId: 'lea', label: 'Konto Lea' } });

  // Zero-sum internal capitalization + documented external inflow/outflow
  w.fiscalControl({ idempotencyKey: 'fiscal-control-tx-cap-001', expectedVersion: v(), action: { type: 'FISCAL_TRANSFER', transferId: 'fisc-cap-0001', from: 'household:main', to: 'enterprise:market-1', amountCents: 5000, purpose: 'Betriebseinlage Marktstand' } });
  w.fiscalControl({ idempotencyKey: 'fiscal-control-tx-fee-001', expectedVersion: v(), action: { type: 'FISCAL_TRANSFER', transferId: 'fisc-fee-0001', from: 'enterprise:market-1', to: 'municipal:treasury', amountCents: 450, purpose: 'Standgebühr gemäß Vereinbarung', ruleRef: 'rule-market-fee-v1' } });
  w.fiscalControl({ idempotencyKey: 'fiscal-control-ext-in-01', expectedVersion: v(), action: { type: 'FISCAL_EXTERNAL_FLOW', transferId: 'fisc-in-0001', direction: 'INFLOW', accountId: 'personal:lea', amountCents: 3000, purpose: 'Zuzugs-Startkapital' } });
  w.fiscalControl({ idempotencyKey: 'fiscal-control-ext-out-1', expectedVersion: v(), action: { type: 'FISCAL_EXTERNAL_FLOW', transferId: 'fisc-out-0001', direction: 'OUTFLOW', accountId: 'personal:lea', amountCents: 1000, purpose: 'Auswärtiger Einkauf' } });

  // Overdraft must fail closed
  assert.throws(() => w.fiscalControl({
   idempotencyKey: 'fiscal-control-overdraft-1', expectedVersion: v(),
   action: { type: 'FISCAL_TRANSFER', transferId: 'fisc-bad-0001', from: 'personal:lea', to: 'household:main', amountCents: 999999, purpose: 'Illegaler Überzug' }
  }), /FISCAL_INSUFFICIENT_FUNDS/);

  const state = w.fiscalState();
  assert.equal(state.accounts['household:main'].balanceCents, initial - 5000);
  assert.equal(state.accounts['enterprise:market-1'].balanceCents, 4550);
  assert.equal(state.accounts['municipal:treasury'].balanceCents, 450);
  assert.equal(state.accounts['personal:lea'].balanceCents, 2000);

  // Verify expansion-facade live SFC audit passes with 0 discrepancy
  const exp = projectLiveExpansion({ simMinute: w.frame().simMinute, fiscalLedger: state, residents: w.frame().residents });
  assert.equal(exp.sfcAudit.ok, true);
  assert.equal(exp.sfcAudit.discrepancyCents, 0);

  const before = w.verify();
  assert.ok(before.ok !== false);
  await app.stop();
  app = null;

  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableFiscalLedger: true });
  assert.equal(app.world.verify().stateHash, before.stateHash);
 } finally {
  if (app) await app.stop();
  rmSync(dir, { recursive: true, force: true });
 }
});

test('Dynamic market pricing stays within [0.75x, 1.5x], recipes & guided mentoring work, and furnishing USE_PROFILES are active', async () => {
 assert.equal(GARDEN_DAILY_EXPORT_CAP_V1, 8);
 assert.equal(dynamicMarketUnitPrice(220, 0, 6), 330, '0 stock -> 1.5x scarcity cap');
 assert.equal(dynamicMarketUnitPrice(220, 6, 6), 220, 'target stock -> 1.0x');
 assert.equal(dynamicMarketUnitPrice(220, 20, 6), 165, 'surplus -> 0.75x floor');

 const stall = { stock: { bread: 1, apple: 10 }, received: { bread: 1, apple: 10 }, sold: { bread: 0, apple: 0 }, shift: null };
 assert.equal(effectiveMarketPrice({ dynamicPricing: false }, stall, 'bread'), 225);
 assert.ok(effectiveMarketPrice({ dynamicPricing: true }, stall, 'bread') > 225);
 assert.ok(effectiveMarketPrice({ dynamicPricing: true }, stall, 'apple') < 120);

 // Expanded workshop recipes
 const recipeIds = ASSEMBLY_RECIPES.map(r => r.id);
 assert.ok(recipeIds.includes('assembly:candle-set'));
 assert.ok(recipeIds.includes('assembly:soap-pack'));
 assert.ok(recipeIds.includes('assembly:repair-kit'));
 assert.ok(recipeIds.includes('assembly:home-decor-set'));

 // Guided mentoring requires confirmed mentor receipts (>= 3)
 const receipts = [
  { id: 'c1', actorId: 'tim', recipeId: 'assembly:candle-set', minute: 100, purpose: 'PRACTICE' },
  { id: 'c2', actorId: 'tim', recipeId: 'assembly:candle-set', minute: 300, purpose: 'PRACTICE' },
  { id: 'c3', actorId: 'tim', recipeId: 'assembly:candle-set', minute: 500, purpose: 'PRACTICE' }
 ];
 const solo = guidedPracticeProgress(receipts, 'lea', 'assembly:candle-set', 600, { presentPeerIds: [] });
 const mentored = guidedPracticeProgress(receipts, 'lea', 'assembly:candle-set', 600, { presentPeerIds: ['tim'] });
 const unexperiencedPeer = guidedPracticeProgress(receipts, 'lea', 'assembly:candle-set', 600, { presentPeerIds: ['nora'] });
 assert.equal(solo.guided, false);
 assert.equal(solo.requiredMinutes, 6);
 assert.equal(mentored.guided, true);
 assert.equal(mentored.mentorId, 'tim');
 assert.equal(mentored.requiredMinutes, 5);
 assert.equal(unexperiencedPeer.guided, false);

 // Extended furnishing USE_PROFILES active in physical P07 world
 const app = createSandboxServer({ port: 0, token: TOKEN, layoutRevision: 'P07', alphaHomeProfile: null });
 try {
  const f = app.world.furnishingState();
  const desk = f.products.find(p => p.form === 'full-desk');
  const kitchen = f.products.find(p => p.form === 'full-kitchen');
  assert.ok(desk && kitchen);
 } finally {
  await app.stop();
 }
});
