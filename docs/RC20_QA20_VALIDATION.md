# RC20 QA20 — continued current-runtime acceptance (freeze OPEN)

## Scope
All 2396 QA19 archive manifest entries match the working copy before documentation. No production source, test, dependency or compiled artifact change. The existing QA18/QA19 runtime fingerprint is `8658cb2abac3d5cf237a7d13ebdea37ebc69e08dcfaad286af987216c4605ab2`. Nine static release gates and three packer tests pass. Pinned compiler 5.9.3 remains unverified.

## Regression
The 120 completed groups from QA19 (1531 passing executions) were retained under the exact same test plan and runtime. Combined: 126/127 passed groups, 1727 passing executions (may overlap); status PARTIAL. Any incomplete group stays open. Evidence: [combined results](RC20_QA20_evidence/combined-regression.json), [current exact plan](RC20_QA20_evidence/plan.json), and per-group transcripts. Local market integration: PASS.

Remaining:
- 112: civic-freerun — TIMEOUT

## Offline stability
Existing QA18 fixture resumed from 1440 min to 1920/2880 min; 13755 journal events, 129 samples, 8 cold reopens. Previous samples and proofs are unchanged. Identical QA16 sample prefix: True; matching QA16 checkpoint state hashes: True. The 48-hour QA16 reference is historical, not current-runtime full proof. The actual SQLite fixture remains in the isolated local test directory, not in the distributable archive.

## Remaining acceptance
Finish remaining regression groups and current 48h run if incomplete. Dedicated current-runtime green-space and admission long integrations remain open; residual trusted internal authority limits are unchanged, as documented in QA18. Native device, live provider and pinned compiler remain open. No freeze sign-off.
