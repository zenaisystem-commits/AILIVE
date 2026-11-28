# Alpha 0.1 RC1 — First Home

**Status: local offline release candidate, not Stable.** Based on DEV70d30. The engine, profile, data formats and runtime fingerprint are unchanged; the only production changes are release-label parsing in the Studio and share report. No migration, reset, new dependency or provider activation. V2 founder authority remains experimental and opt-in.

## Acceptance evidence

- Continued the same isolated ALPHA_HOME_V1 seed 17 world, from 2850 to 2880 minutes. Verified cold reopen at 2880, identical state hash before/after reopen; all 191 previous observations and 15 proofs exactly preserved.
- 18515 events, 16 successful checkpoint cold reopens, 193 observations. 48 hours verified; planned 168-hour research run paused, **not a completed week**. Checkpoint fixture kept outside distribution.
- Cash EUR 779.60, cumulative earned EUR 192.00, fridge 6, depot 76, household tank 63, stored garden produce 7. Observed empty fridge samples 0, empty tank samples 0, high hunger samples 0. 15-minute samples do not establish continuous welfare.
- 23/23 targeted Node tests (Studio, startup, share export, daily analysis), 3/3 release packer tests; 7/7 static architecture/build gates. Actual Linux Studio server integration passed; no new true browser or Mac-device acceptance.
- Historical work evidence: [DEV70d30 work](DEV70d30_WORK_EVIDENCE.json). Eight completed commissions, including the renewed commission. First harvest, storage and resowing observed earlier. No claim of long-term economic self-sufficiency or complete garden consumption cycle.

## Release boundary

Read [first user run](RC1_FIRST_USER_RUN.md). Start via `Starten.command` with Node.js 22.16+; offline first. Existing worlds must be separately backed up, not overwritten or automatically migrated. Do not share private URLs, keys or saves. Use the share report only after stopping. The Studio is not a native iOS app.

Release candidate acceptance means ready for a practical test, not certified stable. Actual macOS/browser usage, Live-LLM, long-term welfare, seven-day research and the V2 activation gate remain open. Feature freeze remains in force during RC testing. Fix verified critical failures; do not change legitimate economic or social outcomes to force success. Move to Alpha 0.1 Stable only after actual target-device acceptance.

## Evidence files

- `RC1_WEEK_PROGRESS.json` — complete sampled verified prefix of the continuing week.
- `RC1_WEEK_SUMMARY.json` — derived summary, not independent replay.
- `RC1_TEST_EVIDENCE.txt` — targeted tests and static checks.

Continue the optional research week with [DEV70d23_WEEK_RUN.md](DEV70d23_WEEK_RUN.md). Do not start a second production world.
