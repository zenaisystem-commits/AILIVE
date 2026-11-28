# DEV70d26 — First Home: first autonomous harvest

Feature freeze; no production runtime changes, no dependency changes, no user-world changes. Same isolated ALPHA_HOME_V1 seed 17 fixture `/tmp/alw-alpha-week-dev70d23-final` with target 10080 minutes. Resumed at 1620 minutes, reached 1695 (28h15m), clean PARTIAL_TIME_BUDGET exit 0. Soft budget 105s; checkpoint completion took total 162s as logged. 11873 events, 114 samples, 10 cold reopens overall; two new proofs at 1680 and 1695. All 109 existing samples match DEV70d25 exactly. No active process; fixture outside release. 10/10 existing report tests and 7/7 architecture/build gates PASS. Full week, live LLM, macOS/browser and stable release remain open.

New evidence: Mia planted lettuce at absolute sim minute 697, Tim tended it at 1024, took harvest job at 2137 and picked 3 units at 2165 (elapsed 28h05m). At final checkpoint he carries 3, stored and consumed remain 0. No delivery, meal or repeat planting yet proven. Radish still growing. Garden/livelihood state was read from the SQLite fixture only after comparing persisted seq/hash to final replay proof; not another replay. All seven jobs completed (168 EUR total), no active or available offer; daily renewal not artificially changed. Household balance 758.40 EUR, food 8 units, depot 76, tank 53. No empty fridge, empty tank or critical hunger in sampled observations. Only 75 minutes new evidence; repeated full replay is expensive. Recommend longer uninterrupted local segments per DEV70d23_WEEK_RUN.md, without weakening checks. No claim of weekly or welfare pass.

- DEV70d26_WEEK_PROGRESS.json: actual measurement
- DEV70d26_WEEK_SUMMARY.json: derived read-only summary
- DEV70d26_GARDEN_WORK_EVIDENCE.json: verified-state projection
