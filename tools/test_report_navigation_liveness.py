"""Regression tests for read-only navigation event diagnostics."""
import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from report_navigation_liveness import analyze_events, report


def event(kind, **payload):
    return {'type':kind,'payload':payload}


class NavigationLivenessTests(unittest.TestCase):
    def test_wait_move_abort_and_genuine_yield(self):
        e=[event('LocalGoalChosenV2',personId='nora',reason='YIELD',target={'x':3,'y':2},at=501),
           event('LocalPositionAdvancedV2',personId='nora',outcome='ARRIVED',tile={'x':3,'y':2},at=502),
           event('LocalPositionAdvancedV2',personId='jonas',outcome='WAIT_BLOCKED',at=503,goal={'x':2,'y':2},blocked={'reason':'AGENT','blockedBy':'nora'}),
           event('LocalPositionAdvancedV2',personId='jonas',outcome='MOVED',at=505,goal={'x':2,'y':2}),
           event('LocalPositionAdvancedV2',personId='tim',outcome='WAIT_BLOCKED',at=506,goal={'x':4,'y':2},blocked={'reason':'GEOMETRY'}),
           event('LocalPositionAdvancedV2',personId='tim',outcome='ABORT_BLOCKED',at=510,goal=None,blocked={'reason':'GEOMETRY'})]
        out=analyze_events(enumerate(e,1))
        self.assertEqual(out['idleYield']['idleYieldMovedAsProposed'],1)
        self.assertEqual(out['waitEpisodes']['movementAfterWait'],1)
        self.assertEqual(out['waitEpisodes']['aborted'],1)
        self.assertEqual(out['blockedCauses']['AGENT'],1)
        self.assertEqual(out['blockedCauses']['GEOMETRY'],2)

    def test_rejects_skipped_event(self):
        with self.assertRaisesRegex(ValueError,'Non-contiguous'):
            analyze_events([(1,event('WorldInitialized')),(3,event('HostTimeAdvanced'))])

    def test_file_readonly_and_partial_marker_not_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/'alw-longrun-fixture-v1.json').write_text(json.dumps({'format':'alw-longrun-fixture-v1','minutes':4320,'seeds':[17],
                'codeFingerprint':'abc','checkpoints':{'17':{'elapsed':1,'version':2}}}))
            db=root/'seed-17.sqlite'
            con=sqlite3.connect(db)
            con.executescript('CREATE TABLE worlds(world_id TEXT,current_seq INTEGER,state_json TEXT);CREATE TABLE events(world_id TEXT,seq INTEGER,event_json TEXT);')
            state={'simMinute':481,'localSpace':{'positions':{'nora':{'goal':None}}}}
            con.execute('INSERT INTO worlds VALUES(?,?,?)',('ai-living-world-main',2,json.dumps(state)))
            for idx, evt in enumerate([dict(event('WorldInitialized',seed={'simMinute':480}),seq=1),event('HostTimeAdvanced',toMinute=481)],1):
                con.execute('INSERT INTO events VALUES(?,?,?)',('ai-living-world-main',idx,json.dumps(evt)))
            con.commit();con.close()
            before=hashlib.sha256(db.read_bytes()).hexdigest()
            x=report(root)
            self.assertEqual(x['seeds']['17']['elapsedMinutes'],1)
            self.assertTrue(x['seeds']['17']['checkpointMatches'])
            self.assertNotIn('PASS',x)
            self.assertEqual(hashlib.sha256(db.read_bytes()).hexdigest(),before)

if __name__=='__main__':unittest.main()
