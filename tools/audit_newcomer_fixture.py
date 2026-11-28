#!/usr/bin/env python3
"""Read-only newcomer evidence from a single isolated test journal.

Counts actual receipts, not decisions or sampled intentions. This is NOT a
canonical replay and cannot authorize a release or prove long-term wellbeing.
"""
import argparse
import json
import pathlib
import sqlite3
from contextlib import closing


def summarize(state, events):
    end = state['simMinute']
    founders = set(state['founderAuthority']['founderIds'])
    admissions = {}
    for event in events:
        p = event['payload']
        typ = event['type']
        minute = event['simMinute']
        if typ == 'ResidentAdmittedV1':
            actor = p['contactId']
            if actor in admissions or actor in founders:
                raise ValueError('duplicate or founder admission')
            admissions[actor] = dict(residentId=actor, admittedAt=minute,
                admissionSequence=event['seq'], unit=p['unit'], meals=[], care=[],
                bedStayChoices=0, waterDeposited=0, constructionMinutes=0,
                completedCommissionIds=[])
            continue
        entry = p.get('entry', {})
        record = p.get('record', {})
        for actor, a in admissions.items():
            if minute < a['admittedAt']:
                raise ValueError('non-monotonic admission evidence')
            if typ == 'LifeFoodChangedV1' and entry.get('actorId') == actor and entry.get('kind') == 'EAT':
                a['meals'].append(dict(minute=minute, kind=entry['food']))
            elif typ == 'GardenChangedV1' and record.get('actorId') == actor and record.get('type') == 'ATE':
                a['meals'].append(dict(minute=minute, kind='garden', quantity=record['quantity']))
            elif typ == 'HouseCareCompletedV1' and p.get('personId') == actor:
                a['care'].append(dict(minute=minute, kind=p['kind'], waterConsumed=p['waterConsumed']))
            elif typ == 'LocalGoalChosenV2' and p.get('personId') == actor and p.get('landmarkId') == a['unit']['bedId'] and p.get('choice') == 'STAY':
                a['bedStayChoices'] += 1
            elif typ == 'WaterChangedV1' and entry.get('actorId') == actor and entry.get('kind') == 'DEPOSITED':
                a['waterDeposited'] += entry['quantity']
            elif typ == 'ConstructionWorkMinuteConfirmedV2' and actor in event.get('affectedIds', []):
                a['constructionMinutes'] += 1
            elif typ in ('LivelihoodCompletedV1', 'LivelihoodCompletedV2') and actor in event.get('affectedIds', []):
                a['completedCommissionIds'].append(p['commissionId'])
    for actor, a in admissions.items():
        a['observedMinutes'] = end - a['admittedAt']
        a['fullDayObserved'] = a['observedMinutes'] >= 1440
        receipts = {r['id']:r for r in state['livelihood']['completed'] if r['actorId'] == actor}
        if len(set(a['completedCommissionIds'])) != len(a['completedCommissionIds']):
            raise ValueError('duplicate commission completion')
        a['archivedCommissionCount'] = sum(id not in receipts for id in a['completedCommissionIds'])
        a['grossCommissionCentsFromRetainedReceipts'] = sum(receipts[id]['payCents'] for id in a['completedCommissionIds'] if id in receipts)
        a['founderMandates'] = state['founderAuthority']['mandates'].get(actor, {})
        if a['founderMandates']:
            raise ValueError('nonfounder mandate found')
    return {'worldVersion':state['version'], 'simMinute':end, 'founderIds':sorted(founders),
        'population':len(state['people']), 'cottageOccupied':bool((state.get('cottage') or {}).get('residentId')),
        'newcomers':list(admissions.values()), 'canonicalReplay':'NOT_RUN_BY_THIS_TOOL'}


def audit(path):
    path = pathlib.Path(path).resolve(strict=True)
    with closing(sqlite3.connect(path.as_uri()+'?mode=ro', uri=True)) as con:
        con.execute('PRAGMA query_only=ON')
        con.execute('BEGIN')
        if con.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise ValueError('SQLite quick_check failed')
        world, seq, raw, state_hash = con.execute('SELECT world_id,current_seq,state_json,state_hash FROM worlds').fetchone()
        if world != 'ai-living-world-main' or con.execute('SELECT count(*) FROM worlds').fetchone()[0] != 1:
            raise ValueError('unexpected world count or ID')
        state=json.loads(raw)
        if state['worldId'] != world or state['version'] != seq:
            raise ValueError('inconsistent projection metadata')
        def events():
            count = 0
            for row_seq, event_json in con.execute('SELECT seq,event_json FROM events WHERE world_id=? ORDER BY seq',(world,)):
                count += 1
                event=json.loads(event_json)
                if row_seq != count or event['seq'] != row_seq or event['worldId'] != world:
                    raise ValueError('inconsistent journal sequence')
                yield event
            if count != seq:
                raise ValueError('journal/projection version mismatch')
        return {**summarize(state, events()), 'storedStateHash':state_hash}


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('database', nargs='+', help='Isolated test databases, not production saves')
    args=parser.parse_args()
    print(json.dumps({'result':'OBSERVATION_ONLY','runs':[audit(p) for p in args.database]},indent=2))
