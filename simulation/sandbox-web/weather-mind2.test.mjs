import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { HOUSE_LAYOUT as P07 } from './settlement-layout.mjs';
import { evaluateSeasonWeather } from './weather-seasons.mjs';
import { effectiveGardenGrowthMinutes } from '../dist/core/domain-garden.js';
import { prepareWaterAction, applyWaterEvent, validateWater } from '../dist/core/domain-water.js';
import { readySocialDialogue } from './cognition-bridge.mjs';
import { resolveDispatchGates } from './dispatch-policy.mjs';
import { MindService } from '../../mind/service.mjs';
import { checkProvider } from '../../tools/studio/provider-check.mjs';

const TOKEN = 'weather-mind2-test-token-12345678';
const sha = s => createHash('sha256').update(String(s)).digest('hex');

test('weatherRuleVersion=1 causally scales crop growth and catchment water recharge while keeping replay deterministic', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-weather-v1-'));
 const db = join(dir, 'world.sqlite');
 let app;
 try {
  app = createSandboxServer({
   databaseFile: db,
   port: 0,
   token: TOKEN,
   seed: 17,
   layoutRevision: 'P07',
   weatherRuleVersion: 1,
   extendedDialogue: true
  });
  assert.equal(app.world.waterState().weatherRuleVersion, 1);
  assert.equal(app.world.gardenState().weatherRuleVersion, 1);
  assert.ok((app.world.cognitionState().maxDialogueTurns ?? 0) >= 4, 'maxDialogueTurns should be >= 4');

  // Verify garden growth scaling across RAIN vs COLD_SNAP blocks
  let rainMin = null, coldMin = null;
  for (let m = 0; m < 45000; m += 180) {
   const wx = evaluateSeasonWeather(m, { seed: 17 });
   if (wx.weather === 'RAIN' && rainMin === null) rainMin = m;
   if (wx.weather === 'COLD_SNAP' && coldMin === null) coldMin = m;
  }
  assert.ok(rainMin !== null && coldMin !== null);
  const plot = { id: 'y-garden-1', x: 10, y: 38, contextId: 'park', plantedAt: rainMin, tendedAt: rainMin + 30, harvested: 0 };
  const rainGrowth = effectiveGardenGrowthMinutes(plot, { weatherRuleVersion: 1, seed: 17 });
  const coldGrowth = effectiveGardenGrowthMinutes({ ...plot, plantedAt: coldMin }, { weatherRuleVersion: 1, seed: 17 });
  const baseGrowth = effectiveGardenGrowthMinutes(plot);
  assert.ok(rainGrowth < baseGrowth, `RAIN (${rainGrowth}) should ripen faster than baseline (${baseGrowth})`);
  assert.ok(coldGrowth > baseGrowth, `COLD_SNAP (${coldGrowth}) should ripen slower than baseline (${baseGrowth})`);

  // Verify direct WATER_RECHARGE causal hydrology under weatherRuleVersion=1 (RAIN catchment bonus vs SUMMER CLEAR dry spell)
  let summerClearMin = null;
  for (let m = 7 * 1440; m < 14 * 1440; m += 180) {
   const wx = evaluateSeasonWeather(m, { seed: 17 });
   if (wx.season === 'SUMMER' && wx.weather === 'CLEAR') { summerClearMin = m; break; }
  }
  assert.ok(summerClearMin !== null);
  const baseWater = {
   schemaVersion: 1,
   config: { well: { x: 10, y: 40 }, tank: { x: 40, y: 10 }, capacity: 200, openingWater: 80, rechargePerDay: 20, maxExtractionPerDay: 40, canisterCapacity: 10, pumpMinutes: 3, pourMinutes: 2, refillBelow: 30, energyCost: 4, quality: 'UTILITY_ONLY' },
   openedAt: 0, rechargeAt: 0, waterAvailable: 10, recharged: 0, extracted: 70, deposited: 70, canisterWater: 0,
   extractionDay: 0, extractedToday: 0, task: null, history: [], weatherRuleVersion: 1
  };
  const dryState = {
   version: 50, simMinute: summerClearMin,
   personalities: { generationSeed: 17 },
   people: {},
   water: { ...baseWater, rechargeAt: summerClearMin - 1440 }
  };
  const dryEv = prepareWaterAction(dryState, { type: 'WATER_RECHARGE', actorId: 'world' });
  assert.equal(dryEv.payload.entry.quantity, 18, 'SUMMER CLEAR without catchment reduces daily recharge by 2 (20 -> 18)');

  let rainDayMin = null;
  for (let m = 1440; m < 45000; m += 180) {
   if (evaluateSeasonWeather(m, { seed: 17 }).weather === 'RAIN') { rainDayMin = m; break; }
  }
  assert.ok(rainDayMin !== null);
  const rainCatchmentState = {
   version: 51, simMinute: rainDayMin,
   personalities: { generationSeed: 17 },
   people: {},
   water: {
    ...baseWater,
    rechargeAt: rainDayMin - 1440,
    catchment: { proposalId: 'p1', costCents: 9000, orderedAt: 0, deliveredAt: 90, workedMinutes: 12, lastWorkedAt: 102, lastWorkerId: 'lea', installedAt: 102 }
   }
  };
  const rainEv = prepareWaterAction(rainCatchmentState, { type: 'WATER_RECHARGE', actorId: 'world' });
  assert.equal(rainEv.payload.entry.quantity, 63, 'installed catchment during RAIN adds +3 weather bonus (60 -> 63)');

  // Advance live world with SQLite persistence & verify cold-reopen hash match
  app.advance(20);
  const before = app.world.verify();
  assert.ok(before.ok !== false);
  await app.stop();
  app = null;

  // Cold-reopen and verify identical state hash
  app = createSandboxServer({
   databaseFile: db,
   port: 0,
   token: TOKEN,
   seed: 17,
   layoutRevision: 'P07',
   weatherRuleVersion: 1,
   extendedDialogue: true
  });
  assert.equal(app.world.verify().stateHash, before.stateHash);
 } finally {
  if (app) await app.stop();
  rmSync(dir, { recursive: true, force: true });
 }
});

