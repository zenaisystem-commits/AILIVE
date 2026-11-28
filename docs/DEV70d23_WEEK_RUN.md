# DEV70d23 – First Home: resumable weekly acceptance

The 7-day target is 10,080 simulation minutes in the standard offline ALPHA_HOME_V1 profile (seed 17). This is an isolated engineering test, never the user's game save. No changes to simulation production modules, needs, assets, studio, or mind. No new dependencies. Founder V2 remains opt-in.

## Run in controlled segments

Node 22.16+; from project root (macOS/Linux, bash):

```bash
RUN="${TMPDIR:-/tmp}/alw-alpha-week-first"
node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 10080 --state-dir "$RUN" --segment-minutes 240 --max-seconds 600
# Repeat after a clean PARTIAL_TIME_BUDGET pause:
node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 10080 --state-dir "$RUN" --segment-minutes 240 --max-seconds 600 --resume
# Read progress; exit 2 intentionally means not fully verified:
node tools/alpha-home-day-report.mjs "$RUN/progress.json"
```

Use a new private direct child of the system temp directory named `alw-alpha-week-*`. The directory is created by the script and must not already exist on the first invocation. `--resume` requires the same target and runtime fingerprint; only clean pauses with a verified final checkpoint are supported. One process at a time. The wall-time budget is soft because a checkpoint must finish. No restart after a forced kill or failed run is claimed: a stale lock or non-paused report blocks automatic resume. Do not remove a lock from a live process. Keep test data separate from the distribution; OS temp can be cleared. Production databases and private checkpoint keys must not be included in the release ZIP.

The original ephemeral research mode remains available. Normal mode samples every 15 minutes, validates food/water conservation, nonnegative household money and need ranges, and verifies full replay/cold reopen at least every 240 minutes (plus segment boundaries). Resume additionally verifies the recorded proof and serialized last observation before any new advancement. Reports summarize days and distinguish full days from partial ones. Reported checkpoint coverage is not a fresh independent replay; sampled minima are not continuous minima. Technical success is not a welfare claim.

## Verification and evidence

Linux Node 22.16.0: three clean 240-minute segments, two explicit process resumes, 720/10080 minutes, 5324 journal events, 49 observations, 3 verified cold reopens. All samples and all three checkpoint proofs exactly match the corresponding prefix of DEV70d19. 8/8 targeted Node tests PASS (includes pause/resume against a 30-minute one-shot, refusal of changed target/code/proof and existing lock, report and normal Alpha profile tests). Seven static architecture gates PASS. First test implementation rejected valid serialized sample because undefined crop fields were omitted in JSON; corrected and retested. Earlier preliminary run interrupted by test execution time limit, not used as acceptance evidence. No 7-day PASS or new evidence beyond prior 24h horizon. Fixture at /tmp/alw-alpha-week-dev70d23-final on the test host, not in the archive. No live LLM, real macOS/browser acceptance or productive V2 activation.

- `DEV70d23_WEEK_PROGRESS.json`: actual partial measurement.
- `DEV70d23_WEEK_SUMMARY.json`: read-only analysis.
