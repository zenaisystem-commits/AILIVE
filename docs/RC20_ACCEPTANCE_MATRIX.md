# RC20 acceptance matrix — fixed scope, First Home (First Home architecture frozen; strict acceptance OPEN)

Goal: a reproducible **first offline test release**, not a guarantee of every future city behavior. No feature or infrastructure expansion until the existing release gates have been addressed. Keep one public start, one canonical simulation, one journal. Do not mix proof for changed runtime code with proof for the current runtime. Test-only changes require rerunning affected test groups; the exact same runtime fingerprint can retain its verified offline checkpoints.

| Gate | Acceptance rule | Current disposition |
|---|---|---|
| Architecture, operation and API | Static architecture, dispatcher, scoped authority and runtime artifact checks; single launcher; no alternate source of world state. | Static checks pass; detailed authority review below remains open. |
| Canonical contracts and full regression | All planned groups of the current `tools/test-runner.mjs --profile full` plan pass (127 groups; QA18 adds active-purpose tests to existing supply group); no failed, missing or timed-out group counted as a pass. Evidence must name current tests and code. | PARTIAL for unchanged QA18–QA20 runtime; 126/127 current groups, 1727 completed-group executions; QA16 historical. |
| Autonomous stability | Same offline Alpha profile, seed 17, 2880 simulated minutes; resource/balance/needs invariants and cold-reopen checkpoints; final verification. No injected actor commands. | PARTIAL for unchanged QA18–QA20 runtime: 2400/2880 minutes, 10 cold reopens; QA16 prefix match True. QA17 960 minutes and QA16 48h historical. |
| Detailed authority | No world writes via read-only paths; negative tests for wrong actor, target, phase and stale receipts, plus real positive flow where a permission is narrowed. | All ten reviewed destination families have corrections for reproduced probes; eight new active-phase tests and actual P07 maintenance negative/positive pass. Residual exact intent/phase/door coverage remains open. |
| Rare long integrations | Dedicated green-space, workshop and admission evidence for the current runtime; actual domain events and reopen. | PARTIAL for QA18; visitor/furnishing, construction and external workshop PASS; market PASS; green-space current: OPEN; two-day admission current: OPEN; older proofs remain historical. |
| Reproducible compiler | Build using the declared TypeScript 5.9.3, matching compiled artifact manifest. | OPEN; local 5.8.3 build and 155 artifact fingerprints pass. |
| Device and live provider | One launch from target native device, observer use, save/restore; bounded live-provider run with no private secrets in the archive and verified budget limits. | OPEN; three additional local Chromium checks pass (fixture/offline), not actual target device or live provider. |

## What counts as a bug rather than emergence
A resident not choosing an optional encounter by a particular minute is an observation, not inherently a failed world law. If a valid action is blocked, obligations never clear, invariants break, or a required task cannot execute despite its prerequisites, reproduce and fix that actual error. The delayed-delivery free run still records zero aid meals. Keep it as an observation, not a proof of autonomous cooperation. The positive controlled encounter must always test real transfer, consumption, private memory, ranking and replay. Likewise, a resident can prioritize sanitation before food; the supply test must still verify no premature supply assignment, real meals, a fed restock volunteer, and replay.

## Movement purpose review (not a completed security sandbox)
All ten previously identified ports now have destination-purpose bounds for tested cases. Remaining precision and coverage are not a complete security sandbox. `goodRoute` validates command shape only; the canonical world still validates physical paths and access. Trusted host/ports are not an adversarial-code sandbox. No blanket port tightening here; validate actual door, staging and return flows first.

| Port | Current check | Residual risk |
|---|---|---|
| market | seller or stocked accepted-shift counter | corrected; exact buyer eligibility remains canonical |
| construction | assigned/paused project work tile | active phases checked; actual construction integration pass |
| visitor | published meeting approaches | SOCIAL interruption unchanged; exact peer choice remains policy |
| foodSupply | actor/phase and canonical stations | corrected; actual positive and negative phases and door staging tested |
| foodNeeds | pantry/market approach | corrected; no arbitrary destination |
| maintenance | no travel during active job; defined preparation destinations | preparation family bounds, not exact individual decision; actual cabinet positive/negative pass |
| workContinuation | actor-owned job and canonical station | actual workshop integration pass |
| workshop | recipe stock, current cargo and site | corrected; actual home and external workshop tests pass |
| furnishing | order pickup or placement/access tile | real furniture integration pass |
| furnishingUse | own unstarted reserved target | real furniture integration pass |

The ten rows are ten ports. `foodNeeds` shares two validation paths; count by port, not by individual command. A further port fix must be driven by a reproducible counterexample and reuse the canonical approach logic; otherwise keep this residual limitation visible. No false freeze sign-off.

QA15 reproduced the same off-purpose in-room move in four internal ports; see [probe output](RC20_QA15_evidence/movement-probe.json) and [reproduction source](RC20_QA15_evidence/movement-probe-source.txt). The other six denied in the initial fixture only. Do not claim active-phase closure on that basis.

QA16: [active-phase probe](RC20_QA16_evidence/active-route-probe.json) verifies both valid and unrelated targets commit. QA17 corrects these reproduced counterexamples; the QA16 evidence remains historical.

QA17: [current targeted validation](RC20_QA17_VALIDATION.md). Full current-runtime acceptance remains OPEN.

QA18: [current targeted validation](RC20_QA18_VALIDATION.md). Full current-runtime acceptance remains OPEN.

QA19: [current combined acceptance evidence](RC20_QA19_VALIDATION.md). Runtime and tests unchanged; freeze OPEN.

QA20: [current combined acceptance evidence](RC20_QA20_VALIDATION.md). Runtime and tests unchanged; freeze OPEN.

First Home: architecture lifecycle FROZEN; strict acceptance OPEN. See [final scope decision and current evidence](FIRST_HOME_FREEZE.md). Original criteria are not waived.
