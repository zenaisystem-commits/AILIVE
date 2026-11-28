# RC20 QA16 — stability evidence (freeze OPEN)

## Scope
Verified all 2194 entries of QA15 before changes. Runtime, formal regression test sources, world laws, dependencies and start mechanism unchanged. Only the optional `tools/studio-ui-offline-smoke.py` was corrected (ES module loading); it is not a group in the 127-group plan. Runtime fingerprint: `7403cb82d0b7965d14963547f5b19fbbf4b6f3986192d51cfb886d8947c38ec4`.

## Full regression and offline stability
127/127 plan groups, 1712 successful test executions (overlap possible), retained from QA14. Nine static release gates and three packer tests pass. Offline: PASS_INVARIANTS, 2880/2880 minutes, 18175 journal events, 193 samples, 12 cold-reopen checkpoints. Prior 161 samples and 10 checkpoints are identical prefixes. No reset, injected actor commands or external AI. Final verified state hash: `b014aed529bec572c101f401a8dfabea3785de5b40796d960f5578e2cb0e7383`. Test fixture retained in test environment, not shipped.

## Rare integrations
Public greenery PASS (QA15); workshop production and learning PASS (QA13); multi-day admission INCOMPLETE (exit 143). Reopened the QA15 admission SQLite fixture, verified the admission, all six YES votes, bed, ownership and memory. Last logged minute 5978, 2583 minutes since admission at 3395. No complete two-day/replay proof claimed. See checkpoint evidence if interrupted; fixture not shipped.

## Destination-purpose audit
Four reproduced internal gaps from QA15 remain open. Six active/need-phase P07 counterexamples (separate real in-memory worlds using legal commands) demonstrate that the food-supply port accepts both the actual depot and unrelated target in COLLECT, and the actual fridge and unrelated target in DELIVER. FoodNeeds likewise accepts the canonical fridge and an unrelated target. Each committed exactly one event. See evidence JSON and reproduction source. The previous six initial-state denials do not prove active-phase binding. No runtime patch in this release; the stable runtime's completed evidence is kept separate from future changes. Reuse existing approach functions and door staging, verify actual positive paths and negative actor/target/phase cases, then revalidate changed runtime. Internal trusted capability issue, not an external API exploit.

## Browser acceptance
Three optional local Debian Chromium checks pass: offline studio DOM and settings/recovery; captured Alpha public dashboard at 1440/1024/768/390; captured authenticated operator dossier and downgrade privacy. Corrected old smoke fixture loaded a classic script rather than current ES modules. Does not establish native target-device operation or live server/provider UI integration.

## Other gates
Installed compiler 5.8.3; declared 5.9.3 not available offline (prior registry DNS failure). Actual target-device and live-provider acceptance remain open. Architecture freeze not claimed.
