# Isolated regression for SEC-001/SEC-002: public observation proxy (FastAPI app + fake upstream transport).
# No live world is contacted; app.state is wired with a recording httpx.MockTransport fixture.
import asyncio
import os
import sys
import time

import httpx
import pytest

os.environ.setdefault("SIM_DIR", "/tmp/alw-fake-sim")
os.environ.setdefault("SIM_PORT", "49999")
# Legacy wildcard + one explicit origin: wildcard must be dropped, explicit kept.
os.environ["CORS_ORIGINS"] = "*,https://trusted.example, https://*.evil.example ,https://user@x.example,https://p.example/path"
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import server  # noqa: E402

TRUSTED = "https://trusted.example"
PRIVATE = ["water/state", "alpha/resident?personId=nora", "npc/nora", "property/inventory", "verify",
           "alpha/operations", "cognition", "cognition/recent", "city", "advance", "local/move", "does-not-exist",
           "", "state/", "STATE", "state;x", "state/../water/state"]


class FakeHost:
    def __init__(self, running=True):
        self.running = running


class Upstream:
    """Recording fake transport for the simulation engine."""
    def __init__(self):
        self.requests = []
        self.gate = None
        self.status = 200
        self.payloads = {
            "/api/state": {"ok": True, "world": {"residents": []}, "clock": {"observationOnly": True}},
            "/api/clock": {"ok": True, "observationOnly": True},
            "/api/health": {"ok": True},
            "/api/events": {"ok": True, "feed": {"items": []}},
        }
        self.raw = None

    async def handler(self, request: httpx.Request):
        self.requests.append(request)
        if self.gate is not None:
            await self.gate.wait()
        if self.raw is not None:
            return httpx.Response(self.status, content=self.raw)
        return httpx.Response(self.status, json=self.payloads.get(request.url.path, {"ok": True}))


@pytest.fixture
def env():
    up = Upstream()
    st = server.app.state
    st.host = FakeHost()
    st.budget = server.ReadBudget()
    st.reads = asyncio.Semaphore(4)
    st.cache = {}
    st.http = httpx.AsyncClient(base_url=f"http://{server.SIM_HOST}", transport=httpx.MockTransport(up.handler))
    return up


def client():
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://test")


def run(coro):
    return asyncio.get_event_loop().run_until_complete(coro) if False else asyncio.run(coro)


# --- Public allowlist ---------------------------------------------------------------------------
def test_public_routes_ok_and_strip_credentials(env):
    async def go():
        async with client() as c:
            hdr = {"Authorization": "Bearer caller-token", "Cookie": "alw=1", "X-ALW-Token": "x"}
            for p in ["state", "clock", "health", "events?after=5"]:
                r = await c.get(f"/api/{p}", headers=hdr)
                assert r.status_code == 200, (p, r.text)
                assert r.headers["cache-control"] == "no-store"
            r = await c.get("/api/state")
            assert r.json()["access"] == {"mode": "public-observer", "operator": False}
    run(go())
    assert len(env.requests) == 4
    for req in env.requests:
        assert req.method == "GET"
        low = {k.lower() for k in req.headers.keys()}
        assert "authorization" not in low and "cookie" not in low and "x-alw-token" not in low
        assert req.url.path in {"/api/state", "/api/clock", "/api/health", "/api/events"}
    assert env.requests[-1].url.query == b"after=5"


@pytest.mark.parametrize("path", PRIVATE)
def test_private_paths_denied_with_auth(env, path):
    async def go():
        async with client() as c:
            return await c.get(f"/api/{path}", headers={"Authorization": "Bearer x", "Cookie": "a=b"})
    r = run(go())
    assert r.status_code in (403,), (path, r.status_code, r.text)
    assert env.requests == []


@pytest.mark.parametrize("raw", ["/api/state%2F..%2Fwater%2Fstate", "/api//water/state", "/api/%2e%2e/api/verify",
                                 "/api/water%2Fstate", "/api//state", "/api/state%00", "/api/state%3Fx=1",
                                 "/api/state/%2e%2e/verify"])
