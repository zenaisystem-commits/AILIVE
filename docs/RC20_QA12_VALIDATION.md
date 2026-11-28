# RC20 QA12 — acceptance consolidation (freeze OPEN)

## Scope
No runtime code, domain, host, UI, database schema, dependencies, launcher, or world changed. Compared all 2098 QA11 release manifest entries before updating documentation. Only the two test files `delivery-delay.test.mjs` and `food-supply-priority.test.mjs` differed. The QA11 fingerprint is preserved. No new simulated cooperation is forced.

## Findings
1. Delayed food delivery and voluntary aid are separate claims. Free-run observation still yielded no voluntary aid meal. Delivery timing, balance reservation, refusal, replay, and controlled actual aid transfer, consumption, private memory and helper preference were verified (3/3 tests). The final test uses fresh HTTP connections. An intermediate transport failure was not counted as success.
2. The former Jonas-by-minute-540 assertion was outdated. The actual sequence was Mia 541, Sarah 562, Sarah accepts restocking 571, Nora 584, Jonas 592 after sanitation. The corrected test still checks supply exclusion, actual meals, fed volunteer and replay. Needs 25/25, grouped lifecycle 88/88, focused authority 57/57. The larger initial lifecycle attempt failed both outdated assertions and was repeated after correction.

## Acceptance evidence
- Current full plan: 106/127 groups pass, 1476 successful test executions across those groups (overlaps possible). 21 groups remain open. No completed failing group is treated as passed; the earlier needs failure is replaced by its final successful rerun. Main sequential run interrupted at group 84; a separate completed studio-suite result is used. alpha-launch timed out. The complete plan has grown from 125 groups to 127. See RC20_QA12_REGRESSION.json and raw evidence summaries.
- Offline: 960/2880 minutes, 7427 events, 65 samples, 4 cold-reopen checkpoints. Prior 33 samples and 2 checkpoints remain exact. No code change or reset. Full 48h not yet passed.
- Build succeeds with local TypeScript 5.8.3, 155 artifact fingerprints, pinned 5.9.3 remains unverified. Architecture 441 production sources, 0 cycles/violations. Packer unit tests 3/3.
- Ten remaining movement-purpose restrictions are enumerated in RC20_ACCEPTANCE_MATRIX.md; the port tests are not proof that all ten purposes are closed. Native device, live provider, dedicated long scenarios remain open.

## Decision
Fixed acceptance scope, no new features. Continue only on reproducible bugs or unmet existing acceptance criteria. Free-run voluntary aid is an observation, not a mandatory scripted encounter. Preserve current runtime fingerprint and continue the same isolated long run when possible. The ZIP is a technical offline test candidate, not an architecture freeze.

Open groups: alpha-launch, agency-ablation, resident-exploration-e2e, resident-exploration-v4, meal-experience-e2e, controller-goals, controller-experiences, world, initial-world, city-construction-integration, grocery-construction, city-autonomy-freerun, civic-freerun, workshop-p15, workshop-practice-v4, house-practice-v4, goal-shadow, goal-pilot, garden-goal-pilot, multi-goal-pilot, market-integration.
