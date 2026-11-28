# DEV70d20 — First Home start validation

Feature freeze. Clean extracted DEV70d19 archive. No changes to simulation engine, domain, dashboard or compiled runtime. No existing player save touched. V2 still opt-in.

## Changes

- Starten.command checks Node >=22.16 before all modes, not just Studio. On Darwin only, if Node is missing, standard Homebrew locations are appended to PATH. An already selected Node installation is not replaced. Older versions fail with their detected version.
- Studio browser opening handles spawn errors and nonzero exit codes and prints one manual fallback notice without duplicating the private token URL. Terminal release label now uses VERSION rather than hard-coded DEV54.
- Current first-user checklist and release handoff updated.

## Evidence

- Linux, Node 22.16.0. `node --test tools/alpha-first-start.test.mjs tools/studio/menu-server.test.mjs`: 7/7 PASS. Two new unit tests (six old-Node launcher routes; browser opener failure/success branches with stub children). Five existing Studio tests include real process launch from isolated extracted layout, offline Alpha Home with six residents, real HTTP dashboard/operations requests, verified stop, isolated sandbox, diagnosis, backup, report, exit, access controls and credential isolation. The real starter subtest passed in 15.79 s.
- The actual browser attempt was blocked by the execution environment (`ERR_BLOCKED_BY_ADMINISTRATOR`); no live browser success claimed. The attempted test was not shipped. Mac Finder/Homebrew fallback not tested on actual macOS. No iOS-native server supported by the package.
- 24-hour runtime evidence retained from DEV70d19; not newly simulated. Runtime fingerprint unchanged. User device validation remains mandatory before broad release.

## Reproduce

`node --test tools/alpha-first-start.test.mjs tools/studio/menu-server.test.mjs`

First supervised run: follow `DEV70d20_FIRST_USER_RUN.md`. Only fix reproducible blockers. Do not add features or artificially rescue the simulation to pass an observation.
