"""Own a supervised hosted Alpha in a dedicated POSIX session; never restart it."""
import asyncio
import logging
import math
import os
import re
import secrets
import signal
from pathlib import Path

logger = logging.getLogger("alw.host")


class SimulationHost:
    def __init__(self, directory: Path, port: int) -> None:
        self.directory = directory
        self.port = port
        self.bridge_token = secrets.token_hex(32)
        self.process: asyncio.subprocess.Process | None = None
        self.watcher: asyncio.Task[None] | None = None
        self.stopping = False
        self.ready = False

    @property
    def running(self) -> bool:
        return self.ready and self.process is not None and self.process.returncode is None

    def environment(self, ready_fd: int) -> dict[str, str]:
        names = ("PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "ALW_AUTO_TICK_MS")
        env = {name: os.environ[name] for name in names if name in os.environ}
        mode = os.environ.get("ALW_HOSTED_PROVIDER_MODE", "offline")
        if mode not in {"offline", "live"}:
            raise ValueError("INVALID_HOSTED_PROVIDER_MODE")
        if mode == "live":
            for name in ("GEMINI_API_KEY", "RADIUM_API_KEY", "ALW_ALPHA_GEMINI_DAILY", "ALW_DEVELOPER_BUDGET_USD"):
                if os.environ.get(name):
                    env[name] = os.environ[name]
            keys = [env[name] for name in ("GEMINI_API_KEY", "RADIUM_API_KEY") if name in env]
            if not keys or any(len(key) < 10 or any(ch.isspace() or ord(ch) < 33 or ord(ch) > 126 for ch in key) for key in keys):
                raise ValueError("HOSTED_LIVE_KEY_REQUIRED_OR_INVALID")
            daily = env.get("ALW_ALPHA_GEMINI_DAILY", "60")
            if not daily.isascii() or not daily.isdigit() or len(daily) > 3 or not 1 <= int(daily) <= 100:
                raise ValueError("INVALID_ALPHA_GEMINI_DAILY")
            raw_budget = env.get("ALW_DEVELOPER_BUDGET_USD", "0.25")
            if len(raw_budget) > 32 or not re.fullmatch(r"(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?", raw_budget):
                raise ValueError("INVALID_DEVELOPER_BUDGET")
            try:
                budget = float(raw_budget)
            except ValueError:
                raise ValueError("INVALID_DEVELOPER_BUDGET") from None
            if not math.isfinite(budget) or not 0 <= budget <= 2:
                raise ValueError("INVALID_DEVELOPER_BUDGET")
        env.update(ALW_SANDBOX_PORT=str(self.port), ALW_OPEN_BROWSER="0",
                   ALW_HOSTED_PROVIDER_MODE=mode, ALW_HOSTED_BRIDGE_TOKEN=self.bridge_token,
                   ALW_HOSTED_READY_FD=str(ready_fd), ALW_HOSTED_PARENT_PID=str(os.getpid()))
        return env

    async def start(self) -> None:
        if self.process is not None:
            raise RuntimeError("SIMULATION_ALREADY_STARTED")
        read_fd, write_fd = os.pipe()
        try:
            env = self.environment(write_fd)
            fd = os.open(self.directory / "simulation-host.log", os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW, 0o600)
            with os.fdopen(fd, "ab") as log:
                os.fchmod(log.fileno(), 0o600)
                self.process = await asyncio.create_subprocess_exec(
                    "node", "tools/alpha-hosted.mjs", cwd=self.directory,
                    env=env, stdin=asyncio.subprocess.DEVNULL, stdout=log, stderr=log,
                    pass_fds=(write_fd,), start_new_session=True,
                )
        except BaseException:
            os.close(read_fd)
            raise
        finally:
            os.close(write_fd)
        self.watcher = asyncio.create_task(self._watch(self.process))
        pipe = os.fdopen(read_fd, "rb", buffering=0)
        transport = None
        try:
            reader = asyncio.StreamReader(limit=64)
            transport, _ = await asyncio.get_running_loop().connect_read_pipe(lambda: asyncio.StreamReaderProtocol(reader), pipe)
            if await asyncio.wait_for(reader.readline(), timeout=100) != b"READY\n":
                raise RuntimeError("HOSTED_SUPERVISOR_NOT_READY")
            if self.process.returncode is not None:
                raise RuntimeError("HOSTED_SUPERVISOR_EXITED")
            self.ready = True
        except BaseException:
            await self.stop()
            raise
        finally:
            if transport is not None:
                transport.close()
            else:
                pipe.close()
        logger.info("Hosted Alpha supervisor started (pid %s)", self.process.pid)

    @staticmethod
    def _kill_owned_session(process: asyncio.subprocess.Process) -> None:
        # start_new_session=True makes the child PID its isolated process group ID.
        # Only used for abnormal exit or expired shutdown deadline, never name-based discovery.
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass

    async def _watch(self, process: asyncio.subprocess.Process) -> None:
        code = await process.wait()
        self.ready = False
        if code != 0 or not self.stopping:
            self._kill_owned_session(process)
        if not self.stopping:
            logger.error("Hosted Alpha exited (code %s); no automatic restart", code)

    async def stop(self) -> None:
        self.stopping = True
        self.ready = False
        process = self.process
        if process is not None and process.returncode is None:
            try:
                process.send_signal(signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                # 15 min world deadline + 30 s developer grace + report allowance.
                await asyncio.wait_for(process.wait(), timeout=960)
            except asyncio.TimeoutError:
                logger.error("Hosted Alpha shutdown deadline expired; terminating owned session")
                self._kill_owned_session(process)
                await process.wait()
        if self.watcher:
            await self.watcher
