#!/usr/bin/env python3
"""Read-only audit: SQLite integrity, persisted clock and checkpoint coherence.

A journal ahead of the marker is recoverable, but NOT a completed segment.
This audit never promotes the marker or modifies the database.
"""
import argparse
import json
import pathlib
import sqlite3
import sys
from fixture_clock import initial_minute


def audit(folder):
    folder = pathlib.Path(folder).resolve(strict=True)
    marker = json.loads((folder / 'alw-longrun-fixture-v1.json').read_text())
    if marker.get('format') != 'alw-longrun-fixture-v1':
        raise ValueError('bad manifest format')
    seeds = marker['seeds']
    if not seeds or len(set(seeds)) != len(seeds):
        raise ValueError('invalid/duplicate seeds')
    if not isinstance(marker.get('minutes'), int) or marker['minutes'] < 1:
        raise ValueError('invalid target minutes')
    results = []
    for seed in seeds:
        path = folder / f'seed-{seed}.sqlite'
        if path.is_symlink() or not path.is_file():
            raise ValueError(f'unsafe or missing seed {seed}')
        con = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)
        try:
            integrity = con.execute('PRAGMA integrity_check').fetchone()[0]
            if integrity != 'ok':
                raise ValueError(f'corrupt seed {seed}: {integrity}')
            rows = con.execute('SELECT world_id,current_seq,state_json,state_hash FROM worlds').fetchall()
            if len(rows) != 1 or rows[0][0] != 'ai-living-world-main':
                raise ValueError(f'unexpected world identity/count seed {seed}')
            world_id, seq, state_json, state_hash = rows[0]
            state = json.loads(state_json)
            minute = state['simMinute'] - initial_minute(con)
            if not isinstance(minute, int) or not 0 <= minute <= marker['minutes']:
                raise ValueError(f'invalid journal clock seed {seed}: {minute}')
            if state.get('worldId') != world_id or state.get('version') != seq:
                raise ValueError(f'inconsistent world metadata seed {seed}')
            checkpoint = marker.get('checkpoints', {}).get(str(seed))
            recorded = checkpoint['elapsed'] if checkpoint else 0
            if not isinstance(recorded, int) or recorded < 0 or recorded > minute:
                raise ValueError(f'checkpoint ahead of journal seed {seed}: {recorded}>{minute}')
            if checkpoint and minute == recorded and checkpoint['stateHash'] != state_hash:
                raise ValueError(f'checkpoint hash differs from journal seed {seed}')
            results.append({'seed': seed, 'sqliteIntegrity': 'PASS',
                            'journalMinute': minute, 'checkpointMinute': recorded,
                            'unrecordedMinutes': minute-recorded,
                            'status': 'RECOVERY_REQUIRED' if minute > recorded else 'MATCH'})
        finally:
            con.close()
    return {'status': 'PASS_WITH_RECOVERY' if any(x['unrecordedMinutes'] for x in results) else 'PASS',
            'runtimeFingerprint': marker['codeFingerprint'], 'journals': results,
            'note': 'Read-only structural audit; run Node --verify-only --resume for simulation invariants before continuing.'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('fixture')
    args = parser.parse_args()
    try:
        print(json.dumps(audit(args.fixture), indent=2))
    except Exception as exc:
        print(f'FAIL: {exc}', file=sys.stderr)
        sys.exit(1)
