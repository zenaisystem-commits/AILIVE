"""Offline regression tests for the release publisher (python -m unittest tools.test_package_release)."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from tools import package_release as pack


class ReleaseSafety(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.root = self.base / 'project'
        self.root.mkdir()
        self.addCleanup(patch.stopall)
        patch.object(pack, 'ROOT', self.root).start()
        for name in ['README.md', *pack.LAUNCH_SCRIPTS, 'simulation/dist/core/domain-v2.js', 'mind/service.mjs', 'docs/PAKET_AUDIT_2026-11-19.md', 'docs/LANGRUN_DIAGNOSE_2026-11-19.md', 'docs/WASSER_STABILITAET_2026-11-19.md', 'web-preview/backend/server.py', 'simulation/runtime-build-fingerprint.json']:
            f = self.root / name
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text('{"schemaVersion":1}' if name.endswith('.json') else 'fixture')
        patch.object(pack.subprocess, 'run', return_value=pack.subprocess.CompletedProcess([], 0, '', '')).start()

    def test_failed_publication_preserves_previous_zip(self):
        out = self.base / 'release.zip'
        out.write_bytes(b'previous release')
        with patch.object(pack.zipfile.ZipFile, 'testzip', return_value='bad-entry'):
            with self.assertRaisesRegex(ValueError, 'integrity'):
                pack.package(out)
        self.assertEqual(out.read_bytes(), b'previous release')
        self.assertFalse(list(self.base.glob('.alw-release-*')))

    def test_hardlinked_secret_rejected(self):
        secret = self.root / '.env'
        secret.write_text('fake-secret')
        os.link(secret, self.root / 'innocent.txt')
        with self.assertRaisesRegex(ValueError, 'Hard link'):
            pack.package(self.base / 'release.zip')

    def test_private_files_excluded_and_valid_zip_published(self):
        private = self.root / '.ai-living-world'
        private.mkdir()
        (private / 'OPENAI').write_text('fake-secret')
        out = self.base / 'release.zip'
        pack.package(out)
        with pack.zipfile.ZipFile(out) as z:
            self.assertIsNone(z.testzip())
            self.assertFalse(any('.ai-living-world' in n for n in z.namelist()))
            self.assertIn('AI_Living_World/RELEASE_FILES.sha256.json', z.namelist())
        self.assertFalse(list(self.base.glob('.alw-release-*')))
