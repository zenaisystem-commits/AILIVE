# Alpha 0.1 RC8 — First Home · First Run

## Scope

RC7 is the base. This release adds an explicit first-use route on the Studio start page: system safety check, offline world observation, and orderly stop/backup/report. The links only navigate to existing panels; no action, provider call, or write is triggered by selecting them. The steps are instructions rather than automatically certified completion. The quick-start text and first-user guide now use the actual RC7/RC8 navigation labels. No changes to the world view, simulation, data model, dependencies or existing permission gates.

## Evidence

- Before the small presentation change: 52/52 targeted Node regression tests. Real isolated starts, automatic clock, authenticated inspector, rejection of observation writes, crash after commit, watchdog on frozen process, restart, backup and restore, private settings and partial report export covered. See included RC8_TEST_EVIDENCE.txt for a compact summary.
- Seven architecture/build gates passed; 129-module runtime fingerprint intact. All 958 files in simulation/mind/memory/render match the RC7 release SHA-256 manifest. The incoming archive's 1918 hashes matched.
- The existing Chromium Studio fixture now tests the first-use route at 1440, 768 and 390 pixels, checks minimum button height, panel navigation and no automatic POSTs. Real menu source with simulated transport, not a live-browser integration. Two initial fixture assumptions (hash normalization and desktop disclosure state) were corrected in the test, not in the production routing code.
- Three packer unit tests passed.
- After RC8 UI and version changes: all five Studio server integration tests passed again, including actual offline start, stop, sandbox, backup, report and exit.
- Direct Chromium loopback navigation is blocked in this environment (ERR_BLOCKED_BY_ADMINISTRATOR). No attempt to bypass it. Native macOS/Safari/Windows acceptance and external LLM remain unverified. The 48-hour journal proof is inherited from RC1, not re-run. Weekly run remains incomplete.

## Gate

RC8 is a local offline release candidate, not Stable. Use the actual target device for a first start, observe, orderly stop, backup and resume. If a failure occurs, record its symptom and time; do not overwrite an existing world or share tokens/database. See RC8_FIRST_USER_RUN.md. Do not expand features before practical acceptance.