test('extendedDialogue=true allows 6-turn alternating conversation and settles cleanly', async () => {
 const app = createSandboxServer({ port: 0, token: TOKEN, layoutRevision: 'P07', extendedDialogue: true });
 try {
  app.advance(112);
  const maxTurns = app.world.cognitionState().maxDialogueTurns;
  assert.equal(maxTurns, 6);
  const reg = app.intents.register(app.world, P07, {
   kind: 'SOCIAL',
   personId: 'jonas',
   partnerId: 'nora',
   traceId: 'social-multi-jonas-nora-01'
  });
  assert.equal(reg.accepted, true);
  app.advance(1);
  for (let i = 0; i < maxTurns; i++) {
   const ready = readySocialDialogue(app.world);
   assert.ok(ready, `turn ${i + 1} should still be open under ${maxTurns}-turn dialogue`);
   const speaker = i % 2 === 0 ? 'jonas' : 'nora';
   const listener = i % 2 === 0 ? 'nora' : 'jonas';
   assert.equal(ready.speakerId, speaker);
   app.world.cognitionControl({
    expectedVersion: app.world.frame().worldVersion,
    idempotencyKey: `cognition-control-multi-turn-0${i + 1}`,
    action: {
     type: 'COGNITION_SPEAK',
     turn: {
      sessionTraceId: 'social-multi-jonas-nora-01',
      traceId: `multi-turn-trace-${i + 1}`,
      speakerId: speaker,
      listenerId: listener,
      text: `Gesprächsbeitrag Nummer ${i + 1} im Hof.`,
      provider: 'gemini',
      model: 'mock-flash',
      promptHash: sha('prompt'),
      responseHash: sha(`resp-${i + 1}`),
      inputTokens: 10,
      outputTokens: 6
     }
    }
   });
  }
  assert.equal(readySocialDialogue(app.world), null);
  app.intents.reconcile(app.world, P07);
  const settled = app.intents.status().recent.find(x => x.traceId === 'social-multi-jonas-nora-01');
  assert.equal(settled?.stage, 'CONFIRMED');
  assert.equal(settled?.reason, 'DIALOGUE_EXCHANGED');
  assert.ok(app.world.verify().ok !== false);
 } finally {
  await app.stop();
 }
});

