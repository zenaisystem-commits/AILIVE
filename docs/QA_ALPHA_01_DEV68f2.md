# Alpha 0.1 — DEV68f2 Task Liveness & Action/Reaction

## Changes
- Advanced garden leases release after 720 minutes without credited observation, including partial work; harvest delivery excluded. Existing GARDEN_RELEASE path, no mutation of read model.
- Existing activity audit recoveryRequired pauses elective advanced garden work and new assignment (including arbiter). Deliveries remain possible. Food supply task excludes concurrent garden steps.
- Free-run evidence records energy, stress, recoveryRequired, task age and observable blockers. No physical damage system introduced.
- Financial read-only projection reuses minimumDailyBasket and actual balance (no double subtraction of reserved orders). Autonomous private furniture selection with a real market wallet now holds a provisional one-day nominal food basket. Existing daily claims and household money remain unchanged. Does not model future income, actual stock, or all expenses. No additional account or event schema.
- Action/Reaction design in docs/ROADMAP_ACTION_REACTION.md; linked from existing architecture tree. Broad branches are planned, not shipped as features.

## Results
- Targeted Node tests: 31/31 PASS (financial reaction, task liveness, vital reaction, garden need priority, resident arbiter).
- Full furnishing suite combined with targeted tests timed out; not counted as PASS. New financial test exercises actual choosePrivateDesign with synthetic market wallet and proves a decline/recovery of discretionary purchasing. No autonomous market-world test yet.
- Actual isolated offline ALPHA_HOME_V1 seed 17, 120 simulated minutes (08:00–10:00), 9 samples: PASS_INVARIANTS. 989 events, cold close/reopen, identical state hash and diagnostic samples. Food and water conservation checked at each sample; nonnegative money checked and canonical replay verified. No manual actor commands or extra resources. Report: DEV68f2_LIVENESS_FREERUN.json.
- At 10:00 the two garden jobs remain open after 51 and 60 minutes, zero work observed; both are still routing and blocked by care. No claim that the original eight-hour garden problem is solved. Lease expiry and recovery gate tested via targeted fixture; not exercised over 720 minutes in free run.
- Architecture: 365 production files, 29 allowed dependency edges, 0 violations; dispatcher ownership, scoped authority, decision/operational ports all PASS. Runtime fingerprint verifies 128 unchanged TypeScript modules; no TS source changes or new compilation needed.
- Full system, multi-seed/24h, Mac/browser/launcher, true physical deterioration, learning from finances and all other causal bridges remain open. No new assets.
