import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { projectLiveExpansion } from './expansion-facade.mjs';
import { auditStockFlowLedger } from './economy-sfc.mjs';
import { generateSeedExternalContacts } from './external-contact-generator.mjs';
import { projectHouseholds } from './household-registry.mjs';
import { compileCityDesignToBuildPlan } from './chunk-world-bridge.mjs';
import { prepareGardenAction, applyGardenEvent, validateGarden } from '../dist/core/domain-garden.js';
import { blueprintById, CONSTRUCTION_BLUEPRINTS, EXTENDED_BLUEPRINTS } from '../dist/core/construction-catalog.js';

const TOKEN = 'multi-household-city-test-token-1';

test('GARDEN_ADD_PLOT adds adaptive plots up to 16 within map bounds and keeps conservation', () => {
 const plots = [{ id: 'y-garden-1', x: 16, y: 39, contextId: 'park', cropCycle: 'adaptive' }, { id: 'y-garden-2', x: 63, y: 39, contextId: 'park', cropCycle: 'adaptive' }];
 const s = {
  version: 15, simMinute: 480,
  people: { lea: { kind: 'NPC', contextId: 'park' } },
  scheduler: { agents: { lea: { transit: null } } },
  localSpace: { config: { schemaVersion: 9, width: 200, height: 100, blocked: [{ x: 90, y: 50 }], zones: [{ contextId: 'park', x: 1, y: 34, w: 198, h: 60 }] }, positions: { lea: { tile: { x: 16, y: 39 }, goal: null } } },
  life: { schemaVersion: 2, fridge: { x: 25, y: 5, contextId: 'cafe', stock: {} }, residents: { lea: { hungerBase: 30, atMinute: 480 } }, supply: { task: null } }
 };
 const act = (a) => { const e = prepareGardenAction(s, a); applyGardenEvent(s, e.type, e.payload); s.version++; validateGarden(s); return e; };
 act({ type: 'GARDEN_OPEN', actorId: 'world', plots, trackProduce: true });
 // Dynamic plot far outside the legacy 78x43 envelope, inside the enlarged map.
 act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-3', x: 150, y: 60, contextId: 'park' } });
 assert.equal(s.garden.plots.length, 3);
 assert.equal(s.garden.plots[2].cropCycle, 'adaptive');
 // Must be sequential, unblocked, in-bounds and not duplicate a tile.
 assert.throws(() => act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-9', x: 120, y: 60, contextId: 'park' } }), /GARDEN_PLOT_INVALID/);
 assert.throws(() => act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-4', x: 90, y: 50, contextId: 'park' } }), /GARDEN_PLOT_INVALID/);
 assert.throws(() => act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-4', x: 150, y: 60, contextId: 'park' } }), /GARDEN_PLOT_INVALID/);
 assert.throws(() => act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-4', x: 250, y: 60, contextId: 'park' } }), /GARDEN_PLOT_INVALID/);
 for (let i = 4; i <= 16; i++) act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: `y-garden-${i}`, x: 100 + i, y: 70, contextId: 'park' } });
 assert.equal(s.garden.plots.length, 16);
 assert.throws(() => act({ type: 'GARDEN_ADD_PLOT', actorId: 'world', plot: { id: 'y-garden-17', x: 130, y: 70, contextId: 'park' } }), /GARDEN_PLOT_INVALID/);
 // A new plot can be worked like any other.
 const assigned = act({ type: 'GARDEN_ASSIGN', actorId: 'lea', plotId: 'y-garden-3' });
 assert.equal(assigned.payload.job.plotId, 'y-garden-3');
});

test('map can grow beyond the old 128-tile ceiling and replays identically from SQLite', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-wide-map-'));
 const options = { databaseFile: join(dir, 'world.sqlite'), layoutRevision: 'P07', port: 0, token: TOKEN };
 let app;
 try {
  app = createSandboxServer(options);
  const before = app.world.localSpaceState().config;
  const passage = { x: before.width - 1, y: 38 };
  app.expandMap({ width: 200, height: 140, contextId: 'park', passages: [passage], idempotencyKey: 'map-expand-wide-world-01', expectedVersion: app.world.frame().worldVersion });
  const after = app.world.localSpaceState().config;
  assert.equal(after.width, 200);
  assert.equal(after.height, 140);
  assert.throws(() => app.expandMap({ width: 513, height: 140, contextId: 'park', passages: [{ x: 199, y: 38 }], idempotencyKey: 'map-expand-too-wide-01', expectedVersion: app.world.frame().worldVersion }), /Invalid map bounds/);
  const proof = app.world.verify();
  await app.stop();
  app = createSandboxServer(options);
  assert.equal(app.world.localSpaceState().config.width, 200);
  assert.deepEqual(app.world.verify().stateHash, proof.stateHash);
 } finally {
  if (app) await app.stop();
  rmSync(dir, { recursive: true, force: true });
 }
});

