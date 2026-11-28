#!/usr/bin/env python3
"""Read-only per-seed SQLite size and journal growth diagnostic; no game mutations."""
import argparse, json, sqlite3, pathlib, sys

def profile(folder):
    root=pathlib.Path(folder).resolve()
    marker=json.loads((root/'alw-longrun-fixture-v1.json').read_text())
    result={'runtimeFingerprint':marker['codeFingerprint'],'seeds':{}}
    for seed in marker['seeds']:
        db=root/f'seed-{seed}.sqlite'
        if not db.is_file() or db.is_symlink(): raise ValueError(f'Unsafe/missing DB for seed {seed}')
        conn=sqlite3.connect(f'file:{db}?mode=ro',uri=True)
        try:
            integrity=conn.execute('PRAGMA integrity_check').fetchone()[0]
            if integrity!='ok': raise ValueError(f'SQLite integrity failure seed {seed}: {integrity}')
            tables={row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if not {'events','commands','snapshots'}.issubset(tables): raise ValueError(f'Missing journal tables seed {seed}')
            counts={table:conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0] for table in ('events','commands','snapshots','verified_checkpoints')}
            marker_min=marker.get('checkpoints',{}).get(str(seed),{}).get('elapsed',0)
            result['seeds'][str(seed)]={'markerMinute':marker_min,'counts':counts,'dbBytes':db.stat().st_size,
                'walBytes':(root/f'seed-{seed}.sqlite-wal').stat().st_size if (root/f'seed-{seed}.sqlite-wal').exists() else 0,
                'journalEventsPerConfirmedMinute':round(counts['events']/marker_min,2) if marker_min else None,'integrity':'PASS'}
        finally: conn.close()
    return result
if __name__=='__main__':
    try:
        p=argparse.ArgumentParser();p.add_argument('fixture');args=p.parse_args()
        print(json.dumps(profile(args.fixture),indent=2))
    except (ValueError,sqlite3.DatabaseError,OSError,KeyError,json.JSONDecodeError) as exc:
        print(f'FAIL: {exc}',file=sys.stderr);sys.exit(1)