def test_encoded_traversal_denied(env, raw):
    async def go():
        async with client() as c:
            return await c.request("GET", httpx.URL(raw))
    r = run(go())
    assert r.status_code in (403, 404), (raw, r.status_code)
    assert all(req.url.path in {"/api/state", "/api/events", "/api/clock", "/api/health"} for req in env.requests)


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"])
@pytest.mark.parametrize("path", ["advance", "clock", "local/move", "state", "cognition/intent"])
def test_mutation_methods_denied_before_engine(env, method, path):
    async def go():
        async with client() as c:
            return await c.request(method, f"/api/{path}", content=b'{"minutes":60}',
                                   headers={"Authorization": "Bearer x", "Content-Type": "application/json"})
    r = run(go())
    assert r.status_code in (403, 405)
    if method != "HEAD":
        assert r.json()["error"] == "OBSERVATION_READ_ONLY" or r.status_code == 405
    assert env.requests == []


def test_repeated_advance_never_reaches_engine(env):
    async def go():
        async with client() as c:
            return [(await c.post("/api/advance", json={"minutes": 1})).status_code for _ in range(100)]
    assert set(run(go())) == {403}
    assert env.requests == []


def test_method_override_headers_and_query(env):
    async def go():
        async with client() as c:
            a = await c.get("/api/advance", headers={"X-HTTP-Method-Override": "POST"})
            b = await c.post("/api/state", headers={"X-HTTP-Method-Override": "GET", "X-Method-Override": "GET"})
            q = await c.get("/api/state?_method=POST")
            d = await c.get("/api/clock", headers={"X-HTTP-Method-Override": "POST"})
            return a, b, q, d
    a, b, q, d = run(go())
    assert a.status_code == 403 and b.status_code == 403 and q.status_code == 400
    assert d.status_code == 200
    assert len(env.requests) == 1 and env.requests[0].method == "GET"
    assert "x-http-method-override" not in {k.lower() for k in env.requests[0].headers.keys()}


# --- Query / body bounds --------------------------------------------------------------------------
@pytest.mark.parametrize("q,code", [("?x=1", 400), ("?after=1", 400)])
def test_state_rejects_any_query(env, q, code):
    r = run(_get(f"/api/state{q}"))
    assert r.status_code == code and env.requests == []


@pytest.mark.parametrize("q", ["?after=-1", "?after=abc", "?after=1&after=2", "?after=1&x=2", "?after=%D9%A1",
                               "?after=99999999999999999", "?after=9007199254740992", "?after=" + "1" * 300])
def test_events_cursor_bounds(env, q):
    r = run(_get(f"/api/events{q}"))
    assert r.status_code == 400, (q, r.status_code)
    assert env.requests == []


def test_events_without_cursor_and_max_cursor(env):
    assert run(_get("/api/events")).status_code == 200
    assert run(_get("/api/events?after=9007199254740991")).status_code == 200


def test_get_body_denied(env):
    async def go():
        async with client() as c:
            a = await c.request("GET", "/api/state", content=b"x" * 10)
            async def gen():
                yield b"abc"
            b = await c.request("GET", "/api/state", content=gen())
            return a, b
    a, b = run(go())
    assert a.status_code == 413 and b.status_code == 413
    assert env.requests == []


