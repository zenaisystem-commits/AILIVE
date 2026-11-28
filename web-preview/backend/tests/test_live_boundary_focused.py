# Focused live regression (public preview URL) for SEC-001/SEC-002. Bounded request count; empty bodies only.
import os
import time

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
pytestmark = pytest.mark.skipif(not BASE_URL, reason="Explicit live preview URL required")
FAKE = {"Authorization": "Bearer TEST_fake_operator_token"}


@pytest.fixture(scope="module")
def s():
    with requests.Session() as session:
        yield session


def get(s: requests.Session, path: str, **kw) -> requests.Response:
    response = s.get(f"{BASE_URL}{path}", timeout=30, **kw)
    for _ in range(2):
        if response.status_code != 429:
            break
        time.sleep(2)
        response = s.get(f"{BASE_URL}{path}", timeout=30, **kw)
    return response


# Public observer reads
def test_public_reads(s):
    st = get(s, "/api/state")
    assert st.status_code == 200
    d = st.json()
    assert d["clock"]["observationOnly"] is True
    assert d["access"]["mode"] == "public-observer" and d["access"]["operator"] is False
    assert get(s, "/api/clock").json()["observationOnly"] is True
    assert "feed" in get(s, "/api/events?after=0").json()
    assert get(s, "/api/health").json()["ok"] is True


# SEC-001 protected GETs, anonymous and fake bearer
@pytest.mark.parametrize("hdr", [{}, FAKE])
@pytest.mark.parametrize("path", ["/api/water/state", "/api/alpha/resident?personId=nora", "/api/property/inventory",
                                  "/api/verify", "/api/alpha/operations", "/api/cognition", "/api/cognition/recent"])
def test_protected_denied(s, path, hdr):
    r = get(s, path, headers=hdr)
    assert r.status_code == 403, (path, r.status_code)
    assert r.json() == {"ok": False, "error": "PUBLIC_ENDPOINT_DENIED"}


# SEC-002 mutations, empty bodies
@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
@pytest.mark.parametrize("path", ["/api/advance", "/api/clock", "/api/state", "/api/local/move"])
def test_mutations_denied(s, method, path):
    r = s.request(method, f"{BASE_URL}{path}", headers=FAKE, timeout=30)
    assert r.status_code == 403
    assert r.json()["error"] == "OBSERVATION_READ_ONLY"


# Query/body validation
@pytest.mark.parametrize("q", ["?after=-1", "?after=abc", "?after=1&after=2", "?after=1&x=1", "?after=9007199254740992"])
def test_invalid_cursor(s, q):
    assert get(s, f"/api/events{q}").status_code == 400


def test_state_query_and_get_body_cannot_write(s):
    assert get(s, "/api/state?x=1").status_code == 400
    r = s.request("GET", f"{BASE_URL}/api/state", data=b"abc", timeout=30)
    # The managed ingress may discard GET bodies before the application sees them.
    # The application-level 413 contract is covered by test_public_observer.py.
    assert r.status_code in (200, 413)
    if r.status_code == 200:
        assert r.json()["clock"]["observationOnly"] is True
        assert r.json()["access"] == {"mode": "public-observer", "operator": False}


# CORS
def test_cors_foreign_origin(s):
    g = get(s, "/api/state", headers={"Origin": "https://evil.example"})
    pre = s.options(f"{BASE_URL}/api/advance", headers={"Origin": "https://evil.example",
                                                         "Access-Control-Request-Method": "POST"}, timeout=30)
    for r in (g, pre):
        print(r.status_code, {k: v for k, v in r.headers.items() if k.lower().startswith("access-control")})
        assert r.headers.get("access-control-allow-origin") != "https://evil.example"
        assert r.headers.get("access-control-allow-credentials") is None
    assert "POST" not in pre.headers.get("access-control-allow-methods", "")
