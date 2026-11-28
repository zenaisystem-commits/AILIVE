import test from 'node:test';
import assert from 'node:assert/strict';
import { projectLiveExpansion, evaluateExpansionDiagnostics } from './expansion-facade.mjs';

test('projectLiveExpansion derives live weather, chunks, dynamic pricing and specialist coverage from world snapshot', () => {
 const world = {
  id: 'ai-living-world-main',
  simMinute: 620,
  localLayout: { width: 80, height: 45 },
  residents: [
   { id: 'lea', name: 'Lea', activity: 'WAIT' },
   { id: 'nora', name: 'Nora', activity: 'WORK' }
  ],
  lifeSummary: {
   hunger: { lea: 25, nora: 40 },
   fridge: { bread: 1, apple: 14 }
  },
  house: {
   market: {
    stands: [{ id: 'stall-1', status: 'CLOSED', workerId: null }]
   }
  }
 };
 const exp = projectLiveExpansion(world, { seed: 17 });
 assert.equal(exp.authority, 'READ_ONLY_EXPANSION_PROJECTION');
 assert.equal(exp.weather.season, 'SPRING');
 assert.equal(exp.chunks.chunkSize, 32);
 assert.deepEqual(exp.chunks.keys, ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1']);
 assert.equal(exp.marketPricing.bread.regime, 'SCARCITY');
 assert.equal(exp.marketPricing.apple.regime, 'SURPLUS');
 assert.equal(exp.specialistCoverage.market.status, 'SUBSTITUTE_RECOMMENDED');
 assert.equal(exp.specialistCoverage.market.assigneeId, 'lea');

 const staffed = projectLiveExpansion({
  ...world,
  house: {
   market: {
    stands: [{ id: 'stall-1', status: 'OPEN', staffId: 'nora', stock: { bread: 4, apple: 2 }, seller: { x: 40, y: 36 } }],
    wallets: { lea: { sales: 3, balanceCents: 600 } }
   }
  }
 }, { seed: 41 });
 assert.equal(staffed.specialistCoverage.market.status, 'COVERED_BY_PRIMARY');
 assert.equal(staffed.specialistCoverage.market.assigneeId, 'nora');
});

test('evaluateExpansionDiagnostics evaluates SFC ledger and institutions cleanly', () => {
 const diag = evaluateExpansionDiagnostics({
  simMinute: 700,
  seed: 41,
  ledger: {
   initialCents: 60000,
   externalInflowsCents: 0,
   externalOutflowsCents: 0,
   currentHoldingsCents: { household: 60000 }
  },
  institutions: [
   { id: 'h-1', tier: 'HABIT', actorId: 'lea' }
  ]
 });
 assert.equal(diag.sfc.ok, true);
 assert.equal(diag.activeInstitutions, 1);
 assert.equal(diag.weather.season, 'SPRING');
});
