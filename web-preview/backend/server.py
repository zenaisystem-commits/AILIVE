"""Public observation boundary. Local operator APIs are never published here."""
import asyncio
import logging
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit
from collections.abc import AsyncIterator
from typing import Any

from starlette.datastructures import QueryParams
from starlette.datastructures import State

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from starlette.middleware.cors import CORSMiddleware

from simulation_host import SimulationHost

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")
SIM_DIR = Path(os.environ["SIM_DIR"])
SIM_PORT = int(os.environ["SIM_PORT"])
SIM_HOST = f"127.0.0.1:{SIM_PORT}"
PUBLIC_ROUTES = frozenset({"state", "events", "clock", "health"})
MAX_EVENT_CURSOR = 2**53 - 1
CACHE_TTL_SECONDS = 0.25
JsonObject = dict[str, Any]
RESPONSE_HEADERS = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("alw")
logging.getLogger("httpx").setLevel(logging.WARNING)


def explicit_origins(value: str) -> list[str]:
    """A legacy '*' setting grants no cross-origin access; same-origin still works."""
    origins = []
    for item in value.split(","):
        item = item.strip().rstrip("/")
        try:
            parsed = urlsplit(item)
        except ValueError:
            continue
        if ("*" not in item and parsed.scheme in {"http", "https"} and parsed.netloc
                and not parsed.path and not parsed.query and not parsed.fragment and not parsed.username):
            origins.append(item)
    return origins


class ReadBudget:
    """Global, bounded budget: do not trust forwarded IP headers as identities."""
    def __init__(self) -> None:
        self.tokens = 60.0
        self.updated = time.monotonic()

    def take(self) -> bool:
        now = time.monotonic()
        self.tokens = min(60.0, self.tokens + (now - self.updated) * 30)
        self.updated = now
        if self.tokens < 1:
            return False
        self.tokens -= 1
        return True


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.host = SimulationHost(SIM_DIR, SIM_PORT)
    app.state.budget = ReadBudget()
    app.state.reads = asyncio.Semaphore(4)
    app.state.cache = {}
    async with httpx.AsyncClient(base_url=f"http://{SIM_HOST}", timeout=8, trust_env=False,
                                 headers={"Authorization": f"Bearer {app.state.host.bridge_token}"},
                                 limits=httpx.Limits(max_connections=4)) as client:
        app.state.http = client
        try:
            await app.state.host.start()
            yield
        finally:
            await app.state.host.stop()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=explicit_origins(os.environ["CORS_ORIGINS"]),
    allow_methods=["GET"],
    allow_headers=["Accept"],
)


def reject(code: int, error: str) -> JSONResponse:
    headers = {**RESPONSE_HEADERS, **({"Retry-After": "2"} if code in {429, 503} else {})}
    return JSONResponse({"ok": False, "error": error}, status_code=code, headers=headers)


def validate_request(path: str, request: Request) -> JSONResponse | None:
    # Deny before reading a body or contacting the world. No caller token can override this.
    if request.method != "GET":
        return reject(403, "OBSERVATION_READ_ONLY")
    if path not in PUBLIC_ROUTES:
        return reject(403, "PUBLIC_ENDPOINT_DENIED")
    if request.headers.get("content-length", "0") != "0" or "transfer-encoding" in request.headers:
        return reject(413, "REQUEST_BODY_NOT_ALLOWED")
    if len(request.scope.get("query_string", b"")) > 256:
        return reject(400, "INVALID_QUERY")
    return validate_query(path, request.query_params)


def validate_query(path: str, params: QueryParams) -> JSONResponse | None:
    allowed = {"after"} if path == "events" else set()
    if any(key not in allowed for key in params) or len(params.multi_items()) > len(allowed):
        return reject(400, "INVALID_QUERY")
    if path == "events":
        cursor = params.get("after", "0")
        if not cursor.isascii() or not cursor.isdigit() or len(cursor) > 16 or int(cursor) > MAX_EVENT_CURSOR:
            return reject(400, "INVALID_CURSOR")
    return None


async def fetch_snapshot(client: httpx.AsyncClient, path: str, params: QueryParams) -> JsonObject | JSONResponse:
    try:
        # Never forward visitor cookies, Authorization, or other caller headers.
        upstream = await client.get(f"/api/{path}", params=params, headers={"Host": SIM_HOST})
        if upstream.status_code != 200:
            return reject(503, "SIMULATION_UNAVAILABLE")
        data = upstream.json()
        # Require a genuine JSON boolean; 1 is equal to True in Python.
        if not isinstance(data, dict) or data.get("ok") is not True:
            return reject(502, "INVALID_SIMULATION_RESPONSE")
    except (httpx.HTTPError, ValueError):
        return reject(503, "SIMULATION_UNAVAILABLE")
    return data


