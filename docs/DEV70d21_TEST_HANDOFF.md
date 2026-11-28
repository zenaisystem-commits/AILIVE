# DEV70d21 — First Home user test handoff

Feature freeze. Based on fresh extracted DEV70d20. No engine, dashboard, world data, dependencies or compiled runtime changes. V2 remains opt-in.

## User-facing change

After the world has stopped: `bash Starten.command --testbericht`. Uses the existing operation lock, reads observation JSONL only and creates a separate mode-0600 ALPHA_TESTBERICHT.json under logs/alpha-share/export-*. Export release, aggregate numerical observations and fixed warning codes only; no arbitrary log messages, credentials, identifiers, raw save files, or file paths in JSON. No network transmission. Review file before sharing. No observations: explicit error. Open/malformed/unsafe observation: partial status, exit code 2; no fabricated results. CLOSED is a closed sampled stream, not canonical replay. Export release does not identify historical runtime versions; run order unspecified. Mac and actual browser user acceptance remain open.

## Evidence

Linux Node 22.16.0: `node --test tools/alpha-share-report.test.mjs tools/alpha-observation.test.mjs tools/alpha-first-start.test.mjs` 13/13 (five new test cases). `node --test tools/studio/menu-server.test.mjs tools/alpha-unified-start.test.mjs` 8/8, including real isolated Studio launch, offline six-resident Alpha Home, stop, public test report command with six observed residents, same sample count as the run inventory, backup and existing supervisor restart checks. These are short operational integration tests, not a new 24h simulation. DEV70d19 day proof retained. No user save touched. No macOS hardware or live browser test performed.

Next: actual user run, send report plus optional symptom/time, only fix reproduced release blockers.
