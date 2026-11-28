# DEV70d19 — Alpha Home day validation

## Scope

Feature freeze for Alpha 0.1. Start from a clean extracted DEV70d18 archive; no production simulation, dispatcher, journal or profile changes. No external AI, manual commands, new resources, migration, or existing player world. Seed 17 is the standard `ALPHA_HOME_V1` seed, not a V2 research world. New report tooling and first-user checklist only.

## Checks

- Node 22.16.0 / Linux. 11 targeted tests in `tools/studio/menu-server.test.mjs`, `tools/alpha-launch.test.mjs`, `simulation/scripts/alpha-home-profile.test.mjs`, `simulation/scripts/verify-alpha-maintenance-start.test.mjs` passed. Real launch, process crash, restore, restart, read-only observation, watchdog and Studio lifecycle covered. Version display test repeated after release version update, PASS.
- Five new tests in `tools/alpha-home-day-report.test.mjs`, including real prior eight-hour fixture, incomplete/failed reports, missing checkpoints and inconsistent input. This tool checks report structure and summarizes sampled evidence; it is not an independent replay verifier.
- All seven static architecture/project/build gates passed (runtime fingerprint retained).
- Real Chromium HTTP test `tools/alpha-browser-smoke.py` attempted; NOT_PASSED, `BROWSER_LOCAL_ACCESS_BLOCKED`. The environment blocked local browser navigation. Do not count the previous mocked DOM fixture as a live UI pass.
- First 33 samples and both 4h/8h checkpoint proofs match DEV70d18 exactly.

## Reproduce

```bash
node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 1440 --report /tmp/alpha-home-day.json
node tools/alpha-home-day-report.mjs /tmp/alpha-home-day.json
node --test tools/alpha-home-day-report.test.mjs
```

This free-run script creates and removes a temporary world. It never opens the player save. For the actual player world follow [first user run](DEV70d19_FIRST_USER_RUN.md).

## Complete day result

- PASS_INVARIANTS, 1440 minutes from 08:00 to the following 08:00, 9937 events, 6/6 strict cold reopens (4h intervals), 97 samples every 15 simulation minutes. All sample conservation assertions passed. Runtime 310.49 seconds in this isolated accelerated test.
- Pantry portions 8 → 5, sampled minimum 3; water tank 80 → 60, sampled minimum 49. No empty pantry or tank sample. Maximum sampled hunger 85/100; no sample ≥90. Bread repeatedly depleted, apples remain; samples do not exclude brief issues between samples. At 12h gross earned income 72 EUR; at 13.5h 96 EUR.
- Gross earned income 168.00 EUR, household 600.00 → 763.60 EUR. This does not establish long-term sustainability. Both plots planted/tended; no harvest observed. All six observed in a rest state at least once (not a measure of sleep duration).
- Evidence: `DEV70d19_ALPHA_HOME_24H.json`, `DEV70d19_ALPHA_HOME_SUMMARY.json`.

## Decision

Ready for first supervised local offline user observation, not a broad public release. No runtime changes, no world reset, no new dependencies. Target-device UI/real Studio interaction and longer actual Alpha Home observation still open. V2 and live LLM remain outside the Alpha 0.1 gate. Do not tune behavior merely to avoid hard life outcomes; investigate reproducible technical blockers.
