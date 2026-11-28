# RC20 QA2 — stability correction (Freeze OPEN)

## Defect and resolution
- QA1 group 113 failed `OPERATIONAL_COMMAND_INVALID` during genuine house-workbench output delivery. RC14's workshop port required a prior input `PROPERTY_TAKE` receipt for every `PROPERTY_STORE`. House practice creates finished goods directly in the maker's hands, through a canonical `WorkshopCompletedV1` receipt, not a TAKE.
- The existing port now recognizes the exact actor/station/recipe/output receipt for V2 house practice, checks item kind and canonical cabinet plus existing receipt ID, and retains input-return validation. No new capability, schema, dependency, start path or domain rules. No other production code changed. Unit test denies missing/wrong actor, site, item, recipe, version, purpose, cabinet, return key, carrier and kind; 7/7 local, 42/42 port suite. The real house practice integration passed including stored output, stock consumption, private learning reflection and cold restart.
- Runtime import graph remains acyclic (441 production files); compiled TS fingerprint 155/155. The corrected host module is MJS; this is not a new pinned TypeScript build. Packer unit checks 3/3.

## Regression provenance
QA1: 121/125 groups passed on that exact runtime, including three newly finished groups; group 113 failed. QA2: 7/7 previously open integration groups passed on the corrected runtime. Across versions 7/7 have a passing attempt; this is NOT a complete QA2 regression. Previous 118/125 evidence remains historical. Current 42 focused tests are independently executed on QA2. Interrupted or failed attempts are not passes.

| Group | QA1 | QA2 |
|---|---|---|
| 108 Lebensmittelladen: bezahlte Baustoffe, Bauarbeit und Kaltstart | PASS | PASS |
| 109 Autonome Stadt: freier Bauzyklus vom Bedarf bis Fertigstellung mit Kaltstart | PASS | PASS |
| 110 Autonomer Stadtplatz: zwei freie Bauzyklen, Zustimmungen, Kosten und Kaltstart | not run | PASS |
| 111 Autonomer Werkstatt-Produktionszyklus inkl. SQLite-Neustart | PASS | PASS |
| 112 V4: persönliche Praxis, realer Bau, V1/V2-Lernvergleich und Kaltstart | not run | PASS |
| 113 V4: Haus-Werkbank, reale Logistik ohne Neubau und Kaltstart | FAIL | PASS |
| 120 Echter lokaler Marktverkauf: Bau, Waren, Geld, Essen und SQLite-Kaltstart | not run | PASS |

## Independent long-run evidence
- Original QA1 fixture: 23h30/48h, 9722 events, 11 cold reopens, PARTIAL_TIME_BUDGET. This is a historical checkpoint on the original runtime only.
- Fresh QA2 fixture: 8h00/48h, 3387 events, 2 cold reopens, PARTIAL_TIME_BUDGET. All 33 samples and checkpoint proofs at 240 and 480 minutes exactly match QA1; 1737 and 3387 events respectively. Fingerprints intentionally differ. Resume only the matching fixture, never change the fingerprint or transfer verification claims. Reports included, private temporary SQLite fixtures excluded from package. Offline, seed 17, no external AI or manual actor commands.

## Remaining gates
- Complete QA2 regression; finish the 48h QA2 fixture. QA1 history is not current release evidence.
- Ten remaining route-purpose branches: market, construction, visitor, foodSupply, foodNeeds, maintenance, workContinuation, workshop, furnishing, furnishingUse. Some directly check route syntax only or share such checks; other paths also enforce task ownership. They are trusted in-process callers; canonical world validation remains active. Door/intermediate steps require actual integration proof before stronger purpose restrictions. No blanket route change in QA2.
- Dedicated long civic-green, workshop, admission tests; pinned compiler TypeScript 5.9.3 not verified; prior build was 5.8.3. Native device and live-provider acceptance remain open. No freeze approval.
- Tests not completed within this run are explicitly marked incomplete/interrupted, not failed unless a failure was recorded. No production save reset.

Evidence: `RC20_QA2_REGRESSION.json`, `RC20_QA2_QA1_OFFLINE_PARTIAL.json`, `RC20_QA2_QA2_OFFLINE_PARTIAL.json`, per-group TAP logs and port/packer checks.
