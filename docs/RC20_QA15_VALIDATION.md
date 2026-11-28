# RC20 QA15 — final acceptance evidence (freeze OPEN)

## Scope
Verified 2165 entries of the QA14 release against the worktree before documentation updates. Runtime, test sources, world laws, dependencies and start mechanism unchanged. Runtime fingerprint: `7403cb82d0b7965d14963547f5b19fbbf4b6f3986192d51cfb886d8947c38ec4`.

## Full regression
127/127 plan groups, 1712 successful test executions (overlap possible), retained from QA14. Additional targeted rechecks: 59/59 port/navigation tests and 23/23 HTTP/greenery/admission boundary tests, not added to the official plan count. Nine static release gates pass.

## Offline stability
2400/2880 minutes (40h), 15892 journal events, 161 samples, 10 cold-reopen checkpoints. Prior 129 samples and 8 checkpoints are identical prefixes. No reset, injected actor commands or external AI. Fixture remains in test environment, not shipped in release.

## Rare integrations
Public greenery: PASS (exit 0); multi-day admission: INCOMPLETE (exit 143). Autonomous admission of emil at minute 3395 with six YES voters; later daily-life/replay checks require final test completion. Interrupted rare runs have separately retained SQLite fixture copies in the test environment (see evidence; not shipped in release); not certified as completed tests. Existing workshop evidence remains current. Raw logs are retained. The final gate requires actual end-to-end pass, not an intermediate event.

## Destination-purpose audit
Ten isolated in-memory P07 worlds; each receives the identical internal move from Mia's own room (19,9 to 20,9), without an active market, project, visitor, supply task, workshop job or furniture order/use. The target is inside her own room (not pantry at 38,5 or depot at 10,37). Four ports committed one journal entry each: Market, FoodSupply, FoodNeeds, Workshop. Six denied without changing the version: Construction, Visitor, Maintenance, WorkContinuation, Furnishing, FurnishingUse. The probe was repeated byte-identically. This is a concrete internal capability gap, not evidence that the normal autonomous dispatcher uses wrong destinations or that an external client can issue a move; the real observation HTTP test rejected direct moves for all three credential states. Some of the six denied because the relevant subsystem was absent; active-phase destination binding remains open for all ten. Do not equate no active task with an invalid pre-task planning route in general: this test target is deliberately unrelated to the selected purpose. Reuse the canonical approach functions, including door staging, and test actual positive paths before narrowing. No speculative runtime changes during the existing stability run.

## Other gates
The installed compiler is TypeScript 5.8.3. The declared 5.9.3 was not available locally and registry DNS resolution failed again. Native device and live-provider acceptance remain open. No architecture freeze claimed.
