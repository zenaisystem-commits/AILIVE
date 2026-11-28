# DEV70d13 – 48-hour V2 observation (opt-in)

No production engine changes, no production save access, reset, new dependencies or default activation. Three isolated P07 everyday V2 free runs, seeds 17/41/73, 2880 minutes requested, hourly observations; no manual assignments, no LLM or Alpha-Home. Start at minute 480. The first attempt was stopped early to add plot-level observation, then restarted from genesis with the same seeds. Evidence and final replay verdict are in `DEV70d13_TWO_DAY_FREERUN_EVIDENCE.json`.

The existing `verify-founder-freerun.mjs` records garden plots (planting, tending, earliest maturity, crop identity), seed counts, active garden jobs, food-supply task/deliveries and recurring commission state. `ALW_TRACE_SAMPLES=1` enables optional hourly JSON on stderr; stdout retains its final JSON contract. The summary supports backwards-compatible day windows and plot evidence. Observed ripe samples are not continuous proof of ripeness; a null crop ID denotes the legacy generic crop, not an absent plant. No gameplay decisions are changed by these tools.

| Seed | Work day 1 / day 2 | End cash EUR | Fridge | Consumed | Garden plots planted/tended | Harvest | End tank |
|---|---:|---:|---:|---:|---:|---:|---:|
|17|7 / 1|512.40|10|18|2|0|33|
|41|6 / 0|590.40|13|18|2|0|53|
|73|7 / 1|494.40|10|18|2|0|52|

The legacy generic crop requires 2880 minutes from planting. Earliest expected maturity is minute 3655 / 3608 / 3608, beyond the test end at 3360; all six plots planted and tended. Do not conclude failure to harvest. The recurring commission offer is renewed on the calendar-day boundary in all three seeds. After initial six commissions, the base offer is one per calendar day; qualifying built workstations can raise it. The first 24-hour window includes seven possible commissions, unlike the second; 24-hour windows start at 08:00, not midnight. No autonomous income beyond commissions here; recurring offer availability is not a sustainability proof. Food stock and hunger are observed hourly, not continuously; an empty fridge or hunger >=90 was not observed. Household balance is not aggregate city wealth. The finite stocked depot and starter household capital obscure long-term viability. The three fixtures are separate experiments, not three production worlds.

Targeted tests: 3/3 summary tests and 21/21 regression tests (livelihood, garden seed cycle, food supply priority, founder garden export). Seven static gates pass. Next: 72h run to observe harvest, storage, consumption and possible export, recurring offers and depletion, then authority audit. Do not activate V2 by default until acceptance gates pass.

Final result: 3/3 PASS_INTEGRITY; 6/6 exact verification reopens; 59,074 final journal events total. Every pre-existing field of all first-day samples matches DEV70d12 (3/3). 72h not run.
