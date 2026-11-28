#!/usr/bin/env python3
"""Focused regression tests for the read-only long-run outcome report."""
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from report_longrun_evidence import report


class LongrunEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='alw-evidence-test-')
        self.root = Path(self.tmp.name)
        self.marker = self.root / 'alw-longrun-fixture-v1.json'
        self.db_path = self.root / 'seed-17.sqlite'
        conn = sqlite3.connect(self.db_path)
        conn.executescript('CREATE TABLE worlds(world_id TEXT, current_seq INTEGER, state_json TEXT);'
                           'CREATE TABLE events(seq INTEGER, event_json TEXT);')
        state = {'simMinute': 481, 'people': {'lea': {}, 'mia': {}, 'tim': {}}, 'life': {
            'residents': {'lea': {'hungerBase': 80, 'atMinute': 480},
                          'mia': {'hungerBase': 40, 'atMinute': 480},
                          'tim': {'hungerBase': 90, 'atMinute': 480}},
            'fridge': {'stock': {'apple': 3}}, 'consumed': {'apple': 1}}}
        events = [
          {'type': 'WorldInitialized', 'seq': 1, 'payload': {'seed': {'simMinute': 480}}, 'affectedIds': []},
          {'type': 'LocalPositionAdvancedV2', 'payload': {'outcome': 'MOVED', 'personId': 'lea'}, 'affectedIds': ['lea']},
          {'type': 'LifeFoodChangedV1', 'payload': {'entry': {'kind': 'TAKE', 'actorId': 'lea'}}, 'affectedIds': ['lea']},
          {'type': 'LifeFoodChangedV1', 'payload': {'entry': {'kind': 'EAT', 'actorId': 'lea'}}, 'affectedIds': ['lea']},
          {'type': 'GardenChangedV1', 'payload': {'record': {'type': 'PICKED', 'actorId': 'tim'}}, 'affectedIds': ['tim']},
          {'type': 'GardenChangedV1', 'payload': {'record': {'type': 'STORED', 'actorId': 'tim'}}, 'affectedIds': ['tim']},
          {'type': 'GardenChangedV1', 'payload': {'record': {'type': 'ATE', 'actorId': 'mia'}}, 'affectedIds': ['mia']},
          {'type': 'LivelihoodCompletedV2', 'payload': {'atMinute': 481}, 'affectedIds': ['tim']},
        ]
        self.marker.write_text(json.dumps({'format': 'alw-longrun-fixture-v1', 'minutes': 4320,
            'seeds': [17], 'checkpoints': {'17': {'elapsed': 1, 'version': len(events)}}}))
        conn.execute('INSERT INTO worlds VALUES(?,?,?)',
                     ('ai-living-world-main', len(events), json.dumps(state)))
        for i, item in enumerate(events, 1):
            conn.execute('INSERT INTO events VALUES(?,?)', (i, json.dumps(item)))
        conn.commit()
        conn.close()

    def tearDown(self):
        self.tmp.cleanup()

    def test_confirms_events_not_assumed_intents(self):
        before = hashlib.sha256(self.db_path.read_bytes()).hexdigest()
        details = report(str(self.root))['seeds']['17']
        self.assertEqual(details['totalEvents'], 8)
        self.assertEqual(details['confirmed']['livelihoodCompleted'], 1)
        self.assertTrue(details['checkpointMetadataMatches'])
        self.assertEqual(details['residents']['lea']['confirmedMeals'], 1)
        self.assertEqual(details['residents']['mia']['confirmedMeals'], 1)
        self.assertEqual(details['residents']['tim']['confirmedMeals'], 0)
        self.assertEqual(details['residents']['mia']['confirmedFoodTakes'], 0)
        self.assertEqual(details['confirmed']['meals'], 2)
        self.assertEqual(details['warnings']['neverConfirmedMeal'], ['tim'])
        self.assertEqual(details['residents']['lea']['confirmedMoves'], 1)
        self.assertEqual(details['residents']['lea']['hungerNow'], 80)
        self.assertEqual(details['confirmed']['cognitionIntentEvents'], 0)
        self.assertEqual(before, hashlib.sha256(self.db_path.read_bytes()).hexdigest(),
                         'Read-only analysis must not modify SQLite')

    def test_refuses_modified_counts(self):
        conn = sqlite3.connect(self.db_path)
        conn.execute('DELETE FROM events WHERE seq=4')
        conn.commit();conn.close()
        with self.assertRaisesRegex(ValueError, 'Event count mismatch'):
            report(str(self.root))

    def test_refuses_symlink_database(self):
        symlink_target = self.root / 'external.sqlite'
        self.db_path.rename(symlink_target)
        try:
            self.db_path.symlink_to(symlink_target)
        except (OSError, NotImplementedError):
            self.skipTest('Symlink unsupported')
        with self.assertRaisesRegex(ValueError, 'unsafe SQLite'):
            report(str(self.root))


if __name__ == '__main__':
    unittest.main()