test('extended blueprints are resolvable but never enter autonomous catalogues', () => {
 assert.ok(blueprintById('town-hall-office-v1'));
 assert.ok(blueprintById('bakery-kitchen-v1'));
 assert.equal(blueprintById('bakery-kitchen-v1').services.find(x => x.kind === 'FOOD_RETAIL').stockCapacity, 12);
 for (const b of EXTENDED_BLUEPRINTS) assert.ok(!CONSTRUCTION_BLUEPRINTS.some(x => x.id === b.id));
 assert.equal(CONSTRUCTION_BLUEPRINTS.length, 7);
});

test('seed contacts are deterministic, bounded and never canonical principals', () => {
 const a = generateSeedExternalContacts(17, 6);
 const b = generateSeedExternalContacts(17, 6);
 assert.deepEqual(a, b);
 assert.notDeepEqual(a, generateSeedExternalContacts(41, 6));
 assert.equal(new Set(a.map(c => c.id)).size, 6);
 for (const c of a) {
  assert.equal(c.canonical, false);
  assert.ok(c.availableFrom < c.availableUntil && c.availableUntil <= 1440);
  assert.equal(c.capitalSource, c.startCapitalCents > 0 ? 'EXTERNAL_INFLOW_REQUIRED' : 'NONE');
  if (c.kind === 'TRADER') assert.equal(c.startCapitalCents, 0);
 }
 assert.throws(() => generateSeedExternalContacts(17, 99), /INVALID_CONTACT_GENERATION/);
});

test('household registry, City Studio BOM and non-binding plan proposal work on the live world', async () => {
 const app = createSandboxServer({ port: 0, token: TOKEN, layoutRevision: 'P07' });
 try {
  const w = app.world;
  const frame = w.frame();
  const households = projectHouseholds({ household: w.householdState(), cottage: w.cottageState(), residents: frame.residents });
  assert.ok(households.length >= 1);
  assert.equal(households[0].id, 'household:main');
  assert.equal(households[0].residentIds.length, frame.residents.length);
  const exp = projectLiveExpansion(frame, { household: w.householdState(), cottage: w.cottageState() });
  assert.ok(Array.isArray(exp.households) && Array.isArray(exp.outsideContacts));

  const design = { id: 'ostviertel-plan', width: 64, height: 40, parcels: [{ id: 'p1', kind: 'residential', footprint: { x: 2, y: 2, w: 6, h: 5 } }, { id: 'p2', kind: 'civic', footprint: { x: 40, y: 3, w: 6, h: 5 } }] };
  const plan = compileCityDesignToBuildPlan(design, { origin: { x: 90, y: 10 } });
  assert.equal(plan.status, 'AUTHORIZED_PLAN_REQUIRED');
  assert.equal(plan.totals.wood, 30 * 2 + 30 * 2);
  assert.ok(plan.chunksTouched.length >= 2);

  const actor = frame.residents[0].id;
  const summary = `Stadtplan|v1|${design.id}|h${plan.totals.wood}|s${plan.totals.stone}|a${plan.totals.laborMinutes}`;
  const receipt = w.npc(actor).submit({
   idempotencyKey: 'cityplan-ostviertel-plan-01', expectedVersion: w.frame().worldVersion,
   action: { type: 'COMMUNITY_PROPOSE', actorId: actor, proposalId: `cityplan-${design.id}`, areaId: 'courtyard-commons', summary }
  });
  assert.ok(receipt);
  const proposal = w.communityConsentState().proposals[`cityplan-${design.id}`];
  assert.equal(proposal.status, 'PENDING');
  // Non-binding: no construction project and no money moved.
  assert.equal(w.constructionState()?.project ?? null, null);
 } finally {
  await app.stop();
 }
});

