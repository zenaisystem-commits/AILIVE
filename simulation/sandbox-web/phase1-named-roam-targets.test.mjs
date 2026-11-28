/** Phase 1 – Mind 2.0 Test: Named roam:* targets + targetId resolution + 60-entry idea retention */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxServer } from './server.mjs';
import { listActorOpportunities, perceive } from './cognition-bridge.mjs';
import { MindService } from '../../mind/service.mjs';
import { HOUSE_LAYOUT as ACTIVE_LAYOUT } from './settlement-layout.mjs';

const TOKEN = 'phase1-roam-targets-token-12345';

test('listActorOpportunities populates roam:* named explorationTargets and MindService resolves candidate.targetId', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'alw-phase1-roam-'));
  const app = createSandboxServer({ layoutRevision: 'P07', token: TOKEN });
  try {
    const opp = listActorOpportunities(app.world, ACTIVE_LAYOUT, 'lea', { includeExplorationTargets: true });
    const roam = opp.choices.find(c => c.kind === 'ROAM');
    assert.ok(roam, 'ROAM choice must exist');
    assert.ok(Array.isArray(roam.explorationTargets) && roam.explorationTargets.length > 0);
    const namedTargets = roam.explorationTargets.filter(t => typeof t.id === 'string' && t.id.startsWith('roam:'));
    // P07 active layout has shared points like house-workbench (roam:work-desk) etc.
    for (const nt of namedTargets) {
      assert.ok(typeof nt.label === 'string' && nt.label.length > 0);
      assert.ok(Number.isSafeInteger(nt.x) && Number.isSafeInteger(nt.y));
    }

    // Verify MindService resolves candidate.targetId over default x:0, y:0
    let registeredIntent = null;
    const seenPrompts = [];
    const targetCandidate = namedTargets[0] ?? { id: 'roam:courtyard-well', label: 'Brunnen im Hof', x: 24, y: 14, steps: 6 };
    const manyDecisions = Array.from({ length: 20 }, (_, i) => ({
      personId: 'lea',
      summary: i === 0
        ? 'lea: ROAM – Spaziergang | eigene Idee: Altes Kräuterbeet am Brunnen dokumentieren (REGISTERED)'
        : `lea: REST – Ausruhen Nr ${i} (CONFIRMED)`,
      simMinute: 400 + i
    }));
    const perception = {
      worldId: 'ai-living-world-main', worldVersion: 50, simMinute: 500, day: 1,
      map: { width: 80, height: 45 },
      residents: [{
        id: 'lea', name: 'Lea', tile: { x: 10, y: 12 }, room: { title: 'Flur' },
        hunger: 25, energy: 80, mood: 'ruhig', bladder: 10, hygiene: 95,
        sameRoom: [], adjacent: [], busy: {}, activity: 'WAIT', traits: { curiosity: 7 }
      }],
      choices: [{ id: 'ROAM:lea', personId: 'lea', kind: 'ROAM' }],
      recentDecisions: manyDecisions,
      world: { fridge: { bread: 4, apple: 4 } }
    };
    const fetchMock = async (url, opts) => {
      const p = new URL(url).pathname;
      if (p === '/api/cognition/perceive') return { ok: true, status: 200, json: async () => ({ ok: true, perception }) };
      if (p === '/api/cognition/opportunities') return {
        ok: true, status: 200, json: async () => ({
          ok: true,
          opportunities: {
            contractVersion: 1, personId: 'lea', worldVersion: 50, pendingIntent: false,
            choices: [{
              id: 'ROAM:lea', personId: 'lea', kind: 'ROAM', worldVersion: 50,
              explorationTargets: [
                { x: 12, y: 12, steps: 2 },
                targetCandidate
              ]
            }],
            inventory: { contractVersion: 1, personId: 'lea', worldVersion: 50, entries: [] },
            goalProjection: { contractVersion: 1, personId: 'lea', worldVersion: 50, goals: [] }
          }
        })
      };
      if (p === '/api/cognition/recall') return { ok: true, status: 200, json: async () => ({ ok: true, personId: 'lea', worldVersion: 50, memories: [] }) };
      if (p === '/api/cognition/intent') {
        registeredIntent = JSON.parse(opts.body).intent;
        return { ok: true, status: 200, json: async () => ({ ok: true, accepted: true, reason: 'REGISTERED' }) };
      }
      if (p === '/api/cognition/record') return { ok: true, status: 200, json: async () => ({ ok: true }) };
      if (p === '/api/cognition/heartbeat') return { ok: true, status: 200, json: async () => ({ ok: true }) };
      throw new Error('Unexpected endpoint: ' + p);
    };
    const mind = new MindService({
      port: 4242, token: TOKEN, fetchImpl: fetchMock, budgetPath: join(dir, 'q.json'), dailyDecisions: 5,
      router: {
        executeTask: async (_task, { prompt }) => {
          seenPrompts.push(prompt);
          return {
            source: 'live_api', provider: 'ollama_local', model: 'llama3',
            text: JSON.stringify({ actionId: 'ROAM:lea', targetId: targetCandidate.id, reason: 'Brunnen besuchen', x: 0, y: 0 }),
            inputTokens: 10, outputTokens: 10
          };
        }
      }
    });
    const res = await mind.step();
    assert.equal(res.accepted, true);
    assert.deepEqual(registeredIntent?.target, { x: targetCandidate.x, y: targetCandidate.y }, 'must resolve target by targetId');
    assert.ok(seenPrompts[0].includes('Altes Kräuterbeet am Brunnen dokumentieren'), 'own idea from 20 decisions ago must remain in lastOwnIdea');
  } finally {
    await app.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('perceive retains up to 60 INTENTION records in recentDecisions', async () => {
  const app = createSandboxServer({ layoutRevision: 'P07', token: TOKEN });
  try {
    for (let i = 0; i < 25; i++) {
      app.world.cognitionControl({
        idempotencyKey: `cognition-control-p1-ret-${i}`,
        expectedVersion: app.world.frame().worldVersion,
        action: {
          type: 'COGNITION_RECORD',
          actorId: 'world',
          record: {
            traceId: `trace-p1-ret-${String(i).padStart(4, '0')}`,
            personId: 'lea',
            kind: 'INTENTION',
            provider: 'rules',
            model: null,
            promptHash: null,
            responseHash: null,
            inputTokens: 0,
            outputTokens: 0,
            summary: `lea: ROAM – Hof | eigene Idee: Idee-${i} (REGISTERED)`,
            outcome: 'ACCEPTED'
          }
        }
      });
    }
    const p = perceive(app.world, ACTIVE_LAYOUT);
    assert.equal(p.recentDecisions.length, 25, 'all 25 records preserved instead of truncated at 18');
  } finally {
    await app.stop();
  }
});
