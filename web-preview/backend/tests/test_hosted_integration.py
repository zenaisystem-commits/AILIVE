"""Real hosted Alpha integration. Isolated copy, no real credentials or external APIs."""
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import time

import requests

ROOT = Path(__file__).resolve().parents[3]


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def eventually(fn, timeout=40):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            result = fn()
            if result:
                return result
        except (requests.RequestException, OSError, ValueError, KeyError):
            pass
        time.sleep(.15)
    raise AssertionError('hosted condition timed out')


def test_real_hosted_crash_resume_clean_checkpoint(tmp_path):
    root = tmp_path / 'project'
    shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns('.ai-living-world', 'logs', 'test-reports', 'data', '__pycache__', '.git', '.env', '.env.local', 'simulation-host.log', '.alpha-operation.lock', 'node_modules'))
    internal, external = free_port(), free_port()
    while external == internal:
        external = free_port()
    env = {**os.environ, 'SIM_DIR':str(root), 'SIM_PORT':str(internal), 'CORS_ORIGINS':'https://trusted.example',
           'ALW_SERVE_OBSERVER':'1', 'ALW_HOSTED_PROVIDER_MODE':'offline', 'ALW_AUTO_TICK_MS':'200', 'GEMINI_API_KEY':'must-not-use',
           'RADIUM_API_KEY':'must-not-use', 'PYTHONDONTWRITEBYTECODE':'1', 'NO_PROXY':'127.0.0.1,localhost'}
    url = f'http://127.0.0.1:{external}'
    runs = root / 'logs/alpha-watchdog'
    proc = None
    out = tmp_path / 'uvicorn.log'
    def start(log):
        return subprocess.Popen(['bash', 'Starten.command', '--web'], cwd=root, env={**env, 'PORT':str(external), 'PYTHON_BIN':sys.executable}, stdout=log, stderr=log)
    def state():
        r = requests.get(url+'/api/state', timeout=2)
        return r.json() if r.status_code == 200 else None
    def stop(p):
        p.terminate()
        assert p.wait(timeout=45) in (0, -signal.SIGTERM)
    def report(d):
        return json.loads((d/'abschluss.json').read_text())
    with out.open('w') as log:
        try:
            proc = start(log)
            first = eventually(state)
            assert len(first['world']['residents']) == 6
            assert first['clock']['observationOnly'] is True
            home = requests.get(url+'/', timeout=2)
            assert home.status_code == 200 and home.url.endswith('/world/index.html?public=1')
            assert 'editor.css' in home.text
            assert requests.get(url+'/world/index.html?public=1&api=https://example.invalid', timeout=2).url.endswith('/world/index.html?public=1')
            assert requests.get(url+'/world/index.html?public=0&public=1', timeout=2).url.endswith('/world/index.html?public=1')
            assert requests.get(url+'/world/'+('x'*400)+'.js', timeout=2).status_code == 404
            module = requests.get(url+'/world/render/architecture.mjs', timeout=2)
            assert module.status_code == 200 and module.headers['content-type'].startswith('text/javascript')
            assert requests.get(url+'/textures/oak-floor.png', timeout=2).status_code == 200
            for private in ('/logs/alpha-watchdog/status.json', '/world/%2e%2e/%2e%2e/backend/server.py', '/world/render/figures.test.mjs', '/simulation/data/world.sqlite', '/world/.env'):
                assert requests.get(url+private, timeout=2).status_code == 404
            assert first['access'] == {'mode':'public-observer','operator':False}
            assert requests.get(url+'/api/alpha/operations',headers={'Authorization':'Bearer fake'},timeout=2).status_code == 403
            assert requests.post(url+'/api/advance',timeout=2).status_code == 403
            assert requests.get(f'http://127.0.0.1:{internal}/api/state',timeout=2).status_code == 401
            d = next(runs.iterdir())
            a = eventually(lambda: json.loads((d/'developer/agent-status.json').read_text()))
            assert a['provider'] == 'local' and a['requests'] == 0
            assert json.loads((d/'status.json').read_text())['developerEnabled'] is True
            # Duplicate launch must not touch world; the existing operation lock wins.
            r = subprocess.run(['bash','Starten.command','--offline'],cwd=root,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=5)
            assert r.returncode != 0 and b'ALPHA_OPERATION_LOCKED' in r.stderr
            later = eventually(lambda: (s if (s:=state()) and s['world']['simMinute'] > first['world']['simMinute'] else None))
            events = [json.loads(line) for line in (d/'watchdog.jsonl').read_text().splitlines()]
            pid = next(e['pid'] for e in events if e['kind']=='CHILD_STARTED')
            os.kill(pid,signal.SIGKILL)
            crashed = eventually(lambda: report(d))
            assert crashed['supervisor']['reason'] == 'CHILD_EXIT_ERROR' and crashed['supervisor']['clean'] is False
            assert eventually(lambda: requests.get(url+'/api/state',timeout=2).status_code == 503)
            assert len(list(runs.iterdir())) == 1
            assert eventually(lambda: not (root/'.alpha-operation.lock').exists())
            agent = json.loads((d/'developer/agent-status.json').read_text())
            assert agent['status'] == 'ENDED' and agent['signals']['CHILD_EXIT_ERROR'] == 1
            assert (d/'developer/CHILD_EXIT_ERROR.json').is_file()
            stop(proc); proc = None
            proc = start(log)
            restored = eventually(state)
            assert restored['world']['simMinute'] >= later['world']['simMinute']
            assert len(restored['world']['residents']) == 6
            new = next(x for x in runs.iterdir() if x != d)
            stop(proc); proc = None
            clean = report(new)['supervisor']
            assert clean['clean'] is True and clean['finalState']['checkpointVersion'] == clean['finalState']['version']
            assert not (root/'.alpha-operation.lock').exists()
            assert 'must-not-use' not in (root/'simulation-host.log').read_text()
            # A foreign process on the internal port must not be mistaken for our world.
            with socket.socket() as occupied:
                occupied.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                occupied.bind(('127.0.0.1', internal)); occupied.listen(1)
                proc = start(log)
                assert proc.wait(timeout=15) != 0
                proc = None
                assert not (root/'.alpha-operation.lock').exists()
                assert len(list(runs.iterdir())) == 2
                assert 'HOSTED_SUPERVISOR_NOT_READY' in out.read_text()
            # A killed HTTP parent must not leave a free-running orphan world.
            proc = start(log)
            assert eventually(state)
            third = next(x for x in runs.iterdir() if x not in (d, new))
            proc.kill(); proc.wait(timeout=10); proc = None
            orphan = eventually(lambda: report(third))['supervisor']
            assert orphan['clean'] is True and orphan['reason'] == 'OPERATOR_STOP'
            assert eventually(lambda: not (root/'.alpha-operation.lock').exists())


            print(f'Hosted crash/resume: first={first["world"]["simMinute"]}, last={later["world"]["simMinute"]}, restored={restored["world"]["simMinute"]}, final={clean["finalState"]}')
        finally:
            if proc is not None and proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=45)
                except subprocess.TimeoutExpired:
                    proc.kill(); proc.wait()
