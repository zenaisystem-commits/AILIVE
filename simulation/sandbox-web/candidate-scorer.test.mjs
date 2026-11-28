import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreResidentCandidates, formatDecisionTrace } from './candidate-scorer.mjs';

test('scoreResidentCandidates excludes unreachable options and ranks deterministically by weighted factors', () => {
 const result = scoreResidentCandidates([
  { id: 'work-1', kind: 'WORK', personId: 'lea', baseScore: 30, needPressure: 10, steps: 20, practiceCount: 1, reachable: true },
  { id: 'pantry-1', kind: 'PANTRY', personId: 'lea', baseScore: 25, needPressure: 40, steps: 6, practiceCount: 0, waitMinutes: 20, reachable: true },
  { id: 'market-1', kind: 'MARKET', personId: 'lea', baseScore: 50, needPressure: 30, steps: 4, reachable: false, rejectReason: 'DOOR_LOCKED' }
 ]);
 assert.equal(result.winner.id, 'pantry-1');
 assert.equal(result.ranked.length, 2);
 assert.equal(result.rejected.length, 1);
 assert.equal(result.rejected[0].reason, 'DOOR_LOCKED');
 assert.ok(result.winner.breakdown.travelPenalty < 0);
 assert.ok(result.winner.breakdown.needComponent === 40);

 const trace = formatDecisionTrace(result);
 assert.ok(trace.includes('Gewählt: PANTRY'));
 assert.ok(trace.includes('Zweitplatzierte Option: WORK'));
 assert.ok(trace.includes('1 nicht erreichbar/verworfen'));
});

test('scoreResidentCandidates clamps interest delta to [-12, +12] and handles all-rejected gracefully', () => {
 const clamped = scoreResidentCandidates([
  { id: 'study-1', kind: 'STUDY', personId: 'tim', baseScore: 20, interestDelta: 99, reachable: true }
 ]);
 assert.equal(clamped.winner.breakdown.interestComponent, 12);

 const empty = scoreResidentCandidates([
  { id: 'work-2', kind: 'WORK', personId: 'tim', reachable: false }
 ]);
 assert.equal(empty.winner, null);
 assert.ok(formatDecisionTrace(empty).includes('Keine ausführbare Option'));
});

test('scoreResidentCandidates applies sameContextBonus trip-chaining and rejects institutional slot conflicts', () => {
 const result = scoreResidentCandidates([
  { id: 'garden-yard', kind: 'GARDEN', personId: 'lea', baseScore: 31, steps: 6, sameContext: true, reachable: true },
  { id: 'garden-far', kind: 'GARDEN', personId: 'tim', baseScore: 33, steps: 6, sameContext: false, reachable: true },
  { id: 'work-reserved', kind: 'WORK', personId: 'sarah', baseScore: 60, steps: 2, slotConflict: true, reachable: true }
 ]);
 assert.equal(result.winner.id, 'garden-yard');
 assert.equal(result.winner.breakdown.contextBonus, 4.5);
 assert.equal(result.rejected.length, 1);
 assert.equal(result.rejected[0].reason, 'INSTITUTIONAL_SLOT_RESERVED');
 assert.ok(formatDecisionTrace(result).includes('Wegbündelung +4.5'));
});
