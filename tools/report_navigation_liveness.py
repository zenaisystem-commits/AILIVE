#!/usr/bin/env python3
"""Read-only V1/V2/V3 navigation outcome analysis for ALW long-run fixtures.

This measures journal-confirmed behavior, not unexecuted AI intent. It does not
replace WorldStore.verify() or award a 72h PASS for partial fixtures.
"""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import sqlite3
import sys
from fixture_clock import initial_minute

MARKER = 'alw-longrun-fixture-v1.json'


def position(point):
    return (point['x'], point['y']) if isinstance(point, dict) and 'x' in point and 'y' in point else None


def analyze_events(events):
    outcomes = Counter()
    blocked_causes = Counter()
    resolution_reasons = Counter()
    blocked_locations = Counter()
    plans = Counter()
    residents = defaultdict(Counter)
    waits = {}  # resident -> (start time, goal); one episode per continuous blocked route
    yield_pending = {}  # resident -> proposed exact target
    wait_episodes = Counter()
    examples = []
    previous_seq = 0
    for seq, event in events:
        if seq != previous_seq + 1:
            raise ValueError(f'Non-contiguous journal seq at {seq} (after {previous_seq})')
        previous_seq = seq
        kind = event.get('type')
        payload = event.get('payload') or {}
        person = payload.get('personId')
        if kind == 'LocalGoalChosenV2':
            if payload.get('reason') == 'YIELD':
                plans['idleYieldProposed'] += 1
                yield_pending[person] = (position(payload.get('target')), payload.get('at'))
        elif kind == 'LocalPositionAdvancedV2':
            result = payload.get('outcome')
            outcomes[result] += 1
            residents[person][result] += 1
            blocked = payload.get('blocked') or {}
            if blocked:
                blocked_causes[blocked.get('reason', 'UNKNOWN')] += 1
                resolution_reasons[blocked.get('resolution', 'UNKNOWN')] += 1
                blocked_tile = position(blocked.get('at'))
                if blocked_tile: blocked_locations[str(blocked_tile)] += 1
                if len(examples) < 8 and result in ('WAIT_BLOCKED','ABORT_BLOCKED'):
                    examples.append({'seq':seq, 'at':payload.get('at'), 'personId':person,
                                     'outcome':result, 'cause':blocked.get('reason'),
                                     'blockedBy':blocked.get('blockedBy')})
            if person in yield_pending:
                expected, requested = yield_pending.pop(person)
                if result in ('MOVED','ARRIVED') and position(payload.get('tile')) == expected:
                    plans['idleYieldMovedAsProposed'] += 1
                else:
                    plans['idleYieldNotProved'] += 1
            if result == 'WAIT_BLOCKED':
                if person not in waits:
                    waits[person] = (payload.get('at'), position(payload.get('goal')))
                    wait_episodes['started'] += 1
            elif person in waits:
                start_at, old_goal = waits.pop(person)
                if result == 'ABORT_BLOCKED':
                    wait_episodes['aborted'] += 1
                elif result in ('MOVED','ARRIVED'):
                    wait_episodes['movementAfterWait'] += 1
                    if isinstance(start_at,int) and isinstance(payload.get('at'),int):
                        if payload['at']-start_at >= 15:wait_episodes['waited15PlusMinutesBeforeMove'] += 1
                else:
                    wait_episodes['otherTermination'] += 1
    wait_episodes['stillWaiting'] = len(waits)
    plans['idleYieldStillPending'] = len(yield_pending)
    return {'eventsRead':previous_seq, 'movementOutcomes':dict(outcomes),
            'blockedCauses':dict(blocked_causes),'blockedResolutions':dict(resolution_reasons),
            'blockedHotspots':dict(blocked_locations.most_common(8)),
            'waitEpisodes':dict(wait_episodes),'idleYield':dict(plans),
            'perResident':{p:dict(ctr) for p,ctr in sorted(residents.items())},
            'examples':examples}


def report(folder):
    root = Path(folder).resolve(strict=True)
    manifest_path = root / MARKER
    if not manifest_path.is_file() or manifest_path.is_symlink():
        raise ValueError('Unsafe or missing test manifest')
    manifest = json.loads(manifest_path.read_text())
    if manifest.get('format') != 'alw-longrun-fixture-v1':
        raise ValueError('Unexpected test manifest format')
    seeds = manifest.get('seeds', [])
    if not seeds or len(seeds)>10 or any(type(s) is not int or s<0 for s in seeds) or len(set(seeds))!=len(seeds):
        raise ValueError('Bad seeds')
    result = {'targetMinutesPerSeed':manifest['minutes'],
              'runtimeFingerprint':manifest.get('codeFingerprint'), 'seeds':{},
              'note':'Movement after waiting may be a sidestep, not proof of destination arrival. Read-only event analysis; NOT a WorldStore replay audit or full-duration success claim'}
    for seed in seeds:
        path=root / f'seed-{seed}.sqlite'
        if not path.is_file() or path.is_symlink():raise ValueError(f'Unsafe or missing DB seed {seed}')
        con=sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)
        try:
            con.execute('PRAGMA query_only=ON')
            row=con.execute('SELECT current_seq,state_json FROM worlds WHERE world_id=?',('ai-living-world-main',)).fetchone()
            if not row:raise ValueError(f'World missing seed {seed}')
            seq,state_json=row
            state=json.loads(state_json)
            events=((seq,json.loads(blob)) for seq,blob in con.execute('SELECT seq,event_json FROM events WHERE world_id=? ORDER BY seq',('ai-living-world-main',)))
            detail=analyze_events(events)
            if detail['eventsRead']!=seq:raise ValueError(f'World/event seq mismatch seed {seed}')
            elapsed=state['simMinute']-initial_minute(con)
            checkpoint=(manifest.get('checkpoints') or {}).get(str(seed))
            detail['elapsedMinutes']=elapsed
            detail['checkpointMatches']=checkpoint is not None and checkpoint.get('elapsed')==elapsed and checkpoint.get('version')==seq
            detail['currentUnresolvedLocalGoals']={id:p.get('goal') for id,p in (state.get('localSpace') or {}).get('positions',{}).items() if p.get('goal')}
            result['seeds'][str(seed)]=detail
        finally: con.close()
    return result


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixture')
    args=parser.parse_args()
    try:print(json.dumps(report(args.fixture),ensure_ascii=False,indent=2))
    except (OSError,ValueError,KeyError,sqlite3.DatabaseError) as e:
        print(f'FAIL: {e}',file=sys.stderr);sys.exit(1)
