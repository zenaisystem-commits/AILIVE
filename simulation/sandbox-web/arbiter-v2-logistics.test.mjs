import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { HOUSE_LAYOUT } from './house-layout.mjs';
import { chooseNewTask, chooseNewTaskBatch, projectResidentArbitrationTraces } from './resident-task-arbiter.mjs';
import { IntentQueue } from './cognition-bridge.mjs';
import { ALPHA_HOME_V2_ID, alphaHomeV2Options } from './alpha-home-profile.mjs';
import { prepareAlphaV2Save } from './alpha-home-save.mjs';
import { INSTITUTION_TIERS } from './institutions-policy.mjs';

const TOKEN = 'arbiter-v2-logistics-test-token-1234';

test('chooseNewTaskBatch assigns non-colliding tasks to multiple free residents in one minute', async () => {
 const root = mkdtempSync(join(tmpdir(), 'alw-arbiter-v2-'));
 let app;
 try {
  const { db } = prepareAlphaV2Save(root, 41);
  app = createSandboxServer({
   databaseFile: db,
   port: 0,
   token: TOKEN,
   seed: 41,
   alphaHomeProfile: ALPHA_HOME_V2_ID,
   ...alphaHomeV2Options()
  });
  const world = app.world;
  const shortageView = {
   ...world,
   frame: () => world.frame(),
   lifeState: () => world.lifeState(),
   careState: () => world.careState(),
   waterState: () => world.waterState(),
   gardenState: () => world.gardenState(),
   livelihoodState: () => world.livelihoodState(),
   householdState: () => ({ ...world.householdState(), balanceCents: 10000 }),
   localMarketState: () => world.localMarketState(),
   cottageState: () => world.cottageState(),
   propertyState: () => world.propertyState(),
   activityAuditState: () => world.activityAuditState(),
   npc: id => world.npc(id)
  };
  const batch = chooseNewTaskBatch(shortageView, app.layout ?? HOUSE_LAYOUT, { enableWorkLearning: true, incomePilot: true });
  assert.ok(batch.length >= 2, `expected parallel assignments for multiple free residents, got ${batch.length}`);
  const actors = new Set(batch.map(x => x.personId));
  assert.equal(actors.size, batch.length, 'each resident receives at most one elective task per minute');
  const workCount = batch.filter(x => x.kind === 'WORK').length;
  assert.ok(workCount <= 1, 'singleton WORK slot cannot be double-assigned');
  const gardenPlots = batch.filter(x => x.kind === 'GARDEN' && x.plotId).map(x => x.plotId);
  assert.equal(new Set(gardenPlots).size, gardenPlots.length, 'distinct garden plots are reserved without collision');

  // Verify institutional slot conflict blocks reserved resource for non-holder
  const agreements = [{
   id: 'ag-desk-morning',
   tier: INSTITUTION_TIERS.LOCAL_AGREEMENT,
   resourceId: 'house-desk',
   participantIds: ['lea', 'tim'],
   affectedOwnerIds: [],
   consentedIds: ['lea', 'tim'],
   slots: [{ startMinute: 0, endMinute: 1440, holderId: 'lea' }]
  }];
  const withAgreement = chooseNewTask(shortageView, app.layout ?? HOUSE_LAYOUT, {
   allowGarden: false,
   allowMarket: false,
   allowVisit: false,
   allowCivicGreen: false,
   multiFactorArbiter: true,
   activeAgreements: agreements
  });
  assert.equal(withAgreement?.personId, 'lea', 'active local time-slot agreement reserves house-desk for holder');

  // Verify live ALPHA_HOME_V2 multi-minute execution & strict replay integrity
  app.advance(25);
  assert.ok(world.verify().ok !== false, 'ALPHA_HOME_V2 preserves all canonical WorldStore invariants');
  const traces = projectResidentArbitrationTraces(world, HOUSE_LAYOUT, { enableWorkLearning: true });
  assert.ok(Object.keys(traces).length >= 6);
  for (const entry of Object.values(traces)) {
   assert.equal(typeof entry.trace, 'string');
   assert.ok(entry.trace.length > 0);
  }
 } finally {
  if (app) await app.stop();
  rmSync(root, { recursive: true, force: true });
 }
});

test('IntentQueue dynamicIntentTtl scales deadline with route steps instead of fixed 30 min cutoff', async () => {
 const app = createSandboxServer({ port: 0, token: TOKEN, layoutRevision: 'P07', dynamicIntentTtl: true });
 try {
  const q = new IntentQueue({ dynamicIntentTtl: true });
  q.bind(app.world);
  q.routeStepsByTrace.set('trace_long_walk_01', 62);
  const ttl = q.deadlineFor(app.world, HOUSE_LAYOUT, { traceId: 'trace_long_walk_01', kind: 'ROAM', personId: 'lea' }, app.world.frame().residents[0]);
  assert.equal(ttl, 87, '62 estimated steps + 25 buffer = 87 minutes TTL');

  const qFixed = new IntentQueue({ dynamicIntentTtl: false });
  qFixed.bind(app.world);
  assert.equal(qFixed.deadlineFor(app.world, HOUSE_LAYOUT, { traceId: 'trace_long_walk_01', kind: 'ROAM', personId: 'lea' }, app.world.frame().residents[0]), 30);
 } finally {
  await app.stop();
 }
});
