#!/usr/bin/env python3
"""Optional developer browser acceptance. Uses an isolated project copy, never a player save.
Requires Python Playwright and a locally installed supported Chromium browser.
Run: python3 tools/alpha-browser-smoke.py [--browser /path/to/chromium]
"""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parent.parent


def run(browser_path):
    from playwright.sync_api import sync_playwright
    with tempfile.TemporaryDirectory(prefix='alw-alpha-browser-') as temp:
        target = Path(temp) / 'app'
        def ignore(folder, names):
            skip = {'.ai-living-world', 'node_modules', 'logs', 'test-reports', '.git', '__pycache__', 'docs', 'data'}
            return [n for n in names if n in skip or n.startswith('.env')]
        shutil.copytree(ROOT, target, ignore=ignore)
        token = secrets.token_hex(24)
        env = {k: v for k, v in os.environ.items() if not k.startswith('ALW_')}
        env.update(ALW_SIM_TOKEN=token, ALW_OPEN_BROWSER='0', ALW_SANDBOX_PORT='0', ALW_AUTO_TICK_MS='60000')
        with (Path(temp) / 'server.log').open('w+') as log:
            server = subprocess.Popen(['node', 'launcher.mjs', '--alpha'], cwd=target, env=env, stdout=log, stderr=subprocess.STDOUT)
            try:
                deadline = time.monotonic() + 90
                while time.monotonic() < deadline:
                    log.seek(0)
                    match = re.search(r'Oberflaeche: (http://127\.0\.0\.1:\d+)', log.read())
                    if match:
                        break
                    if server.poll() is not None:
                        raise RuntimeError('ALPHA_SERVER_EXITED')
                    time.sleep(.1)
                else:
                    raise RuntimeError('ALPHA_SERVER_START_TIMEOUT')
                with sync_playwright() as pw:
                    browser = pw.chromium.launch(**({'executable_path': browser_path} if browser_path else {}))
                    try:
                        page = browser.new_page(viewport={'width': 1440, 'height': 900})
                        errors = []
                        page.on('pageerror', lambda error: errors.append(str(error)))
                        page.goto(match.group(1) + '/#operator=' + token, wait_until='domcontentloaded')
                        page.locator('#connection').filter(has_text='Simulation läuft').wait_for(timeout=30000)
                        assert '#' not in page.url, 'OPERATOR_FRAGMENT_NOT_REMOVED'
                        assert page.locator('#residents button.resident').count() == 6
                        assert page.locator('#cityStudio').is_hidden()
                        page.locator('#alphaViewToggle').click()
                        assert page.locator('#cityStudio').is_visible()
                        page.locator('#alphaViewToggle').click()
                        assert page.locator('#cityStudio').is_hidden()
                        page.locator('#pause').click()
                        page.wait_for_function("document.querySelector('#pause').textContent==='Fortsetzen'")
                        before = page.locator('#minute').text_content()
                        page.locator('#step').click()
                        page.wait_for_function("v=>document.querySelector('#minute').textContent!==v", arg=before)
                        page.locator('[data-testid="resident-nora"]').click()
                        page.locator('#alphaEvidenceRefresh').click()
                        page.locator('#alphaEvidenceStatus').filter(has_text='Stand:').wait_for()
                        assert 'Handwerk' in page.locator('#alphaEvidenceDetails').inner_text()
                        page.locator('[data-testid="resident-tim"]').click()
                        assert page.locator('#alphaEvidenceDetails').inner_text() == ''
                        page.locator('#alphaEvidenceRefresh').click()
                        page.locator('#alphaEvidenceStatus').filter(has_text='Stand:').wait_for()
                        assert page.locator('#inspectorTitle').inner_text() == 'Tim'
                        page.locator('#followPerson').click()
                        page.locator('#zoomIn').click()
                        assert not errors, 'BROWSER_PAGE_ERRORS'
                        result = {'status': 'PASS', 'browser': browser.version, 'checks': ['six residents', 'token fragment removed', 'life/developer views', 'pause', 'single step', 'inspector selection isolation', 'follow', 'zoom'], 'pageErrors': len(errors)}
                    finally:
                        browser.close()
            finally:
                if server.poll() is None:
                    server.terminate()
                    try:
                        server.wait(timeout=90)
                    except subprocess.TimeoutExpired:
                        server.kill()
                        server.wait()
                        raise RuntimeError('ALPHA_SERVER_SHUTDOWN_TIMEOUT')
            if server.returncode != 0:
                raise RuntimeError('ALPHA_SERVER_SHUTDOWN_FAILED')
            return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', help='Optional path to locally installed Chromium')
    args = parser.parse_args()
    try:
        print(json.dumps(run(args.browser), ensure_ascii=False))
    except Exception as exc:
        # Do not print URLs or raw exceptions containing local operator credentials.
        detail = str(exc)
        reason = 'BROWSER_LOCAL_ACCESS_BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in detail else type(exc).__name__
        print(json.dumps({'status': 'NOT_PASSED', 'reason': reason}, ensure_ascii=False))
        raise SystemExit(1)
