# DEV70d12 – 24-hour V2 baseline (opt-in)

No production simulation runtime changes; no production save access, reset, new dependencies or default activation. Three isolated P07 everyday V2 free runs, seeds 17/41/73, 1440 minutes each, hourly sampling, no manual assignments, no LLM or Alpha-Home. Start at minute 480 (08:00), end at 1920 next day (08:00). 3/3 PASS_INTEGRITY, two exact verification reopens each, 31,510 total final journal versions (10,430 / 10,382 / 10,698). 48h and 72h not run. Raw evidence: `DEV70d12_DAY_FREERUN_EVIDENCE.json`.

| Seed | Work completed | External work income EUR | Ending household EUR | Fridge units | Food consumed | Harvest | Catchment installed minute | Tank end |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|17|7|168|488.40|8|12|0|1059|60|
|41|6|144|608.40|11|12|0|1365|59|
|73|7|168|488.40|12|12|0|1070|59|

All start at EUR 600; 20 paid commissions / EUR 480 across independent fixtures, not one economy. All three installed catchment (12 confirmed minutes), recharged 60 units and deposited 20 units; each consumed 12 fridge units and had no empty fridge or hunger >=90 in the 25 hourly observations. These samples cannot exclude between-sample shortages. No garden harvest or exports within one day: not proof that gardening failed, growth takes time; need to observe plots, planting and care in the next run. Remaining offers 0/1/0; legacy first-offer renewal requires finishing initial six and a day boundary, so future offer availability needs checking over multiple days. Cash not equivalent to total resident wealth or external net balance. No welfare, economic self-sufficiency or full authority certification.

## Diagnostic tool
`node simulation/scripts/summarize-founder-freerun.mjs docs/DEV70d12_DAY_FREERUN_EVIDENCE.json` reports cash delta, observed food stockouts, hunger, stalled work credit observations, water and harvest without modifying the simulation. Test: `node --test simulation/scripts/summarize-founder-freerun.test.mjs` (2/2 PASS). Targeted regression: paid-work-window, founder-furnishing-dispatch, food-supply-priority, predictive-supply-policy (29/29 PASS); seven static gates pass, runtime fingerprint unchanged. Stalls are unchanged credits between samples, not continuous activity proof.

Next: extend 48h and then 72h, add plot-level evidence and external offer/food depot renewal diagnosis, inspect investment timing and task competition. Full permission audit, Alpha-Home and LLM validation remain open; keep default activation off.
