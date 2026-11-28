# Isolated regression: SimulationHost owns one supervised POSIX session; no restart or unrelated process control.
# Uses a fake launcher.mjs in a tmp dir; never touches /app/sim or the preview engine.
import asyncio
import json
import os
import stat
import subprocess
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import simulation_host  # noqa: E402
from simulation_host import SimulationHost  # noqa: E402

FAKE = r"""
import fs from 'fs';
const mode=process.env.FAKE_MODE||'';
console.log('fake launcher ready');
if(mode==='exit'){setTimeout(()=>process.exit(3),100);}
else{
 process.on('SIGTERM',()=>{if(mode==='ignore')return;fs.writeFileSync('sigterm.txt','1');process.exit(0);});
 setInterval(()=>{},1000);
}
// Publish readiness atomically only after installing the signal handler.
fs.writeFileSync('argv.tmp',JSON.stringify({argv:process.argv.slice(2),env:process.env,cwd:process.cwd(),pid:process.pid}));
fs.renameSync('argv.tmp','argv.json');
fs.writeSync(Number(process.env.ALW_HOSTED_READY_FD),'READY\n');
"""


@pytest.fixture
def simdir(tmp_path, monkeypatch):
    (tmp_path / "tools").mkdir()
    (tmp_path / "tools/alpha-hosted.mjs").write_text(FAKE)
    (tmp_path / "package.json").write_text('{"type":"commonjs"}')
    monkeypatch.setenv("GEMINI_API_KEY", "TEST_should_not_leak")
    monkeypatch.setenv("ALW_SIM_TOKEN", "TEST_operator_token_should_not_leak")
    monkeypatch.setenv("MONGO_URL", "mongodb://TEST")
    return tmp_path


def _wait_file(p, t=5.0):
    async def w():
        for _ in range(int(t / 0.05)):
            if p.exists() and p.stat().st_size:
                return True
            await asyncio.sleep(0.05)
        return False
    return w()


def test_start_exact_child_minimal_env_and_clean_stop(simdir):
    decoy = subprocess.Popen(["node", "-e", "setInterval(()=>{},1000)", "launcher.mjs", "--alpha-observe"])
    try:
        async def go():
            h = SimulationHost(simdir, 45555)
            await h.start()
            assert await _wait_file(simdir / "argv.json")
            info = json.loads((simdir / "argv.json").read_text())
            assert info["argv"] == []
            assert info["env"]["ALW_HOSTED_BRIDGE_TOKEN"] == h.bridge_token
            assert info["env"]["ALW_HOSTED_PROVIDER_MODE"] == "offline"
            assert os.path.realpath(info["cwd"]) == os.path.realpath(simdir)
            assert info["env"]["ALW_SANDBOX_PORT"] == "45555" and info["env"]["ALW_OPEN_BROWSER"] == "0"
            for leaked in ("GEMINI_API_KEY", "ALW_SIM_TOKEN", "MONGO_URL"):
                assert leaked not in info["env"]
            assert h.running
            with pytest.raises(RuntimeError):
                await h.start()
            await h.stop()
            assert not h.running and h.process.returncode == 0
            assert (simdir / "sigterm.txt").exists()
        asyncio.run(go())
        mode = stat.S_IMODE((simdir / "simulation-host.log").stat().st_mode)
        assert mode == 0o600
        assert "fake launcher ready" in (simdir / "simulation-host.log").read_text()
        assert decoy.poll() is None, "unrelated launcher-like process was killed"
    finally:
        decoy.kill()
        decoy.wait()


def test_no_auto_restart_on_exit(simdir, monkeypatch):
    monkeypatch.setenv("FAKE_MODE", "exit")
    # FAKE_MODE is not in the host env allowlist; inject via a launcher wrapper instead.
    (simdir / "tools/alpha-hosted.mjs").write_text(FAKE.replace("const mode=process.env.FAKE_MODE||'';", "const mode='exit';"))

    async def go():
        h = SimulationHost(simdir, 45556)
        await h.start()
        first = h.process.pid
        await asyncio.sleep(1.5)
        assert not h.running and h.process.returncode == 3
        assert h.process.pid == first
        await h.stop()  # must not hang or raise on already-exited child
    asyncio.run(go())


