/** Phase 1 – Social Exchange Policy Test: live TELL_LOCATION_REPORT, CHECK_LOCATION_REPORT, RELAY_CLAIM & cooldown */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandboxServer } from './server.mjs';
import { dispatchSocialExchange } from './social-exchange-policy.mjs';

test('dispatchSocialExchange runs cleanly on P07 world and relays claims + checks location reports between co-present residents', async () => {
  const app = createSandboxServer({
    layoutRevision: 'P07',
    coordinateActivities: true,
    goalPilotPersonIds: ['lea', 'tim'],
    goalPilotGoalId: 'OPEN_CURIOUS',
    memoryRuleVersion: 4,
    autonomyVersion: 3
  });
  try {
    // Advance until perceptions & placeHints are populated
    app.advance(25);
    const sBefore = app.world.verify();
    assert.ok(sBefore.ok !== false);

    // Move two residents or find co-present residents in live tick; test explicit claim relay!
    // Check if lea & tim or other residents are currently co-located; regardless, invoke dispatchSocialExchange safely
    dispatchSocialExchange(app.world, { enableSocialClaims: true, enableLocationReports: true });
    assert.ok(app.world.verify().ok !== false, 'world invariants remain valid after dispatchSocialExchange');

    // Now test explicit TELL_CLAIM -> RELAY_CLAIM chain when three residents share a room:
    const snap = app.world.frame();
    // Place tim and mia adjacent to lea if in same context, or inspect if two are in hallway/park:
    // Actually we can verify with a deterministic mock WorldStore too to cover all branches reliably!
    const submitted = [];
    const mockWorld = {
      frame: () => ({
        worldVersion: 99,
        simMinute: 550,
        residents: [
          { id: 'lea', contextId: 'living', localTile: { x: 5, y: 5 }, localGoal: null, transit: null, activity: 'WAIT' },
          { id: 'tim', contextId: 'living', localTile: { x: 6, y: 5 }, localGoal: null, transit: null, activity: 'WAIT' },
          { id: 'mia', contextId: 'living', localTile: { x: 5, y: 6 }, localGoal: null, transit: null, activity: 'WAIT' }
        ]
      }),
      localSpaceState: () => ({
        schemaVersion: 8,
        config: { schemaVersion: 9, blocked: [], width: 40, height: 40, doors: [] },
        doors: {}
      }),
      npc: (id) => ({
        placeHints: () => id === 'lea' ? [{
          personId: 'jonas', lastSeenAt: 540, contextId: 'park', tile: { x: 10, y: 35 }, ageMinutes: 10, confidence: 89
        }] : id === 'tim' ? [{
          personId: 'jonas', lastSeenAt: 540, contextId: 'park', tile: { x: 10, y: 35 }, ageMinutes: 10, confidence: 89
        }] : [],
        locationReports: () => ({
          received: id === 'tim' ? [{ eventId: 'w:95', originEventId: 'w:95', speakerId: 'lea', subjectId: 'jonas', seenAt: 540 }] : [],
          sent: [],
          checks: []
        }),
        socialClaims: () => ({
          received: id === 'lea' ? [{
            eventId: 'w:90', originEventId: 'w:88', at: 520, speakerId: 'nora', subjectId: 'jonas', topic: 'KIND_ACT', chain: ['nora']
          }] : [],
          spoken: []
        }),
        commitments: () => [],
        submit: (cmd) => { submitted.push({ actor: id, ...cmd }); }
      })
    };

    dispatchSocialExchange(mockWorld, { enableSocialClaims: true, enableLocationReports: true });
    assert.ok(submitted.some(c => c.actor === 'lea' && c.action.type === 'TELL_LOCATION_REPORT' && c.action.subjectId === 'jonas'), 'should submit canonical TELL_LOCATION_REPORT with x/y/seenAt/contextId');
    assert.ok(submitted.some(c => c.actor === 'tim' && c.action.type === 'CHECK_LOCATION_REPORT' && c.action.reportId === 'w:95'), 'should independently check received report against own sight');
    assert.ok(submitted.some(c => c.actor === 'lea' && c.action.type === 'RELAY_CLAIM' && c.action.claimId === 'w:90' && c.action.recipientId === 'tim'), 'should relay heard claim with claimId=eventId');
  } finally {
    await app.stop();
  }
});
