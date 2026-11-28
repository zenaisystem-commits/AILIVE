# DEV68f4a – Crisis & Resilience Research

## Scope and architecture
- Existing Verification block: `simulation/scripts/verify-crisis-adaptation.mjs`. Reuse INCOME research profile, existing canonical `HOUSEHOLD_ORDER` and `HOUSEHOLD_DELAY_DELIVERY`, welfare and cashflow evidence, no new runtime rules, ledgers, permissions, actors, or laws. This standalone offline CLI never accepts a source database or a world path. Each arm creates and removes its own fresh temporary world; no HTTP listener or model calls.
- Seeds 17/41/73 allowed, fixed horizon 165 minutes; one identical, explicitly initiated apple order (12 units) in each arm. Initial and pre-intervention canonical proof and order must agree. Only B may delay the matching future order once by 60 minutes; missing, mismatched, due, or already delayed order rejects the experiment. Engine independently validates the operation. No forced resource subtraction, direct SQLite writes or emergency gifts. The order is a fixture, not an autonomous resident choice.
- Every minute check food and water conservation, nonnegative funds, exact minute coverage, existing welfare thresholds and cashflow receipt reconciliation. Check both arms with cold replay at minutes 100 and 165. A delivery at the depot does not mean food has reached the fridge. No delivery before new due date; delay must not debit funds again. Intervention scope is confined to the test runner, not an NPC or production dispatcher permission.
- Report distinguishes technical invariants from resident wellbeing, individual burden and observed consequences. No automatic policy promotion even if one arm performs better. A lack of measurable difference is not proof of resilience under severe scarcity.

## Reproduction
`node simulation/scripts/verify-crisis-adaptation.mjs 73 > /tmp/crisis.json`

## Next gates
- Longer/lower-stock experiments via legitimate events, separate delay, unavailable equipment and income interruption. Pre-register outcome measures; use same seeds, initial proofs and intervention eligibility. Include individual welfare, time to recovery, own alternatives, unused resources, delayed downstream tasks and social responses. Never change a live save or make an actor know hidden research data.
- Existing persistent personal market, autonomous purchase/delivery/replay and earned income A/B remain open. Full QUICK/FULL, multiday/multiseed, GUI/Mac, GitHub and production activation remain open. DEV68f5 learning only from confirmed outcomes, DEV69 norms/governance, DEV70 businesses, DEV71 institutions retain their gates.

## Executed evidence
45/45 targeted tests across two groups (2 new), all six release gates passed. Seed 73, both 165-minute arms passed, 1206/1207 events; verified cold reopens at 100 and 165. Same initial and pre-intervention canonical proofs. 12 apples received at depot at minute 570/630; both spent 1440 cents, final available 58560, no cashflow gaps. Both consumed 5 food units, no transported units, fridge 3 apples and 0 bread, high hunger 8 person-minutes, any critical 182 person-minutes, empty fridge 0 minutes; welfare reports identical. Initial depot already held 48 apples and 48 bread; no demonstrated crisis-induced adaptation, no severe scarcity. See `DEV68f4a_CRISIS_PROOF.json`. Next isolate a genuine shortage through legitimate existing mechanics.
