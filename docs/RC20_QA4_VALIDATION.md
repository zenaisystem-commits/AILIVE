# RC20 QA4 — Custody & logistics correction (Freeze OPEN)

## Reproduced defects
Three targeted tests failed against QA3 before the fix (28/31 passing). Historical successful TAKE records could reactivate household return, workshop material transport and workshop return authorization after an independent new TAKE. Existing property movement history now supplies the most recent successful custody record for the specific resulting item, excluding denied events. The workshop planner scans current cargo in reverse chronological order and ignores superseded receipts. Home production delivery requires the matching producer, practice receipt, station, recipe and output and no later property movement. No new persistence, dependencies, world laws or start paths. This is not a global proof of all movement authorizations.

## Evidence
- 40/40 first corrected focused tests; 57/57 final focused tests; 98/98 broader port/policy/architecture tests; 1/1 house practice integration. Groups may overlap; not a full regression. TAP logs in RC20_QA4_evidence/.
- Architecture: 441 production files, no runtime import cycles; runtime artifact check 155/155. No TypeScript source changed; pinned compiler 5.9.3 not verified.
- QA3 historical continuation: 960 minutes, 7058 events, four verified cold reopens. QA4 independently: 240 minutes, 1737 events, one verified cold reopen. All 17 samples and checkpoint proof exactly match QA3 over the common prefix. Distinct fingerprints; no combining durations. No external AI or manual actor commands. Fixture databases excluded from release.
- Remaining: full QA4 regression (previous QA3 104/125 historical only), complex movement purpose verification, fresh 48h offline run, dedicated green-space, workshop and admission long-run tests, pinned compiler, native and live-provider acceptance. Freeze remains OPEN.
