# DEV68f3c2 – Activity & Recovery Evidence

## Architecture and policies
- Existing Verification block extends `activity-budget.mjs` and the canonical read-only `activityAuditState` with `activity-recovery-evidence.mjs`. Optional `--recovery-trace` only with isolated basket research profiles. No new state, authority, runtime rates, dispatcher, laws, save schema or production activation.
- Consecutive minute boundaries required, stable actor set, monotonic version and needs clock, bounded scores. Exclusive existing occupation categories and observed positive/negative changes of energy/stress; separate protected-rest counts only when both endpoints and occupation agree. WAIT is not automatically leisure, sleep or recovery; local motion does not imply the reducer's TRAVEL label. Observed net changes can contain other effects; no causal attribution. Explicit activity scenarios only compared on matching non-WAIT labels and exact residual clock alignment. Mismatches are diagnostics, not declared reducer defects. At most 12 mismatch examples per actor. Existing trace is bounded by the existing max run horizon.
- The existing home-rest policy remains authoritative: actual bed location, own rest time, commitments and energy thresholds. No extra rights, no rest command. Synthetic controlled domain fixture exercises the actual canonical reducer and audit in three settings: day bed, night bed, away from bed; not a journaled autonomous run.

## Evidence
- 33/33 tests in new recovery, existing activity-budget and reserves groups; 54/54 further targeted policy/forecast/welfare/selection tests, 87 total. 9 new tests. Seed 73 PREDICTIVE 240 minutes, 1733 events, PASS_INVARIANTS. All 17 sampled states, cold reopen proofs, welfare, selection and feasibility evidence equal to archived c1. [Proof](DEV68f3c2_RECOVERY_PROOF.json).
- No protected rest in the sampled morning; all 1440 actor-minute intervals not comparable to explicit activity scenarios under exact clock/label criteria. No evidence of improved behavior or actual recovery calibration from this free run. Controlled canonical fixture: +4 energy day, +8 night, -3 stress per 30 min, no energy gain outside bed in this home-context fixture.

## Next gate
Use extended night-inclusive runs or another controlled journaled scenario to observe real autonomous rest, then bounded timing alternatives. Do not infer availability or productive work from unknown WAIT; no automatic deferral unless adequate supply, viable alternative, emergency fallback and no preemption. Prioritize broad life planning and finance instead of indefinite logistics tuning. Full QUICK/FULL, additional seeds, 24/72h, GUI/Mac and GitHub remain open.

Reproduce: `node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 240 --max-seconds 150 --seed 73 --basket-research PREDICTIVE --feasibility-trace --welfare-trace --selection-trace --recovery-trace --report /tmp/recovery.json`.
