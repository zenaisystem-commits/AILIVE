import test from 'node:test';
import assert from 'node:assert/strict';
import { auditStockFlowLedger, computeDynamicMarketPrice, evaluateSpecialistCoverage } from './economy-sfc.mjs';

test('auditStockFlowLedger passes balanced integer-cent ledger and flags discrepancies or duplicate IDs', () => {
 const ok = auditStockFlowLedger({
  initialCents: 60000,
  externalInflowsCents: 4800,
  externalOutflowsCents: 1200,
  currentHoldingsCents: { household: 58000, lea: 3600, mia: 2000 },
  transfers: [
   { id: 'tx-1', kind: 'INTERNAL', from: 'household', to: 'lea', amountCents: 2400 },
   { id: 'tx-2', kind: 'EXTERNAL_IN', to: 'household', amountCents: 4800 }
  ]
 });
 assert.equal(ok.ok, true);
 assert.equal(ok.discrepancyCents, 0);
 assert.equal(ok.internalNetCents, 0);

 const bad = auditStockFlowLedger({
  initialCents: 60000,
  externalInflowsCents: 0,
  externalOutflowsCents: 0,
  currentHoldingsCents: { household: 60500, lea: -100 },
  transfers: [
   { id: 'tx-dup', kind: 'INTERNAL', from: 'household', to: 'lea', amountCents: 500 },
   { id: 'tx-dup', kind: 'INTERNAL', from: 'household', to: 'lea', amountCents: 500 }
  ]
 });
 assert.equal(bad.ok, false);
 assert.ok(bad.errors.some(e => e.startsWith('NEGATIVE_BALANCE')));
 assert.ok(bad.errors.some(e => e.startsWith('DUPLICATE_TX_ID')));
 assert.ok(bad.errors.some(e => e.startsWith('BALANCE_DISCREPANCY')));
});

test('computeDynamicMarketPrice adjusts within bounded scarcity and surplus regimes', () => {
 const balanced = computeDynamicMarketPrice({ basePriceCents: 200, stock: 10, targetStock: 10 });
 assert.equal(balanced.regime, 'BALANCED');
 assert.equal(balanced.priceCents, 200);

 const scarce = computeDynamicMarketPrice({ basePriceCents: 200, stock: 1, targetStock: 10, maxFactor: 1.5 });
 assert.equal(scarce.regime, 'SCARCITY');
 assert.ok(scarce.priceCents > 200 && scarce.priceCents <= 300);

 const surplus = computeDynamicMarketPrice({ basePriceCents: 200, stock: 30, targetStock: 10, minFactor: 0.75 });
 assert.equal(surplus.regime, 'SURPLUS');
 assert.equal(surplus.priceCents, 150);
});

test('evaluateSpecialistCoverage prefers primary, recommends practiced volunteer on absence, and allows bottlenecks', () => {
 const primary = evaluateSpecialistCoverage({ roleId: 'market', primaryActorId: 'nora', primaryAvailable: true, candidates: [] });
 assert.equal(primary.status, 'COVERED_BY_PRIMARY');
 assert.equal(primary.assigneeId, 'nora');

 const sub = evaluateSpecialistCoverage({
  roleId: 'market', primaryActorId: 'nora', primaryAvailable: false,
  candidates: [
   { personId: 'tim', practiceCount: 0, steps: 5, needHeadroom: 80, available: true, willing: true, reachable: true },
   { personId: 'lea', practiceCount: 3, steps: 8, needHeadroom: 75, available: true, willing: true, reachable: true },
   { personId: 'jonas', practiceCount: 5, steps: 2, needHeadroom: 90, available: true, willing: false, reachable: true }
  ]
 });
 assert.equal(sub.status, 'SUBSTITUTE_RECOMMENDED');
 assert.equal(sub.assigneeId, 'lea');

 const bottleneck = evaluateSpecialistCoverage({
  roleId: 'pump', primaryActorId: 'jonas', primaryAvailable: false,
  candidates: [{ personId: 'mia', available: false, willing: true, reachable: true }]
 });
 assert.equal(bottleneck.status, 'UNSTAFFED_BOTTLENECK');
 assert.equal(bottleneck.assigneeId, null);
});
