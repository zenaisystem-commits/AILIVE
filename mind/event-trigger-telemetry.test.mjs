import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MindService, detectUrgentMindTrigger } from './service.mjs';

function makeMockFetch(state) {
 return async (url, init = {}) => {
  const path = new URL(url).pathname;
  const body = init.body ? JSON.parse(init.body) : null;
  if (path === '/api/cognition/perceive') {
   return { ok: true, status: 200, json: async () => ({ ok: true, perception: state.perception }) };
  }
  if (path === '/api/cognition/opportunities') {
   const personId = new URL(url).searchParams.get('personId');
   const choices = state.perception.choices.filter(c => c.personId === personId);
   return {
    ok: true, status: 200,
    json: async () => ({
     ok: true,
     opportunities: { contractVersion: 1, personId, worldVersion: state.perception.worldVersion, choices, pendingIntent: null }
    })
   };
  }
  if (path === '/api/cognition/recall') {
   const personId = new URL(url).searchParams.get('personId');
   return { ok: true, status: 200, json: async () => ({ ok: true, personId, worldVersion: state.perception.worldVersion, memories: [] }) };
  }
  if (path === '/api/cognition/intent') {
   state.submittedIntents.push(body.intent);
   return { ok: true, status: 200, json: async () => ({ ok: true, accepted: true, reason: 'REGISTERED' }) };
  }
  if (path === '/api/cognition/record') {
   state.records.push(body.record);
   return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  if (path === '/api/cognition/heartbeat') {
   return { ok: true, status: 200, json: async () => ({ ok: true }) };
  }
  return { ok: false, status: 404, json: async () => ({ ok: false, error: 'NOT_FOUND' }) };
 };
}

test('detectUrgentMindTrigger identifies critical hunger, open vote and recent failure', () => {
 const base = {
  worldId: 'w1', worldVersion: 10, simMinute: 500,
  residents: [
   { id: 'lea', name: 'Lea', hunger: 85, bladder: 20 },
   { id: 'mia', name: 'Mia', hunger: 30, bladder: 20 }
  ],
  choices: [
   { id: 'PANTRY:lea', personId: 'lea', kind: 'PANTRY', worldVersion: 10 },
   { id: 'ROAM:mia', personId: 'mia', kind: 'ROAM', worldVersion: 10 }
  ],
  recentDecisions: []
 };
 assert.deepEqual(detectUrgentMindTrigger(base), { reason: 'CRITICAL_HUNGER', personId: 'lea' });

 const votePerception = {
  ...base,
  residents: [{ id: 'lea', name: 'Lea', hunger: 20, bladder: 10 }],
  choices: [{ id: 'TRADE_VOTE:lea', personId: 'lea', kind: 'TRADE_VOTE', proposalId: 'p1', vote: 'YES', worldVersion: 10 }]
 };
 assert.deepEqual(detectUrgentMindTrigger(votePerception), { reason: 'OPEN_COMMUNITY_VOTE', personId: 'lea' });

 const failedPerception = {
  ...base,
  residents: [{ id: 'mia', name: 'Mia', hunger: 20, bladder: 10 }],
  choices: [{ id: 'ROAM:mia', personId: 'mia', kind: 'ROAM', worldVersion: 10 }],
  recentDecisions: [{ personId: 'mia', outcome: 'REJECTED', simMinute: 492 }]
 };
 assert.deepEqual(detectUrgentMindTrigger(failedPerception), { reason: 'REPEATED_INTENT_FAILURE', personId: 'mia' });

 const proactiveHunger = {
  ...base,
  residents: [{ id: 'lea', name: 'Lea', hunger: 72, bladder: 15 }],
  choices: [{ id: 'PANTRY:lea', personId: 'lea', kind: 'PANTRY', worldVersion: 10 }]
 };
 assert.deepEqual(detectUrgentMindTrigger(proactiveHunger), { reason: 'CRITICAL_HUNGER', personId: 'lea' });
});

test('MindService eventDrivenTrigger respects minEventInterval, tracks real token telemetry and enforces daily budget', async () => {
 const dir = mkdtempSync(join(tmpdir(), 'alw-mind-test-'));
 try {
  const state = {
   submittedIntents: [],
   records: [],
   perception: {
    worldId: 'w1', worldVersion: 1, simMinute: 480,
    residents: [{ id: 'lea', name: 'Lea', hunger: 86, bladder: 10, energy: 70, mood: 60, contextId: 'house', activity: 'WAIT' }],
    choices: [{ id: 'PANTRY:lea', personId: 'lea', kind: 'PANTRY', worldVersion: 1, label: 'Kühlschrank prüfen' }],
    recentDecisions: []
   }
  };
  let callIndex = 0;
  const router = {
   async executeTask() {
    callIndex++;
    return {
     source: 'live_api',
     provider: 'gemini',
     model: 'gemini-3.1-flash-lite',
     text: JSON.stringify({ actionId: 'PANTRY:lea', reason: 'Akuter Hunger' }),
     inputTokens: callIndex === 1 ? 320 : null,
     outputTokens: callIndex === 1 ? 48 : null
    };
   }
  };
  const service = new MindService({
   port: 4123,
   token: '0123456789abcdef',
   router,
   fetchImpl: makeMockFetch(state),
   decisionInterval: 30,
   eventDrivenTrigger: true,
   minEventInterval: 5,
   dailyDecisions: 2,
   budgetPath: join(dir, 'decisions.json')
  });

  // Step 1: initial call at simMinute 480 (normal interval, measured tokens)
  const r1 = await service.step();
  assert.equal(r1.accepted, true);
  assert.equal(r1.triggerReason, undefined);

  // Step 2: simMinute 483 (< minEventInterval 5) -> blocked as not_due
  state.perception.simMinute = 483;
  state.perception.worldVersion = 2;
  state.perception.choices[0].worldVersion = 2;
  const r2 = await service.step();
  assert.equal(r2.source, 'not_due');

  // Step 3: simMinute 486 (>= minEventInterval 5, < decisionInterval 30) -> fires early via CRITICAL_HUNGER (unmeasured tokens)
  state.perception.simMinute = 486;
  state.perception.worldVersion = 3;
  state.perception.choices[0].worldVersion = 3;
  const r3 = await service.step();
  assert.equal(r3.accepted, true);
  assert.equal(r3.triggerReason, 'CRITICAL_HUNGER');

  const tel = service.telemetry();
  assert.equal(tel.calls, 2);
  assert.equal(tel.measuredCalls, 1);
  assert.equal(tel.unmeasuredCalls, 1);
  assert.equal(tel.inputTokens, 320);
  assert.equal(tel.outputTokens, 48);
  assert.equal(tel.eventTriggeredCalls, 1);
  assert.equal(tel.lastTriggerReason, 'CRITICAL_HUNGER');
  assert.equal(tel.quota.used, 2);

  // Step 4: daily budget exhausted (2/2) -> hard-blocks even with CRITICAL_HUNGER
  state.perception.simMinute = 495;
  state.perception.worldVersion = 4;
  state.perception.choices[0].worldVersion = 4;
  const r4 = await service.step();
  assert.equal(r4.source, 'budget_exhausted');
 } finally {
  rmSync(dir, { recursive: true, force: true });
 }
});