test('RESIDENT_DEPART cleanly removes a non-leader resident, logs SFC outflow, preserves history and replays identically', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-depart-'));
 const db = join(dir, 'world.sqlite');
 let app;
 try {
  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableFiscalLedger: true });
  const w = app.world;
  const v = () => w.frame().worldVersion;
  const beforeResidents = w.frame().residents.map(r => r.id);
  // Pick a resident who is neither governance leader nor holds held tools
  const govLeader = w.governanceState()?.leaderId;
  const leaver = beforeResidents.find(id => id !== govLeader && id !== 'tim' && id !== 'sarah');
  assert.ok(leaver);

  // Open a personal SFC account with documented inflow for the departing resident
  w.fiscalControl({
   idempotencyKey: 'fiscal-control-open-leaver-01', expectedVersion: v(),
   action: { type: 'FISCAL_OPEN_ACCOUNT', accountId: `personal:${leaver}`, kind: 'PERSONAL', ownerId: leaver, label: `Konto ${leaver}` }
  });
  w.fiscalControl({
   idempotencyKey: 'fiscal-control-in-leaver-01', expectedVersion: v(),
   action: { type: 'FISCAL_EXTERNAL_FLOW', transferId: 'fisc-leav-in1', direction: 'INFLOW', accountId: `personal:${leaver}`, amountCents: 1850, purpose: 'Eigenkapital' }
  });

  // Leader is protected against departure
  if (govLeader) {
   assert.throws(() => w.npc(govLeader).submit({
    idempotencyKey: 'depart-leader-fail-01', expectedVersion: v(),
    action: { type: 'RESIDENT_DEPART', actorId: govLeader, reason: 'Unerlaubter Rueckzug' }
   }), /EMIGRATION_LEADER_PROTECTED/);
  }

  // Depart cleanly
  w.npc(leaver).submit({
   idempotencyKey: 'depart-resident-ok-01', expectedVersion: v(),
   action: { type: 'RESIDENT_DEPART', actorId: leaver, reason: 'Arbeitswechsel in die Nachbarstadt' }
  });

  const after = w.frame();
  assert.equal(after.residents.length, beforeResidents.length - 1);
  assert.ok(!after.residents.some(r => r.id === leaver));
  assert.equal(w.emigrationState().departed[leaver].takenOutCents, 1850);

  // SFC audit remains balanced with 0 discrepancy
  const f = w.fiscalState();
  assert.equal(f.accounts[`personal:${leaver}`].balanceCents, 0);
  const holdings = Object.fromEntries(Object.entries(f.accounts).map(([k, acc]) => [k, acc.balanceCents]));
  const audit = auditStockFlowLedger({
   initialCents: f.initialCents,
   externalInflowsCents: f.externalInflowsCents,
   externalOutflowsCents: f.externalOutflowsCents,
   currentHoldingsCents: holdings,
   transfers: f.transfers
  });
  assert.equal(audit.ok, true);
  assert.equal(audit.discrepancyCents, 0);

  // Verify subsequent simulation ticks work smoothly with the smaller population
  app.advance(5);
  const proof = w.verify();
  await app.stop();
  app = null;

  app = createSandboxServer({ databaseFile: db, port: 0, token: TOKEN, layoutRevision: 'P07', enableFiscalLedger: true });
  assert.equal(app.world.verify().stateHash, proof.stateHash);
  assert.ok(!app.world.frame().residents.some(r => r.id === leaver));
 } finally {
  if (app) await app.stop();
  rmSync(dir, { recursive: true, force: true });
 }
});
