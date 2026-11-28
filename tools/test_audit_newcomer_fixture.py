import unittest
from audit_newcomer_fixture import summarize, audit
import tempfile
import pathlib
import sqlite3
import json


def event(seq, typ, minute, payload, affected=()):
    return dict(seq=seq,type=typ,simMinute=minute,payload=payload,affectedIds=list(affected))


def state():
    return dict(simMinute=1500,version=6,people={'lea':{},'tessa':{}},
                founderAuthority={'founderIds':['lea'],'mandates':{}},
                livelihood={'completed':[{'id':'c','actorId':'tessa','payCents':2400}]})


class AuditTests(unittest.TestCase):
    def test_only_actual_post_admission_receipts(self):
        events=[event(1,'LifeFoodChangedV1',1,{'entry':{'actorId':'tessa','kind':'EAT','food':'bread'}}),
                event(2,'ResidentAdmittedV1',100,{'contactId':'tessa','unit':{'bedId':'b'}}),
                event(3,'LifeFoodChangedV1',101,{'entry':{'actorId':'tessa','kind':'TAKE','food':'bread'}}),
                event(4,'GardenChangedV1',102,{'record':{'actorId':'tessa','type':'ATE','quantity':1}}),
                event(5,'WaterChangedV1',103,{'entry':{'actorId':'tessa','kind':'DEPOSITED','quantity':10}}),
                event(6,'LivelihoodCompletedV2',104,{'commissionId':'c'},['tessa'])]
        a=summarize(state(),events)['newcomers'][0]
        self.assertEqual(a['meals'],[{'minute':102,'kind':'garden','quantity':1}])
        self.assertEqual(a['waterDeposited'],10)
        self.assertEqual(a['grossCommissionCentsFromRetainedReceipts'],2400)
        self.assertFalse(a['fullDayObserved'])
    def test_no_admission_is_not_a_service_pass(self):
        r=summarize(state(),[])
        self.assertEqual(r['newcomers'],[])
        self.assertFalse(r['cottageOccupied'])
        self.assertEqual(r['canonicalReplay'],'NOT_RUN_BY_THIS_TOOL')
    def test_nonfounder_mandate_rejected(self):
        s=state();s['founderAuthority']['mandates']['tessa']={'PROCUREMENT':1000}
        with self.assertRaises(ValueError):
            summarize(s,[event(1,'ResidentAdmittedV1',100,{'contactId':'tessa','unit':{'bedId':'b'}})])
    def test_archived_income_not_invented(self):
        s=state();s['livelihood']['completed']=[]
        a=summarize(s,[event(1,'ResidentAdmittedV1',100,{'contactId':'tessa','unit':{'bedId':'b'}}),event(2,'LivelihoodCompletedV2',104,{'commissionId':'c'},['tessa'])])['newcomers'][0]
        self.assertEqual(a['archivedCommissionCount'],1)
        self.assertEqual(a['grossCommissionCentsFromRetainedReceipts'],0)

    def test_file_audit_checks_sequence_and_keeps_database_unchanged(self):
        with tempfile.TemporaryDirectory() as folder:
            path=pathlib.Path(folder)/'fixture.sqlite'
            con=sqlite3.connect(path)
            con.executescript('CREATE TABLE worlds(world_id,current_seq,state_json,state_hash);CREATE TABLE events(world_id,seq,event_json);')
            s=state();s.update(worldId='ai-living-world-main',version=1)
            con.execute('INSERT INTO worlds VALUES(?,?,?,?)',(s['worldId'],1,json.dumps(s),'fixture-hash'))
            e=event(1,'ResidentAdmittedV1',100,{'contactId':'tessa','unit':{'bedId':'b'}});e['worldId']=s['worldId']
            con.execute('INSERT INTO events VALUES(?,?,?)',(s['worldId'],1,json.dumps(e)));con.commit();con.close()
            before=path.read_bytes()
            self.assertEqual(audit(path)['storedStateHash'],'fixture-hash')
            self.assertEqual(path.read_bytes(),before)
            con=sqlite3.connect(path);con.execute('UPDATE events SET seq=2');con.commit();con.close()
            with self.assertRaises(ValueError):audit(path)

if __name__=='__main__':unittest.main()
