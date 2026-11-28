# RC20 QA1 — Abnahmefortsetzung (Freeze OPEN)

- Production runtime unchanged relative to RC20 archive: all 1834 original hashed files compared before adding these reports; only `simulation/sandbox-web/p07-firststart.test.mjs` differed. No new start path, schema, dependencies, domain rules or simulation code. TypeScript 5.8.3 build and 155 compiled fingerprints passed; pinned 5.9.3 not available (npm cache empty; registry retrieval unavailable). 441 production sources checked, zero runtime import cycles and boundary violations.
- P07 initial-world group originally failed 6/7 because its pre-RC17 test expected `WORLD_WRITER_IN_USE` and automatic restart after SIGKILL. The isolated test now checks the actual project-wide lease, retained crash lock, unchanged DB on denied restart, dead child confirmation, manual release in the disposable project only, identical authenticated verification hash after reopening, clean stop. Independent cross-process SQLite writer reservation test added. Final group 8/8. Production locks unchanged.
- Combined full-regression evidence: 118/125 groups passed, 1583 reported passing TAP executions across accepted groups (not unique; counts may overlap or omit prior summaries of multi-command scripts). Earlier 84 groups inherited on unchanged runtime; later independent slices executed with existing runner plan and isolated home. The corrected group is counted only once. No single complete full run or overall PASS. Failed and interrupted attempts retained in the JSON reports.
- Offline seed-17 free run resumed from 720 minutes, unchanged runtime fingerprint. Reached 1065/2880 minutes (17h45), 7729 journal events, 72 samples, 9 verified cold reopens. Final state hash `d0315a4533bebcd63c011e3212d8c5190b024ade6f264b287a5032841d6f6859`. Food/water conservation, nonnegative funds, bounded needs/energy/stress checked. No API cost or manual actor actions. Status PARTIAL_TIME_BUDGET; local temp fixture retained, not bundled (report is not a resumable save). All QA subprocesses stopped.

## Remaining full-regression groups
- 108: grocery-construction — Lebensmittelladen: bezahlte Baustoffe, Bauarbeit und Kaltstart
- 109: city-autonomy-freerun — Autonome Stadt: freier Bauzyklus vom Bedarf bis Fertigstellung mit Kaltstart
- 110: civic-freerun — Autonomer Stadtplatz: zwei freie Bauzyklen, Zustimmungen, Kosten und Kaltstart
- 111: workshop-p15 — Autonomer Werkstatt-Produktionszyklus inkl. SQLite-Neustart
- 112: workshop-practice-v4 — V4: persönliche Praxis, realer Bau, V1/V2-Lernvergleich und Kaltstart
- 113: house-practice-v4 — V4: Haus-Werkbank, reale Logistik ohne Neubau und Kaltstart
- 120: market-integration — Echter lokaler Marktverkauf: Bau, Waren, Geld, Essen und SQLite-Kaltstart

## Remaining architecture and release gates
Ten operational branches still accept general syntactically valid route commands, in some cases bound to an existing actor task but not to a concrete destination: market, construction, visitor, foodSupply, foodNeeds, maintenance, workContinuation, workshop, furnishing, furnishingUse. (foodNeeds shares the meal/market validator.) These are trusted in-process callers, not public API privileges. The canonical world still validates navigation and access. `previewApproach` already handles doors and intermediate targets using the canonical path primitive; a blanket endpoint-only restriction could break legitimate routes. Review these against actual integration scenarios before claiming full purpose binding. No extra pathfinder introduced. Dedicated long civic green, workshop, admission tests, 48h completion, pinned compiler, native device and live-provider acceptance remain open. No freeze approval.

## Evidence
`RC20_QA1_FULL_REGRESSION_PARTIAL.json`, `RC20_QA1_OFFLINE_48H_PARTIAL.json`, `RC20_QA1_initial_retest.txt`, `RC20_QA1_initial_failure.txt`, individual slice reports. Previous RC20 reports are historical checkpoints, not current totals.