# --- Rate / concurrency / cache -------------------------------------------------------------------
def test_read_budget_burst_and_refill(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(server.time, "monotonic", lambda: now[0])
    b = server.ReadBudget()
    assert sum(b.take() for _ in range(80)) == 60
    now[0] += 1.0
    assert sum(b.take() for _ in range(80)) == 30
    now[0] += 100
    assert sum(b.take() for _ in range(200)) == 60


def test_global_budget_429_ignores_forwarded_ip(env):
    async def go():
        async with client() as c:
            codes = []
            for i in range(70):
                r = await c.get("/api/health", headers={"X-Forwarded-For": f"10.0.0.{i}"})
                codes.append(r.status_code)
            return codes
    codes = run(go())
    assert codes.count(429) >= 5
    assert codes[:55].count(200) == 55


def test_concurrency_limit_four(env):
    async def go():
        env.gate = asyncio.Event()
        async with client() as c:
            tasks = [asyncio.create_task(c.get(f"/api/events?after={i}")) for i in range(4)]
            for _ in range(50):
                await asyncio.sleep(0.01)
                if len(env.requests) == 4:
                    break
            fifth = await c.get("/api/events?after=9")
            env.gate.set()
            rest = await asyncio.gather(*tasks)
            return fifth, rest
    fifth, rest = run(go())
    assert fifth.status_code == 429 and fifth.json()["error"] == "READ_CAPACITY_REACHED"
    assert fifth.headers.get("retry-after") == "2"
    assert [r.status_code for r in rest] == [200] * 4
    assert len(env.requests) == 4


def test_small_cache_dedupes_state(env):
    async def go():
        async with client() as c:
            for _ in range(5):
                assert (await c.get("/api/state")).status_code == 200
            await asyncio.sleep(0.3)
            assert (await c.get("/api/state")).status_code == 200
    run(go())
    assert len(env.requests) == 2


# --- Fail-closed upstream handling ----------------------------------------------------------------
def test_observation_only_required(env):
    env.payloads["/api/state"] = {"ok": True, "world": {}, "clock": {"observationOnly": False}}
    r = run(_get("/api/state"))
    assert r.status_code == 503 and r.json()["error"] == "OBSERVATION_MODE_REQUIRED"


def test_host_stopped_and_upstream_errors(env):
    server.app.state.host.running = False
    assert run(_get("/api/state")).status_code == 503 and env.requests == []
    server.app.state.host.running = True
    env.status = 401
    assert run(_get("/api/clock")).status_code == 503
    env.status, env.raw = 200, b"not json"
    assert run(_get("/api/health")).status_code == 503
    env.raw = None
    env.payloads["/api/events"] = {"ok": False}
    assert run(_get("/api/events")).status_code == 502


def test_malformed_clock_does_not_500(env):
    env.payloads["/api/state"] = {"ok": True, "world": {}, "clock": ["x"]}
    r = run(_get("/api/state"))
    assert r.status_code in (502, 503), r.status_code


# --- CORS -----------------------------------------------------------------------------------------
def test_cors_wildcard_and_malformed_excluded():
    assert server.explicit_origins(os.environ["CORS_ORIGINS"]) == [TRUSTED]
    assert server.explicit_origins("*") == []


@pytest.mark.parametrize("origin", ["https://evil.example", "null", "https://a.evil.example", "https://trusted.example.evil.com"])
def test_untrusted_preflight_denied(env, origin):
    async def go():
        async with client() as c:
            return await c.options("/api/state", headers={"Origin": origin, "Access-Control-Request-Method": "GET"})
    r = run(go())
    assert r.status_code == 400
    assert "access-control-allow-origin" not in r.headers
    assert "access-control-allow-credentials" not in r.headers


def test_trusted_preflight_get_only_no_credentials(env):
    async def go():
        async with client() as c:
            ok = await c.options("/api/state", headers={"Origin": TRUSTED, "Access-Control-Request-Method": "GET"})
            post = await c.options("/api/advance", headers={"Origin": TRUSTED, "Access-Control-Request-Method": "POST"})
            auth = await c.options("/api/state", headers={"Origin": TRUSTED, "Access-Control-Request-Method": "GET",
                                                          "Access-Control-Request-Headers": "Authorization"})
            simple = await c.get("/api/health", headers={"Origin": "https://evil.example"})
            return ok, post, auth, simple
    ok, post, auth, simple = run(go())
    assert ok.status_code == 200 and ok.headers["access-control-allow-origin"] == TRUSTED
    assert "access-control-allow-credentials" not in ok.headers
    assert "POST" not in ok.headers.get("access-control-allow-methods", "")
    assert post.status_code == 400 and auth.status_code == 400
    assert "access-control-allow-origin" not in simple.headers
    assert env.requests[-1].url.path == "/api/health"


async def _get(path):
    async with client() as c:
        return await c.get(path)


@pytest.mark.parametrize("value", [1, "true", [], {}, None])
def test_strict_json_ok_flag(env, value):
    env.payloads["/api/health"] = {"ok": value}
    r = run(_get("/api/health"))
    assert r.status_code == 502
    assert r.json()["error"] == "INVALID_SIMULATION_RESPONSE"


@pytest.mark.parametrize("value", [1, "true", [], {}, None])
def test_strict_observation_flag(env, value):
    env.payloads["/api/state"]["clock"]["observationOnly"] = value
    r = run(_get("/api/state"))
    assert r.status_code == 503
    assert r.json()["error"] == "OBSERVATION_MODE_REQUIRED"
    assert "state" not in server.app.state.cache


def test_malformed_origin_does_not_prevent_startup():
    assert server.explicit_origins("https://[broken,https://trusted.example") == [TRUSTED]
