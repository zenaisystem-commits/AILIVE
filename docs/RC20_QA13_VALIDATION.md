# RC20 QA13 — final regression continuation (freeze OPEN)

## Scope
No runtime code, tests, domain, host, UI, database schema, dependencies, launcher, or world changed. Verified all 2120 entries of the published QA12 archive against the worktree before documentation updates. Current runtime fingerprint: `7403cb82d0b7965d14963547f5b19fbbf4b6f3986192d51cfb886d8947c38ec4`. Existing QA12 results remain applicable.

## Current full regression
126/127 plan groups, 1711 successful test executions (overlap possible), 20 newly completed groups. All results and incomplete attempts are in `RC20_QA13_REGRESSION.json` and `RC20_QA13_evidence/`. Open groups: civic-freerun. Final failed groups: none. Timeouts and unrun groups are never counted as passes.

## Current offline stability
1440/2880 minutes (24h), 10660 journal events, 97 samples, 6 cold-reopen checkpoints. All 65 prior samples and 4 prior proofs are exact prefixes. No reset, injected actor commands or external AI. Target 48h remains open unless 2880 minutes have been reached. The DB fixture is retained in the test environment, not shipped in the release ZIP.

## Remaining acceptance gates
Ten movement purpose checks still open as enumerated in `RC20_ACCEPTANCE_MATRIX.md`. Existing canonical geometry and route preview remain in use; no speculative policy rewrite. Dedicated green-space, workshop and admission long-run evidence must still be assessed; ordinary integration does not replace dedicated long-run verification. Local compiler is TypeScript 5.8.3, both installed copies are 5.8.3, pinned 5.9.3 not verified. Native device and live provider acceptance open. Static architecture and runtime checks passed (441 sources, zero cycles/boundary violations, 155 fingerprints).

No architecture freeze claimed.