test('Mind 2.0: provider errors do not burn daily quota, ROAM snaps to reachable explorationTargets, and OLLAMA probe works', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-mind2-'));
 try {
  let failNext = true;
  const seenPrompts = [];
  const fakeWorld = {
   worldId: 'ai-living-world-main',
   worldVersion: 12,
   simMinute: 500,
   day: 1,
   map: { width: 80, height: 45 },
   residents: [{
    id: 'lea', name: 'Lea', tile: { x: 10, y: 12 }, room: { title: 'Flur' },
    hunger: 35, energy: 78, mood: 'ruhig', bladder: 15, hygiene: 90,
    sameRoom: ['tim'], adjacent: [], busy: {}, activity: 'WAIT', traits: { curiosity: 8 }
   }],
   choices: [{ id: 'ROAM:lea', personId: 'lea', kind: 'ROAM' }],
   recentDecisions: [{ personId: 'lea', summary: 'lea: ROAM – Hof ansehen | eigene Idee: Kräuterbeet am Brunnen planen (REGISTERED)', simMinute: 485 }],
   world: { fridge: { bread: 4, apple: 4 } }
  };
  let registeredIntent = null;
  const fetchMock = async (url, opts) => {
   const u = new URL(url);
   if (u.pathname === '/api/cognition/perceive') return { ok: true, status: 200, json: async () => ({ ok: true, perception: fakeWorld }) };
   if (u.pathname === '/api/cognition/opportunities') return {
    ok: true, status: 200, json: async () => ({
     ok: true,
     opportunities: {
      contractVersion: 1, personId: 'lea', worldVersion: 12, pendingIntent: false,
      choices: [{
       id: 'ROAM:lea', personId: 'lea', kind: 'ROAM', worldVersion: 12,
       explorationTargets: [{ x: 24, y: 14, steps: 7 }]
      }],
      inventory: { contractVersion: 1, personId: 'lea', worldVersion: 12, entries: [] },
      goalProjection: { contractVersion: 1, personId: 'lea', worldVersion: 12, goals: [] }
     }
    })
   };
   if (u.pathname === '/api/cognition/recall') return { ok: true, status: 200, json: async () => ({ ok: true, personId: 'lea', worldVersion: 12, memories: [] }) };
   if (u.pathname === '/api/cognition/intent') {
    registeredIntent = JSON.parse(opts.body).intent;
    return { ok: true, status: 200, json: async () => ({ ok: true, accepted: true, reason: 'REGISTERED' }) };
   }
   if (u.pathname === '/api/cognition/record') return { ok: true, status: 200, json: async () => ({ ok: true }) };
   if (u.pathname === '/api/cognition/heartbeat') return { ok: true, status: 200, json: async () => ({ ok: true }) };
   throw new Error('unexpected path ' + u.pathname);
  };
  const router = {
   executeTask: async (_task, { prompt }) => {
    seenPrompts.push(prompt);
    if (failNext) { failNext = false; throw new Error('429 rate limited'); }
    // Model returns default x:0, y:0 -> Mind 2.0 snaps to explorationTargets[0] ({x:24, y:14})!
    return { source: 'live_api', provider: 'ollama_local', model: 'llama3.1:8b', text: JSON.stringify({ actionId: 'ROAM:lea', reason: 'Frische Luft', x: 0, y: 0 }), inputTokens: 50, outputTokens: 15 };
   }
  };
  const mind = new MindService({
   port: 4242, token: TOKEN, router, fetchImpl: fetchMock,
   budgetPath: join(dir, 'quota.json'), dailyDecisions: 2
  });
  const errStep = await mind.step();
  assert.equal(errStep.source, 'provider_error');
  assert.equal(mind.quota().used, 0, 'provider error must not consume daily decision quota');

  const okStep = await mind.step();
  assert.equal(okStep.accepted, true);
  assert.equal(mind.quota().used, 1, 'successful call increments quota by 1');
  assert.deepEqual(registeredIntent?.target, { x: 24, y: 14 }, 'ROAM snaps to offered reachable explorationTarget instead of unreachable (0,0)');
  assert.ok(seenPrompts[0].includes('Kräuterbeet am Brunnen planen'), 'resident remembers own last idea across decisions');

  // Verify mindResidentOnly does not block settlement gate
  const gates = resolveDispatchGates({ governed: false, autoDevelopment: true, mindActive: true, mindResidentOnly: true, activeLayout: true, enableNeedDecisions: false, goalPilotCount: 0 });
  assert.equal(gates.settlement, true);

  // Verify OLLAMA zero-key local probe
  const probe = await checkProvider({ root: dir, provider: 'OLLAMA', env: {}, fetchImpl: async () => ({ ok: true, status: 200 }) });
  assert.equal(probe.status, 'reachable');
  assert.equal(probe.localZeroCost, true);
 } finally {
  rmSync(dir, { recursive: true, force: true });
 }
});
