# DEV68f4c2 — Autonomous Failure Response

## Architecture and scope
Existing Verification block: `simulation/scripts/verify-autonomous-outage.mjs` uses the normal offline INCOME research profile and the existing Host dispatch, canonical wear, resource conservation and welfare observer. No new profile, production dispatcher, domain, state, rights or society laws. New unit tests registered in QUICK. No external API. Temporary databases removed at the end.

## Experimental method and limits
Both fresh worlds use seed 17. Lea walks to the actual shared work desk. For the outage fixture, 12 explicitly accepted and cancelled ten-minute commissions produce 120 canonical wear minutes without earned income. The reference waits the same time at the desk without these work commands. The two histories differ; this is a matched seed/time reference, not a strictly isolated causal A/B. Setup suppresses normal Host dispatch (direct world clock advance); needs can accumulate and represent a confound. From minute 690 on, both worlds run normal full Host dispatch for 60 minutes without actor commands, exclusions or forced repairs. No modifications to live databases. Cold reopen at 30 and 60 minutes compares the full proof and observation.

Endpoint observations count zero-condition intervals, visible computer repair job starts, first observed restoration and actual earned income. They do not establish missed wages, exact within-minute job activity or individual intent. Alternative desk checks are only for the base HOUSE_LAYOUT, not a claim about constructed workstations in other worlds.

## Results
Both arms PASS_INVARIANTS; no observed computer repair or recovery in 60 minutes; condition remains 0 vs 120. No income in either arm, 60000 cents available. Outage arm 854 -> 1313 journal events; reference 714 -> 1155. Both: 181 high-hunger, 219 high-bladder, 141 low-hygiene, 316 any-critical person-minutes out of 360, with overlapping categories. Welfare equal; cannot attribute the delay specifically to unmet needs or the outage. No alternative desk in the base layout. Four successful cold reopens; resource balances verified at every sample. See proof JSON. 44/44 targeted tests (5 new, 39 existing maintenance), six architecture/authority/build gates, 382 production files, 128 unchanged core modules.

## Next and acceptance
Before changing maintenance priorities, run a longer, preferably naturally occurring wear experiment with representative pre-outage needs, and read-only eligibility/dispatcher trace (actual excluded actors, needs, route, tool/repair eligibility, competing jobs). Diagnose repair delay; preserve care and food priority, allow voluntary deferral/alternative employment. If no healthy reference can be matched, report separately and do not infer causation. Combined crisis DEV68f4d remains queued, followed by experiential learning DEV68f5, then institutions. No activation or autonomous success claim. Other seeds, full QUICK/FULL, multiday, GUI/Mac, GitHub remain open.

Reproduce from root: `node simulation/scripts/verify-autonomous-outage.mjs 17 60`.
