#!/usr/bin/env python3
"""Read-only evidence report for a verified long-run fixture.

This is observational: it does not replace the engine's full journal replay or
prove external-model activity. SQLite is opened read-only and no user save is used.
"""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
from fixture_clock import initial_minute
import sqlite3
import sys

MARKER = 'alw-longrun-fixture-v1.json'


def one_seed(root: Path, seed: int, checkpoint: dict):
    db = root / f'seed-{seed}.sqlite'
    if not db.is_file() or db.is_symlink():
        raise ValueError(f'Missing or unsafe SQLite test journal for seed {seed}')
    conn = sqlite3.connect(f'file:{db.as_posix()}?mode=ro', uri=True)
    conn.execute('PRAGMA query_only = ON')
    try:
        row = conn.execute('SELECT current_seq, state_json FROM worlds WHERE world_id=?',
                           ('ai-living-world-main',)).fetchone()
        if not row:
            raise ValueError(f'Missing canonical world for seed {seed}')
        seq, state_json = row
        state = json.loads(state_json)
        elapsed = state['simMinute'] - initial_minute(conn)
        counts = Counter()
        moved = Counter()
        eaten = Counter()
        taken = Counter()
        contacts = Counter()
        blocked = Counter()
        water_actions = Counter()
        intent_results = Counter()
        for (event_json,) in conn.execute('SELECT event_json FROM events ORDER BY seq'):
            event = json.loads(event_json)
            kind = event['type']
            counts[kind] += 1
            payload = event['payload']
            if kind == 'LocalPositionAdvancedV2' and payload.get('outcome') == 'MOVED':
                moved[payload['personId']] += 1
            elif kind == 'LocalPositionAdvancedV2' and payload.get('outcome') == 'ABORT_BLOCKED':
                blocked[payload['personId']] += 1
            elif kind == 'WaterChangedV1':
                water_actions[payload.get('entry', {}).get('kind', 'UNKNOWN')] += 1
            elif kind == 'CognitionIntentChangedV1':
                intent_results[payload.get('entry', {}).get('status', 'UNKNOWN')] += 1
            elif kind == 'LifeFoodChangedV1':
                entry = payload.get('entry', {})
                if entry.get('kind') == 'EAT':
                    eaten[entry['actorId']] += 1
                elif entry.get('kind') == 'TAKE':
                    taken[entry['actorId']] += 1
            elif kind == 'GardenChangedV1':
                record = payload.get('record', {})
                if record.get('type') == 'ATE':
                    eaten[record['actorId']] += 1
            elif kind == 'ContactCompletedV2':
                for actor_id in event['affectedIds']:
                    contacts[actor_id] += 1
        if sum(counts.values()) != seq:
            raise ValueError(f'Event count mismatch for seed {seed}: {sum(counts.values())} != {seq}')
        life = state.get('life') or {}
        current_hunger = {id_: max(0, min(100, r['hungerBase'] +
                  (state['simMinute'] - r['atMinute']) // 30))
                  for id_, r in (life.get('residents') or {}).items()}
        residents = sorted(state['people'])
        return {
            'seed': seed, 'simulatedMinutes': elapsed, 'totalEvents': seq,
            'checkpointMetadataMatches': checkpoint is not None and checkpoint['elapsed'] == elapsed
                and checkpoint['version'] == seq,
            'residents': {r: {'hungerNow': current_hunger.get(r),
                'confirmedMoves': moved[r], 'confirmedMeals': eaten[r],
                'confirmedFoodTakes': taken[r], 'confirmedContactCompletions': contacts[r],
                'abortedBlockedRoutes': blocked[r]}
                for r in residents},
            'confirmed': {'timeAdvances': counts['HostTimeAdvanced'],
                          'moveSteps': sum(moved.values()),
                          'meals': sum(eaten.values()),
                          'contactsCompleted': counts['ContactCompletedV2'],
                          'livelihoodCompleted': counts['LivelihoodCompletedV1'] + counts['LivelihoodCompletedV2'],
                          'gardenStateChangeEvents': counts['GardenChangedV1'],
                          'waterExtractedEvents': water_actions['EXTRACTED'],
                          'waterDepositedEvents': water_actions['DEPOSITED'],
                          'cognitionIntentEvents': sum(n for name, n in counts.items()
                                                       if name.startswith('CognitionIntent'))},
            'warnings': {'hunger90Plus': [id_ for id_, h in sorted(current_hunger.items()) if h >= 90],
                         'neverConfirmedMeal': [id_ for id_ in sorted(residents) if eaten[id_] == 0]},
            'food': {'fridgeStock': life.get('fridge', {}).get('stock'),
                     'consumed': life.get('consumed')},
            'water': {'wellAvailable': (state.get('water') or {}).get('waterAvailable'),
                      'canisterWater': (state.get('water') or {}).get('canisterWater'),
                      'houseCareWater': (state.get('houseCare') or {}).get('waterRemaining'),
                      'taskPhase': ((state.get('water') or {}).get('task') or {}).get('phase'),
                      'confirmedActions': dict(water_actions)},
            'cognitionIntentStatuses': dict(intent_results),
            'caveat': 'Read-only observation; marker version/minute match is not a hash check, an independent replay, or a live provider test'
        }
    finally:
        conn.close()


def report(folder: str):
    root = Path(folder).resolve(strict=True)
    marker_path = root / MARKER
    if marker_path.is_symlink():
        raise ValueError('Unsafe fixture manifest symlink')
    marker = json.loads(marker_path.read_text())
    if marker.get('format') != 'alw-longrun-fixture-v1':
        raise ValueError('Not an ALW long-run fixture')
    seeds = marker['seeds']
    if not seeds or len(seeds) > 10 or any(type(s) is not int or s < 0 for s in seeds):
        raise ValueError('Invalid fixture seed list')
    return {'targetMinutesPerSeed': marker['minutes'],
            'seeds': {str(seed): one_seed(root, seed, marker.get('checkpoints', {}).get(str(seed)))
                      for seed in seeds}}


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('fixture', help='Path under /tmp from verify-long-run.mjs --state-dir')
    args = cli.parse_args()
    try:
        print(json.dumps(report(args.fixture), indent=2, ensure_ascii=False))
    except (OSError, ValueError, KeyError, sqlite3.DatabaseError, json.JSONDecodeError) as exc:
        print(f'FAIL: {exc}', file=sys.stderr)
        sys.exit(1)
