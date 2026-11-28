# RC20 QA17 — destination-purpose boundaries (freeze OPEN)

## Scope
Verified all 2221 entries of the QA16 release archive. One production source changed: `simulation/sandbox-web/operational-world-ports.mjs`. No domain model, dependency, DB schema, world reset, new launcher or independent route planner. Test sources/runner updated. See `RC20_QA17_evidence/runtime-change.json`.

## Four confirmed gaps
- Market: assigned seller at an unopened shift or buyer with available market stock, accepted shift and wallet; exact counter or seller destination.
- Food supply: actor and phase, depot vs fridge or market delivery, legitimate shared basket acquisition/return.
- Food needs: own accessible pantry approach or available market counter, not arbitrary destination or door.
- Workshop: current custody receipt ties cargo to site; needed stock source, site storage, real production station and home-practice output return.
All reuse published layout geometry, existing construction/residential projections and `previewApproach` for staging/door operations. The canonical world still validates physical paths and resource use. This is a trusted internal destination-purpose boundary, not a proof of every exact planner decision or a general security sandbox.

## Regression evidence
QA16: all four initial off-purpose moves committed. QA17: all ten initial off-purpose probes denied, no version delta. Active food probes: 3 legitimate routes committed, 3 unrelated routes rejected with zero version delta. Real P07 closed bedroom door: permitted staging tile and opening, unrelated door denied. 145/145 final focused test executions pass; also actual house practice and external workshop integrations pass, including cold reopens. Local market integration: INCOMPLETE (exit 124). The historical 127/127 groups are retained as QA16 evidence only; QA17 full-plan requalification remains open. Nine static gates, three packer tests, 155 compiled artifact fingerprints pass.

## Current offline freeloop
QA17 runtime `cd816b19130d5af5608860380be71f6325055ecda660b15f8cab17a40c18eadb`: 720/2880 minutes, 5491 journal events, 49 samples, 3 cold-reopen checkpoints. Exact matching sample prefix and checkpoint state hashes to QA16. The previous 48-hour QA16 reference is preserved but cannot be claimed for QA17 because its host code differs.

## Admission (QA16 reference runtime, NOT QA17)
Continued the saved QA16 admission world from minute 6019 to 6275, exactly two days after Emil's admission. Daily evidence: `{"stage": "daily-evidence", "personId": "emil", "days": [{"meals": 1, "toilet": 2, "rest": 13}, {"meals": 2, "toilet": 1, "rest": 22}], "showers": 2, "completedContacts": 1, "relationships": 3, "hunger": 52, "worldVersion": 41603}`. Strict cold replay: PASS (exit 0). [{"stage": "verified", "personId": "emil", "coldSeconds": 176.7, "strictReplayThroughVersion": 41603, "continuedThrough": 6335}]. Evidence retains the QA16 runtime, not a fresh QA17 admission proof.

## Open gates
Six other operational ports (construction, visitor, maintenance, workContinuation, furnishing, furnishingUse) still lack exhaustive active-phase destination tests. Full QA17 regression and 48-hour run, current-runtime rare integrations beyond those explicitly tested, compiler 5.9.3, actual device and live provider remain open. No freeze claim.

The interrupted market integration nevertheless recorded a canonical sale at minute 2365 (sequence 13514; Sarah bought bread from Nora). This is an interim SQLite observation, not a passed full integration. See `RC20_QA17_evidence/market-observation.json`.
