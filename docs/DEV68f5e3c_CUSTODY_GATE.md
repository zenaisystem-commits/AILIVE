# DEV68f5e3c — Shared responsibility and resource custody

## Scope
Isolated offline CUSTODY profile inherits GOODLIFE unchanged except one bounded return-window exception in the existing food-supply dispatcher. A journal-derived shared basket previously acquired by this dispatcher can be returned while another actor has a supply assignment, if kitchen stock is at least four units and the route is at most twelve steps. A collecting assignment within ten minutes of its 120-minute lease boundary is excluded. Existing ownership, reservations, care, hunger, recovery, elective protection, route and domain validation are unchanged. No new task ledger, movement override, free replacement, legal rule, or automatic production promotion. A successful exception consumes the dispatcher opportunity for that minute (may postpone the other supply action until the next tick). Failed actions fall back to the original supply path. The thresholds are experimental; route estimate is not guaranteed arrival. Profile markers isolate launch directories, not deliberately copied same-seed databases.

## Result
Two 480-minute CUSTODY runs vs archived GOODLIFE controls from DEV68f5e3b, seeds 17 and 73. Seed 17 all 33 sampled states identical, no return, eight bread and four apples delivered. Seed 73 first differing sample at minute 810: actual STORE at minute 809 by Lea; basket unavailable 395→243 minutes. Both seeds retain all three confirmed learning outcomes, and critical need exposure unchanged (970 and 825). Seed 73 still no apple delivery; return does not solve full supply liveness. No standard promotion. See proof for full runs and comparison.

## Reproduce
`node simulation/scripts/verify-alpha-maintenance-freerun.mjs --seed 73 --basket-research CUSTODY --minutes 480 --max-seconds 240 --personal-supply-trace --integrated-life-trace --welfare-trace --transport-trace --report /tmp/custody.json`

77 targeted tests (2 new test cases with multiple scenarios); six architecture/release checks. Next: focus on actual collection lease liveness and interruptions after basket return, then DEV69 voluntary coordination and emergent rules. No mandatory authority or new world. Full QUICK/FULL, longer/more-seed runs, linked pickup and GitHub upload remain open.
