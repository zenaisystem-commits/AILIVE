"""Unit cases for reading the initial minute from a canonical event, not 480."""
import json
import sqlite3
import unittest
from fixture_clock import initial_minute


class InitialMinuteTests(unittest.TestCase):
    def setUp(self):
        self.con = sqlite3.connect(':memory:')
        self.con.execute('CREATE TABLE events(seq INTEGER PRIMARY KEY,event_json TEXT NOT NULL)')

    def tearDown(self):
        self.con.close()

    def seed(self, kind='WorldInitialized', minute=620):
        record = {'seq': 1, 'type': kind, 'payload': {'seed': {'simMinute': minute}}}
        self.con.execute('INSERT INTO events VALUES(1, ?)', (json.dumps(record),))

    def test_nonstandard_start(self):
        self.seed(minute=620)
        self.assertEqual(initial_minute(self.con), 620)

    def test_rejects_missing_and_invalid_initial_event(self):
        with self.assertRaises(ValueError):
            initial_minute(self.con)
        self.seed(kind='HostTimeAdvanced')
        with self.assertRaises(ValueError):
            initial_minute(self.con)


if __name__ == '__main__':
    unittest.main()
