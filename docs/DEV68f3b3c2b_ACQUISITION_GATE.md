# DEV68f3b3c2b – Autonomous Tool Logistics

## Implementation and boundaries
- Existing host food-supply dispatcher evaluates stored shared baskets after assignment and on idle collection steps. No private tool acquisition or new loan; one carried basket per actor prevents repeated procurement. At depot, existing held-basket utility and canonical validation still apply. Only actual physical commands (MOVE_LOCAL, USE_LOCAL_DOOR, PROPERTY_TAKE/STORE, existing LIFE commands). No new domain state, inventory or principal. All 13 blocks and 128 runtime modules remain unchanged.
- Recovery derives custody from the latest successful property movement receipt with `prop-basket-supply-take-<version>`, current carrier, common cabinet and shared ownership. This label is host provenance, not cryptographic authorization. Loaded, traded or reserved items remain protected. Needs, current jobs and recovery can postpone return. On collection timeout the existing release rule runs first; the shared basket can then be returned. No guaranteed recovery deadline under perpetual competing needs or unreachable cabinet. Not a full private-loan lifecycle.
- Separate offline research profile `BASKET_RESEARCH_V1`, mode CONTROL/PILOT, seeds 17/41/73. Separate directories, strict marker comparison and canonical seed check; only PILOT sets basketSupply:1 and both dispatcher switches. Refuses mismatched seeds/modes and HTTP start. Default Alpha profile, marker and launcher unchanged; no migration. Control intentionally shares canonical seed with standard of same seed; marker is a local launch contract, not a cryptographic proof. Research results never alter production saves.
- Policies, societal norms, laws, roles and authority unchanged. Technical thresholds from c2a retained. No new political system activated.

## Verification
- Node 22.16.0, Linux. 68/68 targeted regression tests passed including real SQLite acquisition, pickup, deposit, return and four cold reopens, existing basket and profile tests, adaptive supply, task liveness and travel interruption. After final missing-marker guard: profile test 1/1 and decision tests 27/27 passed separately. All architecture/dispatcher/authority/decision/operational/fingerprint checks passed; 369 production source files, 128 runtime modules. Final guard was added during the paired runs and affects missing-marker rejection only, not the running dispatch.
- Paired six-hour offline runs Seed 17: both PASS_INVARIANTS, 25 samples, cold reopens at 240 and 360 minutes. CONTROL checkpoints match archived c2a exactly (2635 events). PILOT 2601 events. No external LLM or manual actor actions in either free run. See full sampled evidence [JSON](DEV68f3b3c2b_RESEARCH_PROOF.json).

| Metric | Control | Pilot |
|---|---:|---:|
| Assignment / pickup / deposit | 600 / 677 / 766 | 600 / 692 / 781 |
| Shared bread delivered | 4 | 8 |
| Minutes to first delivery | 166 | 181 |
| Return complete | n/a | 790 (190 from assignment) |
| End fridge bread / apple | 3 / 3 | 8 / 2 |
| Basket durability | 36 | 35 |
| Radish / lettuce planting minute | 748 / 697 | 752 / 708 |
| Next apple assignment | 769 Jonas | 797 Sarah |
| Lea end hunger | 45 | 58 |

First delivery is 15 minutes later; 8 units instead of 4. Approximate completed order rate 1.45 vs 2.65 units per simulated hour (2.53 including return). This is elapsed order time, not measured active labor. At the end neither variant has a recovery-required actor; sampled end hunger is not a person-minute or welfare measure. Garden delayed 4/11 minutes; next apple assignment delayed 28 minutes. Net benefit promising but not a default-enable gate. Other seeds, 24/72h, complete private loan lifecycle, robustness under competition, exact critical need person-minutes, QUICK/FULL, browser/Mac remain open. No GitHub upload.

## Reproduce
`node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 360 --max-seconds 180 --basket-research PILOT --seed 17 --report /tmp/basket-pilot.json`

Repeat with `CONTROL` and separate report. Both use disposable SQLite databases. Test: `node --test simulation/sandbox-web/basket-supply-policy.test.mjs simulation/sandbox-web/basket-supply.test.mjs simulation/scripts/basket-research-profile.test.mjs`.

## Next c3
Paired seeds 41/73, then 24/72h, preregister success criteria for food, time-to-first-delivery, critical needs and garden competition. Count actual blocked/aborted returns, time without basket availability, and compare actor ranking and nearer storage as isolated interventions. Do not enable the production pilot merely because one run doubles delivered bread.
