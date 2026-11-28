# RC19 — Architecture Freeze Candidate (OPEN)

## Scope
One existing simulation, journal and public start (`Starten.command`). No new domain rules, state, dependencies, world reset or public API. The candidate is not yet a strict freeze approval. Historical evidence is retained, not used as current evidence.

## Movement purpose review
`operational-world-ports.mjs` now reuses the canonical public green site and existing one-tile interaction radius. WorldStore remains responsible for the actual route, access, resource conservation and journal. No route planner or task ledger added.

| Port | Bound now | Remaining review |
|---|---|---|
| CivicGreen | Active assigned structure, actual public green site ±1 tile | canonical navigation and site access unchanged |
| Water | SOURCE→well, TANK→tank, relay→stationary canister holder; reject move in PUMP/POUR | COLLECT/STORE cabinet geometry still shape-only |
| Catchment | Delivered, unfinished catchment work→well ±1 | canonical work eligibility remains in domain |
| ResidentMeal | Own pantry (including separate cottage pantry) ±1 | food-needs combined market/pantry policy separate |
| Construction / livelihood | Existing worker ownership | destination and intermediate approach binding |
| Market / foodNeeds / visitor | Existing command and actor restrictions | destination, door and social interruption purpose |
| Property / foodSupply / garden | Existing item and task restrictions | destinations, pre-assignment actions and returns |
| Maintenance / workshop / workContinuation | Existing item, recipe or worker restrictions | multiple stations, return routes, doors |
| Furnishing / furnishingUse | Existing order / reservation ownership | intermediate approach and door purpose |
| Care / Mind | RC16 purpose checks | existing regression and trusted callers |

Spatial checks are necessary restrictions, not a JS/OS security sandbox. No blanket destination rule is imposed on paths involving doors or staging tiles; those must reuse existing layout/approach logic. Tests exercise positive and negative targets in the four changed ports. The 4h free run is not proof of all rare paths.

## Extension contract (use existing owners, not a new framework)
This is the human-readable navigation for existing enforceable contracts, not a competing source of runtime permissions.

| Change | Canonical owner | Required proof |
|---|---|---|
| New physical/economic rule | `simulation/src/core` | deterministic domain change; valid/rejected action; replay, resource conservation |
| New read projection | `simulation/src/read-models`, public contract in `simulation/src/application` | detached values, no mutation |
| New autonomous action | existing policy in `simulation/sandbox-web`, orchestrated by `server.mjs` | dispatcher ownership, narrow port, negative rights test and integration evidence |
| New plan/learning method | existing planner/learning owners and `mind/` | evidence-backed proposal; world validates execution; no fabricated success |
| Journal/save | `simulation/adapters` via canonical public API | restart, replay, idempotency, backwards compatibility |
| New building/recipe | existing domain catalogs and validated construction/work/logistics contracts | real inputs, access, time, assignment, inventory and completed-output evidence |
| Visual/UI feature | `dashboard`, `render` | read projection; no shadow state changing the world |
| Operations/research | existing Studio and trusted internal tools | one public start, separate fixtures, exclusive operation ownership, explicit research mode |

Existing authorities: `architecture/blocks.json`, `architecture/contracts/dispatcher-ownership.json`, `runtime-cycles.json`, world/work/logistics/learning/decision contracts, and `architecture/policies` scope ceilings. Never widen a port merely to avoid changing a leaf. Prefer deleting duplication; historical replay handlers are not automatically dead code. Keep the existing stored layout IDs P06/P07; they are not competing production worlds.

## Trusted host and research boundary
Reviewed `createSandboxServer` admission: the named Alpha profile validates its canonical options before acquiring the writer and checks the save marker; basket research requires separate profile directory, port 0, explicit research mode, no automatic tick, no observer mode and no fast-resume key. Depot adviser requires explicit P07 verification and is read-only. Direct `app.world` and trusted internal test helpers remain privileged in-process APIs, not publicly exposed HTTP. Legacy options and all alternate research configurations still require final review; do not claim a sandbox or remove replay compatibility without proof.

## Simplification and verification
- Removed duplicate npm test aliases `test:p07` and `test:local-market:p07`; canonical equivalents `test:initial-world` and `test:local-market:integration`. No additional start file. Historical reports may still reference retired names. Project check rejects duplicate script implementations.
- Added existing housing-port tests to quick runner; no duplicate implementation or extra suite framework.
- Updated stale nested simulation README and architecture navigation, preserving historical documents.
- 39/39 focused tests; authority suite 22/22 + 49/49 (overlap). See `RC19_AUTHORITY_TESTS.txt`. Extended regression 89/89 (water, food, civic-green boundary, architecture), `RC19_REGRESSION_TESTS.txt`; packer 3/3.
- Isolated seed 17 standard Alpha, 240 simulated minutes: exact RC18 report match except `wallSeconds`; 17 samples, 1737 events, identical state hash `84e4ec1f1733812ea8456905f3adc555d7df3e0645b2b728cea53f8c2b5b9502`, verified cold reopen. `RC19_OFFLINE_4H.json`.
- TypeScript 5.8.3 build successful; fingerprint still matches all 155 compiled modules. Offline install of pinned 5.9.3 unavailable (ENOTCACHED), no pinned-build claim.

## Release gates still OPEN
Remaining movement-purpose review and trusted legacy configurations; full test suite; pinned TypeScript 5.9.3; fresh 48h offline run; civic green, workshop and autonomous admission long-run acceptance; native device and live provider acceptance. No architectural approval until mandatory technical gates actually pass. Practical native/live-provider tests remain separately tracked. Existing production save never used for these tests.
