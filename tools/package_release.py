#!/usr/bin/env python3
"""Create a distributable project ZIP without credentials, worlds, or caches.

Run from project root: python tools/package_release.py /path/to/output.zip
Never run the archive packer against a directory containing unknown private files
without checking its inclusion rules first.
"""
from pathlib import Path
import os
import json
import hashlib
import subprocess
import stat
from datetime import datetime
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
IGNORE_DIRS = {'.ai-living-world', '__MACOSX', '.git', '.hg', 'logs', 'node_modules', '.venv', 'venv', '__pycache__', '.cache', '.next', '.pytest_cache', '.DS_Store', 'test-reports', '.alpha-releases', '.alpha-operation.lock'}
IGNORE_SUFFIXES = {'.sqlite', '.sqlite-shm', '.sqlite-wal', '.db', '.pem', '.key', '.log', '.pyc', '.zip'}
IGNORE_NAME = {'.env', '.env.local', '.env.production', '.env.development', '.DS_Store'}
RUNTIME_DIRS = {('simulation', 'data'), ('mind', 'data'), ('memory', 'data')}
LAUNCH_SCRIPTS = ('Starten.command',)


def should_include(path: Path) -> bool:
    p = path.relative_to(ROOT)
    parts = p.parts
    if any(segment in IGNORE_DIRS for segment in parts):
        return False
    if len(parts) >= 2 and parts[:2] in RUNTIME_DIRS:
        return False
    if len(parts) >= 2 and parts[:2] in {('docs', 'verification'), ('docs', 'archive')}:
        return False
    # Developer-agent run results are transient diagnostics, not distributable
    # source. Even JSON can contain provider output, task excerpts or account hints.
    if len(parts) >= 3 and parts[:3] == ('tools', 'developer-agent', 'data'):
        return False
    if path.is_symlink():
        raise ValueError(f'Symlink rejected from release: {p}')
    if p.as_posix() in {'simulation/runtime-build-fingerprint.json', 'RELEASE_FILES.sha256.json'}:
        return False  # Runtime fingerprint is verified; release hashes are generated anew.
    if path.name in IGNORE_NAME:
        return False
    if path.name.startswith('.env.') and path.name != '.env.example':
        return False
    if any(path.name.endswith(suffix) for suffix in IGNORE_SUFFIXES):
        return False
    if path.name.endswith(('.tmp', '.bak', '.swp')):
        return False
    if path.is_file() and path.stat().st_nlink != 1:
        raise ValueError(f'Hard link rejected from release: {p}')
    return path.is_file()


def package(out: Path):
    out = out.resolve()
    if out.is_relative_to(ROOT):
        raise ValueError('Create the release ZIP outside the source tree')
    needed = ['README.md', *LAUNCH_SCRIPTS,
              'simulation/dist/core/domain-v2.js', 'mind/service.mjs',
              'docs/PAKET_AUDIT_2026-11-19.md',
              'docs/LANGRUN_DIAGNOSE_2026-11-19.md',
              'docs/WASSER_STABILITAET_2026-11-19.md', 'web-preview/backend/server.py']
    for f in needed:
        if not (ROOT / f).is_file():
            raise FileNotFoundError(f'Missing required release file: {f}')
    # Release verification is fail-closed; the packer MUST NOT create its own
    # trust statement. Only an explicitly reviewed source+runtime build may
    # update simulation/runtime-build-fingerprint.json.
    for script in ('tools/check-architecture.mjs', 'tools/check-dispatcher-contract.mjs', 'tools/check-scoped-authority.mjs', 'tools/check-decision-ports.mjs', 'tools/check-operational-ports.mjs', 'tools/check-runtime-build.mjs', 'tools/check-project-contract.mjs', 'tools/verify-strategy-contract.mjs', 'tools/verify-learning-contract.mjs'):
        verified = subprocess.run(['node', script], cwd=ROOT, capture_output=True, text=True)
        if verified.returncode != 0:
            raise ValueError(f'Release gate failed ({script}): {verified.stderr or verified.stdout}')
    manifest = (ROOT / 'simulation/runtime-build-fingerprint.json').read_text()
    if json.loads(manifest).get('schemaVersion') != 1:
        raise ValueError('Unrecognized build fingerprint schema')
    paths = sorted(p for p in ROOT.rglob('*') if should_include(p))
    out.parent.mkdir(parents=True, exist_ok=True)
    hashes = {}
    fd, pending_name = tempfile.mkstemp(prefix='.alw-release-', suffix='.tmp', dir=out.parent)
    os.close(fd)
    pending = Path(pending_name)
    try:
        with zipfile.ZipFile(pending, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=7) as archive:
            for f in paths:
                name = f'AI_Living_World/{f.relative_to(ROOT).as_posix()}'
                meta = zipfile.ZipInfo(name, date_time=datetime.fromtimestamp(f.stat().st_mtime).timetuple()[:6])
                meta.create_system = 3
                executable = ((f.parent == ROOT and f.name in LAUNCH_SCRIPTS)
                              or (f.parent == ROOT / 'tools' / 'commands' and f.suffix == '.sh'))
                meta.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
                meta.compress_type = zipfile.ZIP_DEFLATED
                data = f.read_bytes()
                archive.writestr(meta, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=7)
                hashes[name] = hashlib.sha256(data).hexdigest()
            runtime_name = 'AI_Living_World/simulation/runtime-build-fingerprint.json'
            runtime_bytes = (ROOT / 'simulation/runtime-build-fingerprint.json').read_bytes()
            archive.writestr(runtime_name, runtime_bytes)
            hashes[runtime_name] = hashlib.sha256(runtime_bytes).hexdigest()
            manifest_name = 'AI_Living_World/RELEASE_FILES.sha256.json'
            archive.writestr(manifest_name, json.dumps(hashes, indent=2, sort_keys=True) + '\n')
        with zipfile.ZipFile(pending) as archive:
            if (archive.testzip() is not None or set(archive.namelist()) != set(hashes) | {manifest_name}
                    or any(hashlib.sha256(archive.read(name)).hexdigest() != digest for name, digest in hashes.items())):
                raise ValueError('Release archive integrity check failed')
        with pending.open('rb') as stream:
            os.fsync(stream.fileno())
        os.replace(pending, out)
    finally:
        pending.unlink(missing_ok=True)
    print(f'Wrote {out} ({len(hashes)} verified files; {out.stat().st_size} bytes)')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python tools/package_release.py /absolute/output.zip')
    package(Path(sys.argv[1]))