def test_stop_kills_only_own_child_after_timeout(simdir, monkeypatch):
    (simdir / "tools/alpha-hosted.mjs").write_text(FAKE.replace("const mode=process.env.FAKE_MODE||'';", "const mode='ignore';"))
    real_wait_for = asyncio.wait_for

    async def short(aw, timeout):
        return await real_wait_for(aw, timeout=min(timeout, 1.0))
    monkeypatch.setattr(simulation_host.asyncio, "wait_for", short)
    decoy = subprocess.Popen(["node", "-e", "process.on('SIGTERM',()=>{});setInterval(()=>{},1000)"])
    try:
        async def go():
            h = SimulationHost(simdir, 45557)
            await h.start()
            assert await _wait_file(simdir / "argv.json")
            await h.stop()
            assert not h.running and h.process.returncode is not None and h.process.returncode < 0
        asyncio.run(go())
        assert decoy.poll() is None
    finally:
        decoy.kill()
        decoy.wait()


def test_start_failure_missing_dir_raises_without_side_effects(tmp_path):
    async def go():
        h = SimulationHost(tmp_path / "missing", 45558)
        with pytest.raises(Exception):
            await h.start()
        assert not h.running
        await h.stop()
    asyncio.run(go())


def test_host_source_has_no_global_process_control():
    src = open(simulation_host.__file__).read() + open(os.path.join(os.path.dirname(simulation_host.__file__), "server.py")).read()
    for bad in ("pkill", "pgrep", "killall", "psutil", "shell=True", "create_task(self.start"):
        assert bad not in src.replace("kein automatischer Neustart", ""), bad


def test_live_mode_explicit_allowlist(simdir, monkeypatch):
    monkeypatch.setenv("ALW_HOSTED_PROVIDER_MODE", "live")
    monkeypatch.setenv("RADIUM_API_KEY", "test-radium")
    monkeypatch.setenv("ALW_DEVELOPER_TEST_IMAGE", "forbidden-image")
    h = SimulationHost(simdir, 45559)
    env = h.environment(10)
    assert env["RADIUM_API_KEY"] == "test-radium"
    assert env["GEMINI_API_KEY"] == "TEST_should_not_leak"
    assert "ALW_DEVELOPER_TEST_IMAGE" not in env and "MONGO_URL" not in env
    assert "ALW_SIM_TOKEN" not in env
    monkeypatch.setenv("ALW_HOSTED_PROVIDER_MODE", "typo")
    with pytest.raises(ValueError):
        h.environment(10)


def test_missing_ready_signal_fails_closed(simdir):
    (simdir / "tools/alpha-hosted.mjs").write_text("process.exit(4);")
    async def go():
        h = SimulationHost(simdir, 45559)
        with pytest.raises(RuntimeError):
            await h.start()
        assert not h.running
    asyncio.run(go())


@pytest.mark.parametrize("name,value,error", [
    ("GEMINI_API_KEY", "", "HOSTED_LIVE_KEY_REQUIRED_OR_INVALID"),
    ("GEMINI_API_KEY", "short", "HOSTED_LIVE_KEY_REQUIRED_OR_INVALID"),
    ("GEMINI_API_KEY", "invalid key 123", "HOSTED_LIVE_KEY_REQUIRED_OR_INVALID"),
    ("ALW_ALPHA_GEMINI_DAILY", "101", "INVALID_ALPHA_GEMINI_DAILY"),
    ("ALW_ALPHA_GEMINI_DAILY", "1.5", "INVALID_ALPHA_GEMINI_DAILY"),
    ("ALW_DEVELOPER_BUDGET_USD", "NaN", "INVALID_DEVELOPER_BUDGET"),
    ("ALW_DEVELOPER_BUDGET_USD", "0_1", "INVALID_DEVELOPER_BUDGET"),
    ("ALW_DEVELOPER_BUDGET_USD", "2.01", "INVALID_DEVELOPER_BUDGET"),
])
def test_live_config_fails_before_spawn(simdir, monkeypatch, name, value, error):
    monkeypatch.setenv("ALW_HOSTED_PROVIDER_MODE", "live")
    monkeypatch.delenv("RADIUM_API_KEY", raising=False)
    monkeypatch.setenv(name, value)
    async def go():
        host = SimulationHost(simdir, 45559)
        with pytest.raises(ValueError, match=error):
            await host.start()
        assert host.process is None and not (simdir / "simulation-host.log").exists()
    asyncio.run(go())
