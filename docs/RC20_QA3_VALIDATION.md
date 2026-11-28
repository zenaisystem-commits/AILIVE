# RC20 QA3 — port regression correction (Freeze OPEN)

## Confirmed defects and correction
QA2 had two reproducible maintenance-port defects. The collection guard required personal ownership even for the common household repair kit, whose canonical owner is COMMUNITY/null. It now checks the delivered order, matching item, gate and appropriate ownership; a main-house resident can collect a community repair kit, but private items remain bound to their buyer. Proximity and free-hand validation remain canonical domain rules. The maintenance dispatcher also lacked the personality read used in its uncertainty-tolerance voting calculation; this read is now explicitly granted. Both targeted tests failed before and passed after. The canonical repair-kit integration now uses the real maintenance port for pickup by a different household member and checks remote denial, delivery and subsequent repair.

No new world laws, dependencies, start paths, persistence or reset. Changes limited to existing port module, policy and checker, and three tests. The checker now also detects simple direct `world.npc(...).method()` calls without declared reads. It is not a full data-flow checker and does not prove indirect helper/alias coverage.

## Current evidence
- 9/9 focused work-port tests; 64/64 maintenance/work-port/founder/checker tests (before an additional checker test); checker 11/11; 52/52 broader port tests. Groups overlap. Before/after TAP logs included.
- 104/125 regular regression groups passed on QA3 (1177 passing TAP executions, overlapping suites). Not completed: 21. Results in RC20_QA3_REGRESSION.json; do not combine historical QA2 passes into a QA3 release approval.
- QA3 fresh offline run: 12h00/48h, 5324 journal events, 3 verified cold reopens. All 33 samples and both checkpoint proofs over the common first eight hours equal QA2. No manual actor commands, no external AI. Separate fingerprint, prior QA2 evidence historical. Private test DB excluded from release.
- Runtime compiled artifact check remains 155/155; pinned TypeScript 5.9.3 not verified. Native device and live-provider acceptance remain open. No full freeze approval.
- Remaining ten complex movement-purpose ports and dedicated green-space, workshop and admission long-run checks remain open. No blanket destination tightening: intermediate doors and transport steps require real behavioral tests.

Evidence: RC20_QA3_REGRESSION.json, RC20_QA3_OFFLINE_PARTIAL.json, RC20_QA3_evidence/.
