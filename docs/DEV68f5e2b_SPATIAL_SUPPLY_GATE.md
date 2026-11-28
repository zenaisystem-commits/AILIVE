# DEV68f5e2b — Spatial supply and infrastructure research

## Contract
Read-only study in the existing verification block. `node simulation/scripts/run-supply-site-survey.mjs` evaluates the published P07 geometry with the canonical pathfinder, open public doors, no people, private and care rooms excluded. Uses actual interaction-neighbourhoods, not distance between furniture centres. Explicit hypothetical anchors (46,37) and (53,37); entrance corridor anchor (49,36) is protected by study input. This is not a buildability assessment: a point anchor is not a footprint, and rights, cost, entrances, delivery logistics, future demand and dynamic obstacles have not been validated. No change to the physical map, simulation rules, task assignment, world state or permissions. No automatic relocation or creation of stock.

## Structural result
Current depot (10,37) to fridge (38,5): 78 steps. Hypothetical anchors: 42 and 43 steps, saving 36 and 35 respectively (46% and 45% of the modelled one-way path). Protected candidate rejected. These are static public-route estimates, not actual time savings. The canonical depot also serves other goods and tool pickup; relocation must consider their access and receipts, rather than editing the food coordinate independently.

## Reproduction
`node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 480 --max-seconds 240 --seed 17 --basket-research SOCIAL --route-trace --integrated-life-trace --welfare-trace --report /tmp/spatial-17-social.json` (repeat with seed 73; use LIFE and add `--selection-trace` for pilot). Temporary SQLite worlds only. Both profiles use existing mechanics; the survey does not affect decisions.

## Matched eight-hour evidence
Four runs PASS_INVARIANTS, eight cold reopens. Seed 17 both profiles: 8 bread delivered minute 781, travel 1946 person-minutes, anyCritical 961. Seed 73 SOCIAL: 4 bread delivered minute 842, travel 1927, anyCritical 842; LIFE: 4 bread delivered minute 865, travel 1939, anyCritical 1170. LIFE earns 48 EUR more in seed 73 but delivery is 23 minutes later and critical exposure increases by 328 person-minutes. Seed 17 equal; no demonstrated net benefit, do not promote. 57 targeted tests including five new. 397 production files, 128 runtime modules untouched. Proof includes full reports and route paths.

## Next gate
DEV68f5e2c: research-only infrastructure layout comparison with equivalent resources, coherent depot-linked pickup sites and valid placement/authority. Test actual deliveries, cost, movement, welfare, opportunity and replay; no modification of existing saves, no production promotion of LIFE or the hypothetical sites without demonstrated net benefit. Later, inhabitants may propose changes through existing community consent; do not substitute research analyst knowledge for private NPC knowledge. Full QUICK/FULL, long-run, Mac/GUI and GitHub remain open.
