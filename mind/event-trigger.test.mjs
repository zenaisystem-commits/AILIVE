import test from 'node:test';
import assert from 'node:assert/strict';
import { detectUrgentMindTrigger, createMindMetrics, recordMindUsage } from './event-trigger.mjs';

test('detectUrgentMindTrigger identifies critical hunger, open vote and recent failure while respecting bladder guard', () => {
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

 // Urgent bladder (>= 73) suppresses optional Mind trigger
 const bladderBlocked = { ...base, residents: [{ id: 'lea', name: 'Lea', hunger: 90, bladder: 80 }] };
 assert.equal(detectUrgentMindTrigger(bladderBlocked), null);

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
  recentDecisions: [{ personId: 'mia', outcome: 'REJECTED', at: 492 }]
 };
 assert.deepEqual(detectUrgentMindTrigger(failedPerception), { reason: 'REPEATED_INTENT_FAILURE', personId: 'mia' });

 // Stale failure (> 15 min) does not trigger
 const staleFailure = { ...failedPerception, recentDecisions: [{ personId: 'mia', outcome: 'REJECTED', at: 480 }] };
 assert.equal(detectUrgentMindTrigger(staleFailure), null);
});

test('recordMindUsage separates measured and unmeasured token calls cleanly', () => {
 const m = createMindMetrics();
 recordMindUsage(m, { inputTokens: 320, outputTokens: 48 }, null);
 recordMindUsage(m, { inputTokens: null, outputTokens: null }, 'CRITICAL_HUNGER');
 recordMindUsage(m, { inputTokens: 180, outputTokens: 30 }, 'OPEN_COMMUNITY_VOTE');
 assert.equal(m.calls, 3);
 assert.equal(m.measuredCalls, 2);
 assert.equal(m.unmeasuredCalls, 1);
 assert.equal(m.inputTokens, 500);
 assert.equal(m.outputTokens, 78);
 assert.equal(m.eventTriggeredCalls, 2);
 assert.equal(m.lastTriggerReason, 'OPEN_COMMUNITY_VOTE');
});
