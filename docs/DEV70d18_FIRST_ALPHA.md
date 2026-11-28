# DEV70d18 — First Home: Alpha 0.1 test candidate

## Scope freeze

The immediate deliverable is a locally runnable observation alpha: the existing six-person Alpha Home (`ALPHA_HOME_V1`), one persistent world, offline rule intelligence by default for the recommended first run, the existing Studio and developer-side diagnostics. It must start, advance, stop, reopen and preserve its journal. Actual resident decisions remain unassisted. Do not add features simply to improve a metric. A failure of provisioning is an observation; a broken journal, unauthorized write or unrecoverable process is a technical blocker.

The existing city roadmap and experimental founder V2 rules are retained. They are not enabled in Alpha Home and are not prerequisites for this first observer test. DEV70d17's historical replay (90,715 events) is V2 research evidence, not Alpha Home acceptance. Newcomer/cottage service, general political authority audit, city expansion, full economic balance, live providers and indefinite welfare are later work. Do not automatically migrate a user save or introduce a second productive world.

## First local run

Extract into a new folder, keep an existing installation and its private data intact, and use Node.js 22.16 or newer. On macOS double-click `Starten.command`; on Linux use `bash Starten.command`. In Studio open Hilfe & Sicherheit, run its safety check, then Simulation → Offline starten. No API keys required. Start at real time. Inspect residents' needs, activity and resources; note the simulation time and symptoms. Stop using the Studio control, wait for verified completion, and reopen the same installation rather than resetting the world. Back up when stopped. Never send private data or API keys with a report. Browser closure is not process termination.

The Studio version badge now comes from the installed project's `VERSION`, using a strict plain-text DEV identifier and a safe fallback. The first-run sheet is updated. No change to simulation domain, dispatcher, world profiles or journal rules.

## Actual alpha profile checks

- Node v22.16.0, Linux, isolated test directories.
- 16/16 launch / unified-start / Studio / recovery tests on the inherited runtime, including verified restore after a killed process, duplicate-writer rejection, authenticated inspector, unattended observation, and the real Studio lifecycle. The Studio badge was changed afterward; its new regression was run separately.
- New version badge regression: 1/1 PASS, including missing/malformed VERSION.
- Four-hour free run in actual Alpha Home, seed 17: PASS_INVARIANTS, 1,737 journal events, strict cold reopen equal. Five food portions consumed, three apples remain and bread is empty in the refrigerator. Four bread portions physically picked up but delivery is still in progress. Tank 69, household 600 EUR, no earned income. No manual interventions or external AI. This is a testable baseline, not proof of stable provisioning.
- Complete evidence: `DEV70d18_ALPHA_HOME_4H.json`.

## Remaining before broad alpha release

1. Real-world user launch on target device, observe and record without injecting resources; test clean stop and same-world resume.
2. Resolve reproducible critical failures in basic supply, navigation, work continuity or save integrity only; prioritize evidence from real Alpha Home, not expansion of the feature catalog.
3. Longer same-profile run (full day/night and repeat supply), browser checks and optional separately budgeted live-provider test. No general guarantee of economic or welfare success.

The release is an offline local test candidate, not a finished city simulator or a full V2 acceptance. No productive save was touched.

## Final incremental checks

The actual Alpha Home eight-hour run (fresh seed 17) passed `PASS_INVARIANTS`. Its 4h intermediate projection and proof match the separate 4h test. At 8h: 3,387 journal events, cold reopens at both 4h and 8h with identical proof; six portions consumed, six portions in the fridge (three bread, three apple), four bread portions delivered autonomously by Jonas, four apples picked up and still in transit; tank 54, Nora at the pump with water transport not yet finished. Gross earned income 24 EUR, household 619.60 EUR. See `DEV70d18_ALPHA_HOME_8H.json`. This is not a full day or a multi-seed welfare proof.

After the badge change all five Studio menu-server tests passed. The existing Chromium DOM fixture passed desktop/mobile navigation and recovery views without page errors; this is a mocked browser fixture, not a full live UI test. The actual Studio server lifecycle is covered separately by Node integration tests. No provider calls were made.
