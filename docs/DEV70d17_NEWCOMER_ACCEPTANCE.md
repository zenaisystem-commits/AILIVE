# DEV70d17 — newcomer participation and V2 acceptance gate

Base: DEV70d16 release ZIP. This is an evidence/acceptance increment, not a new runtime mechanic. No productive save was opened, reset or migrated. No new dependencies. The six founders and opt-in V2 policy remain unchanged.

## Observed newcomer lives

The isolated pre-service 72-hour fixtures retained during DEV70d16 were inspected read-only. All three ended at simulation minute 4800. Seed 17: Emil admitted at minute 3440 (sequence 19840); seed 73: Tessa admitted at minute 3400 (sequence 20581); seed 41: no admission. Both admissions occupy the vacant room in the main dwelling, not a second household.

| Receipt / observation | Emil | Tessa |
|---|---:|---:|
| Minutes observed after admission | 1360 | 1400 |
| Confirmed meals | 1 | 2 |
| Completed toilet visits / showers | 1 / 1 | 1 / 1 |
| STAY choices at own bed (not sleep duration) | 22 | 18 |
| Water actually deposited | 20 | 10 |
| Completed digital commissions | 1 | 0 |
| Gross commission receipts in cents | 2400 | 0 |
| Construction minutes | 0 | 0 |
| Founder mandates at final projection | 0 | 0 |

The audit counts actual food, care, water and work receipts instead of inferring actions from intentions. A retained commission's gross amount is not necessarily credited to a personal wallet. Archived commission receipts are marked separately, not reconstructed from assumptions. The snapshots show no new founder authority. Neither newcomer has yet been observed for a complete day after admission. Neither a second household nor its external procurement service occurred in these fixtures. The original fixtures were generated before the DEV70d16 service increment, so historical replay with the newer engine does not certify its autonomous use.

## New test tools

`python tools/audit_newcomer_fixture.py /path/to/isolated-test.sqlite` reads only an isolated SQLite journal and checks sequence/world metadata plus SQLite quick_check. It does not perform canonical replay. Output labels observation separately from proof and includes the stored hash, admission and event-derived metrics. Five tests cover post-admission filtering, no admission, nonfounder mandates, archived income and read-only sequence inspection.

`node simulation/scripts/verify-two-households.mjs --v2 --seed=73 --strict-replay` now bootstraps an explicit fresh V2 fixture using the same genesis and journal activation path as the existing founder free-run. The legacy default remains available. V2 demands the existing two-household daily evidence plus a matched actual procurement request, approval by a distinct founder and the corresponding delivery to the newcomer after the canonical delivery time, and strict replay. A bounded failure remains an incomplete test, with an isolated diagnostic SQLite path. Four tests cover matched receipts and reject incomplete, canceled, changed, early or wrong-beneficiary deliveries. The full multi-day V2 gate has not been run in this increment; these are matcher tests, not proof of live V2 service. The existing prepared cottage-domain scenario and 12 host/policy regression cases passed.

## Remaining gates

- Complete the real V2 genesis-to-second-household acceptance, including autonomous supply, resident work and continuing founder household life.
- Complete an immutable-tree current-code 72-hour run, full authority audit and activation decision. No live LLM or Alpha-Home acceptance.
- The saved-state replays are tracked separately in `DEV70d17_REPLAY_EVIDENCE.json`. They do not include a new cold restart or advance in this increment, nor a new simulation duration. Test databases are not distributed in the ZIP.

## Retained journal replay results

All three isolated copies passed the canonical `world.verify()` call with default full snapshot verification: 30,071 / 29,369 / 31,275 events (90,715 total). Each verified hash and version equals the original retained projection. This completes the previously interrupted retrospective audit, not a fresh full current-code simulation or restart-equality test.
