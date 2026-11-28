# Live preview regression (public URL): public observation boundary SEC-001/SEC-002.
# Replaces obsolete expectations (verify/resident readable, operator token injected) that encoded the vulnerability.
# Only GETs reach the engine; non-GET requests are proven (server.py line 1 of simulation_proxy) to be rejected before forwarding.
import os
import time

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
pytestmark = pytest.mark.skipif(not BASE_URL, reason="Explicit live preview URL required")
AUTH = {"Authorization": "Bearer TEST_fake_operator", "Cookie": "alw_operator=TEST"}


@pytest.fixture(scope="module")
def s():
    with requests.Session() as session:
        yield session
    time.sleep(0.5)


def get(s: requests.Session, path: str, **kw) -> requests.Response:
    response = s.get(f"{BASE_URL}{path}", timeout=30, **kw)
    for _ in range(2):
        if response.status_code != 429:
            break
        time.sleep(2)
        response = s.get(f"{BASE_URL}{path}", timeout=30, **kw)
    return response


# Public allowlist
class TestPublicReads:
    def test_state_public_observer(self, s):
        r = get(s, "/api/state", headers=AUTH)
        assert r.status_code == 200
        assert "no-store" in r.headers.get("cache-control", "")
        d = r.json()
        assert d["access"] == {"mode": "public-observer", "operator": False}
        assert d["clock"]["observationOnly"] is True
        assert len(d["world"]["residents"]) == 6

    def test_clock_events_health(self, s):
        c = get(s, "/api/clock").json()
        assert c["ok"] is True and c["observationOnly"] is True
        e = get(s, "/api/events?after=0")
        assert e.status_code == 200 and "feed" in e.json()
        assert get(s, "/api/health").json()["ok"] is True


# Private / unknown endpoints
class TestPrivateDenied:
    @pytest.mark.parametrize("path", ["/api/water/state", "/api/alpha/resident?personId=nora", "/api/npc/nora",
                                      "/api/property/inventory", "/api/verify", "/api/alpha/operations",
                                      "/api/cognition", "/api/city", "/api/does-not-exist",
                                      "/api/state%2F..%2Fwater%2Fstate", "/api//water/state", "/api/state/"])
    def test_denied_with_credentials(self, s, path):
        r = get(s, path, headers=AUTH)
        assert r.status_code == 403, (path, r.status_code)
        assert r.json()["ok"] is False


# Mutations
class TestMutationsDenied:
    @pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
    @pytest.mark.parametrize("path", ["/api/advance", "/api/clock", "/api/local/move"])
    def test_mutation_403(self, s, method, path):
        r = s.request(method, f"{BASE_URL}{path}", json={"minutes": 1}, headers=AUTH, timeout=30)
        assert r.status_code == 403
        assert r.json()["error"] == "OBSERVATION_READ_ONLY"

    def test_head_and_override(self, s):
        assert s.head(f"{BASE_URL}/api/state", timeout=30).status_code == 403
        r = s.get(f"{BASE_URL}/api/advance", headers={"X-HTTP-Method-Override": "POST"}, timeout=30)
        assert r.status_code == 403

    def test_clock_not_advanced_by_attempts(self, s):
        before = get(s, "/api/state").json()["world"]["simMinute"]
        for _ in range(5):
            s.post(f"{BASE_URL}/api/advance", json={"minutes": 600}, timeout=30)
        after = get(s, "/api/state").json()["world"]["simMinute"]
        assert after - before < 60, (before, after)


# CORS
class TestCors:
    def test_untrusted_preflight(self, s):
        r = s.options(f"{BASE_URL}/api/state", headers={"Origin": "https://evil.example",
                                                          "Access-Control-Request-Method": "GET"}, timeout=30)
        # Preview ingress injects ACAO:* itself; the app must never reflect the origin or allow credentials.
        assert r.headers.get("access-control-allow-origin") != "https://evil.example"
        assert r.headers.get("access-control-allow-credentials") is None

    def test_simple_get_no_wildcard(self, s):
        r = get(s, "/api/health", headers={"Origin": "https://evil.example"})
        assert r.headers.get("access-control-allow-origin") != "https://evil.example"
        assert r.headers.get("access-control-allow-credentials") is None


# Download
class TestDownload:
    def test_zip_download(self, s):
        r = s.head(f"{BASE_URL}/downloads/{os.environ.get('ALW_PREVIEW_ZIP_NAME', 'AI_Living_World_Alpha_0_1_DEV27_Alpha_Release_Candidate.zip')}", timeout=60)
        assert r.status_code == 200
        assert int(r.headers.get("content-length", "0")) > 1_000_000
