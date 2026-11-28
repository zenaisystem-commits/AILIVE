# RC20 QA9 — Adaptive food intentions (Freeze OPEN)

## Reproduced defects
- REGISTERED PANTRY becomes unexecutable if the selected food is acquired before the dispatcher runs. The live catalogue then offers EAT, whereas the old continuation exception applied only to ACTIVE PANTRY. The original intent now remains executable if the actor owns its exact food and is free.
- EAT can remain pending after its last portion is transferred to someone else: when no EAT opportunity remains, the dispatcher never reaches its old `OWNED_FOOD_GONE` branch. Reconcile now invalidates this exact missing portion at the next free decision boundary.
- PANTRY can remain pending when a different owned food suppresses pantry offers, even if its original fridge stock is still present. Reconcile records `PANTRY_SUPERSEDED_BY_OWNED_FOOD` at the same free boundary, without changing the registered item or claiming a meal.

The three new real SQLite regression tests failed on the exact QA8 source and passed on QA9 (before.txt / after.txt). The scenarios use actual movement, acquisition, consented transfer, inventory, canonical Mind execution and cold reopen; test-only background roaming is slowed to isolate interleavings. Not a full autonomous execution of all three paths. Confirmation still requires actual EAT evidence; no synthetic meal, resource injection, new task system or journal-schema change.

The existing Goal Pilot cooldown now permits a live alternative only for a specifically invalidated food source: a different owned food after pantry supersession, a fresh food/source after an owned portion disappears, or the pre-existing alternate-food case for empty pantry stock. Other failures retain their cooldown, and urgent care still takes priority. Additional targeted tests cover these constraints and busy/moving boundaries. This does not imply arbitrary stale Mind requests, work, social or study intentions are resolved. Existing timeout rules remain unchanged.

## Validation
- QA8 release archive: 2048/2048 SHA-256 entries verified before changes. 102/102 tests passed across 14 files (cognition, ledger, goals, integration, planning, exploration, ports and task recovery). Three new integration tests, plus two additional test cases for cooldown and busy boundaries. The new integration file is included in the world suite and the existing quick/full host-action-boundaries group; no extra public entry point.
- 441 production source files, 32 permitted dependency edges, zero violations/cycles. TypeScript build with available 5.8.3, 155/155 unchanged TS/JS fingerprints; no dependencies changed. Packer unit tests 3/3.

## Remaining gates
Full current suite, 48h current offline run, complex movement permissions, stale non-food intentions, additional stale leases and procurement domains, competing construction/civic/market jobs, dedicated green-space/workshop/admission long runs, pinned TypeScript 5.9.3, native device and live-provider acceptance. This release is not a freeze. No live-world DBs bundled or modified.

## Independent QA9 offline run
480/2880 minutes, 33/33 identical samples, both cold-reopen checkpoint proofs identical to QA8, 3590 journal events. No external AI or manual actor commands. Report remains PARTIAL. The TypeScript build with available 5.8.3 passes and the distributed JS fingerprint remains unchanged. Pinned 5.9.3 not verified.
