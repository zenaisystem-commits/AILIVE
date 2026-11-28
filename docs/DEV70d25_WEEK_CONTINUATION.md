# DEV70d25 — First Home: beyond the first day

Feature freeze; no production simulation or mind changes, dependencies or production saves touched. Same private fixture `/tmp/alw-alpha-week-dev70d23-final`, offline ALPHA_HOME_V1, seed 17, 10080 minute target. Resumed from 1170 to 1440 minutes (segment 270, soft budget 145s), then 1440 to 1620 (segment 180, soft budget 120s). Both runs exited 0, PARTIAL_TIME_BUDGET, final verified pause, no active process or lock. All 97 samples through 1440 and the 1440 proof exactly match DEV70d19. New evidence: 180 minutes of day 2; 11322 events and 8 verified cold reopens in total. Full week remains incomplete. See DEV70d23_WEEK_RUN.md for commands and restrictions. Fixture retained separately, not in ZIP.

Read-only diagnostics distinguish refrigerator stock from depot stock, delivered and consumed counters, and sampled empty food with corresponding depot stock. At 24h, 84 depot units remained, despite three bread shortage episodes with bread available in the depot; this is a transport clue, not a proven cause. At 27h 76 depot units, 8 fridge units, tank 58, balance 758.40 EUR, cumulative earnings 168 EUR. No vegetable produce stock at last observation; no new earnings in day 2 so far. Samples are not continuous evidence; no welfare pass. 10/10 report tests and 7/7 static architecture/build checks passed. Live LLM, macOS/browser, longer term economic sustainability not accepted. V2 remains opt-in.

- DEV70d25_WEEK_PROGRESS.json: actual partial measurements.
- DEV70d25_WEEK_SUMMARY.json: derived analysis, not independent replay.