def public_response(runtime: State, path: str, data: JsonObject) -> JSONResponse:
    if path == "state":
        # Fail closed if a misconfigured engine is attached in interactive mode.
        clock = data.get("clock")
        if not isinstance(clock, dict) or clock.get("observationOnly") is not True:
            return reject(503, "OBSERVATION_MODE_REQUIRED")
        data["access"] = {"mode": "public-observer", "operator": False}
    if path != "events":
        runtime.cache[path] = (time.monotonic(), data)
    return JSONResponse(data, headers=RESPONSE_HEADERS)


@app.api_route("/api/{path:path}", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE"])
async def simulation_proxy(path: str, request: Request) -> JSONResponse:
    denied = validate_request(path, request)
    if denied is not None:
        return denied
    runtime = request.app.state
    if not runtime.budget.take():
        return reject(429, "READ_RATE_LIMITED")
    if not runtime.host.running:
        return reject(503, "SIMULATION_STOPPED")
    cached = runtime.cache.get(path)
    if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
        return JSONResponse(cached[1], headers=RESPONSE_HEADERS)
    if runtime.reads.locked():
        return reject(429, "READ_CAPACITY_REACHED")
    async with runtime.reads:
        result = await fetch_snapshot(runtime.http, path, request.query_params)
    if isinstance(result, JSONResponse):
        return result
    return public_response(runtime, path, result)


# Optional single-service deployment. Only the shipped browser assets are served,
# never the project root, world journal, operator logs or configuration.
# Both transports serve the canonical dashboard/render tree. No React build,
# copied assets or alternate UI source is required. Paths never use SIM_DIR
# (which can point to an external runtime); only the shipped project is public.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
DASHBOARD_ROOT = PROJECT_ROOT / "dashboard"
RENDER_ROOT = PROJECT_ROOT / "render"
DASHBOARD_ASSETS = frozenset({"dashboard.js", "dashboard.css", "semantics.mjs", "inspector-panel.mjs", "chronicle-panel.mjs", "accompaniment-panel.mjs", "minimap.mjs", "ambient-audio.mjs", "editor.js", "editor.css"})
RENDER_ASSETS = frozenset({
    "architecture.mjs", "city-design.mjs", "city-atlas.mjs", "lighting.mjs", "lighting-fx.mjs",
    "characters.mjs", "figures.mjs", "surface-detail.mjs", "sprite-assets.mjs", "sprite-catalog.mjs",
    "furniture-art.mjs", "sprite-external-p08.mjs", "materials.mjs", "material-textures.mjs",
    "architecture-skin.mjs", "pbr-skins.mjs", "world-fx.mjs", "motion.mjs", "scene-raster.mjs","scene-motion.mjs","decor-catalog.mjs","world-decor.mjs","crop-art.mjs", "meal-art.mjs",
})
IMAGE_ROOTS = {"sprites": "sprites", "textures": "textures", "pbr": "pbr-library", "architecture": "architecture-sprites"}


def observer_asset(directory: str, asset: str) -> Response:
    if len(asset) > 512:
        return reject(404, "ASSET_NOT_FOUND")
    if directory == "world" and asset in DASHBOARD_ASSETS:
        base, name = DASHBOARD_ROOT, asset
    elif directory == "world" and asset.startswith("render/") and asset[7:] in RENDER_ASSETS:
        base, name = RENDER_ROOT, asset[7:]
    elif directory == "sprites" and asset == "Katalog.html":
        base, name = RENDER_ROOT / "sprites", asset
    elif directory in IMAGE_ROOTS and asset.endswith(".png") and asset[:-4] and all(c in "abcdefghijklmnopqrstuvwxyz0123456789-" for c in asset[:-4]):
        base, name = RENDER_ROOT / IMAGE_ROOTS[directory], asset
    else:
        return reject(404, "ASSET_NOT_FOUND")
    try:
        # Never publish symlinks to data outside the explicit asset directory.
        canonical_base = base.resolve(strict=True)
        path = base / name
        if (canonical_base != base or path.is_symlink()
                or not path.resolve(strict=True).is_relative_to(canonical_base) or not path.is_file()):
            return reject(404, "ASSET_NOT_FOUND")
    except (OSError, RuntimeError, ValueError):
        return reject(404, "ASSET_NOT_FOUND")
    media_type = "text/javascript" if path.suffix in {".mjs", ".js"} else None
    return FileResponse(path, media_type=media_type, headers=RESPONSE_HEADERS)


def observer_home() -> Response:
    return RedirectResponse("/world/index.html?public=1", status_code=307, headers=RESPONSE_HEADERS)


def observer_document(request: Request) -> Response:
    if request.query_params.multi_items() != [("public", "1")]:
        return observer_home()
    return FileResponse(DASHBOARD_ROOT / "index.html", headers=RESPONSE_HEADERS)


if os.environ.get("ALW_SERVE_OBSERVER") == "1":
    app.add_api_route("/", observer_home, methods=["GET"])
    app.add_api_route("/world/index.html", observer_document, methods=["GET"])
    app.add_api_route("/{directory}/{asset:path}", observer_asset, methods=["GET"])
