# DEV70d11 – Predictive paid-work planning (V2 opt-in)

## Implementation
- Reproduced DEV70d10 seed 41 over 360 minutes with per-ten-minute observations of active contract, actor and care. Lea accepted at 577; at 580 bladder 73/hygiene 44, both toilets reserved. At 608 reserved WC, at 660 still waiting at fixture. Eventually care and food completed; at 840 still walking to desk. No confirmed work. This is a scheduling mismatch, not proof of an unrecoverable contract.
- `paid-work-window.mjs` estimates conservative drift over route and 25-minute work period, using hunger 30, bladder 15, hygiene 25 min/point. Arrival must be below hunger 78/bladder 73 and above hygiene 43; projected completion must remain below hunger 90/bladder 92 and above hygiene 43. Both task arbiter and actual autonomous claim check it, V2 only. These are advisory pilot thresholds, not domain permission or a new clock. Active commission/resume semantics unchanged. Can delay new commitments; no generalized personal task lifecycle, abandonment or transfer added.
- First seed 41 rerun reached 22/25 minutes by minute 660, then failed in furnishing dispatcher (`FOUNDER_MANDATE_REQUIRED`). Fixed by filtering eligible buyers to founders with live PROCUREMENT mandate, and soft handling only expected founder rejection on FURNISH_ORDER. No invented mandate or weakening canonical guard; nonfounder purchase-request service still open. Other unexpected errors propagate.
- Freerun verifier now records tile, worker needs and current care reservation/session. No core changes.

## Acceptance
Final release code: V2 P07 everyday, 17/41/73, 480 minutes each, no manual assignment or LLM, no Alpha-Home. All 3/3 PASS_INTEGRITY, 6/6 identical verify results at cold reopen. By 360 minutes 0/1/1 commissions (DEV70d10: 0/0/0), by 480 minutes 1/1/2; earned cents 2400/2400/4800; ending balances 50640/50640/38640 (seed73 additionally 14400 construction reserved). All three ordered catchment; seed73 delivered, none installed yet. No exports. This is not proof of self-sufficiency. Seed17's earlier catchment timing regressed (order at 901 instead of 796); priority competition requires monitoring.

29/29 targeted tests (4 new, 25 existing): paid-work-window, resident-task-arbiter, founder-external-work, task-interruption, work-continuation-policy, founder-furnishing-dispatch, financial-reaction-policy. Seven static checks pass including project, runtime fingerprint (129 modules) and architecture (407 production files). No build required: TypeScript/core unchanged. Evidence includes baseline trace and intermediate failed run, not counted as pass.

## Open
Full permission audit; 24h/72h and Alpha-Home/LLM runs; sustainable supply, personal job abandonment/transfer, generalized commitments, subjective knowledge, delegation to administration. Default activation off. No world reset, new dependency or production database access.
