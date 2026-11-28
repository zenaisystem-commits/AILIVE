# DEV70d3 — Genesis-proven founder migration and procurement mandate pilot

## Runtime changes

- Explicit trusted root `core.enableFounderAuthority(worldId)` appends `FounderAuthorityEnabledV1` exactly once. No startup, HTTP, actor or LLM activation. A full archive validation including snapshots precedes the migration; the prepared world version is checked at commit. The roster is taken from the six NPCs in the original seed, cross-checked with `WorldInitialized` and seed hash, not the current residents or a leader ID. Existing state and historical receipts are not rewritten. An already-enabled genesis opt-in is rejected rather than migrated.
- Reducer requires independently supplied genesis for this specific event; it reconstructs expected payload and checks the envelope and fixed host command key. Full replay derives genesis from the first event, strict archive replay from verified seed, and snapshot/checkpoint replay receives verified seed. Direct suffix replay without provenance fails closed. Trusted genesis is a host-side replay argument, not an actor capability.
- Existing authorized orders can settle after migration. A failed transaction rolls back the migration. Existing checkpoints and snapshots before migration remain valid.
- Household procurement dispatcher, only with founder profile: for an affordable shortage, when no founder has an active procurement mandate, eligible idle/unoccupied founders can volunteer according to `initiative + persistence - quietPreference >= 5`. A 60 simulated minute mandate is committed under the selected NPC identity. Subsequent dispatch observes the mandate and can order. Others may decline; no founder is selected if all fail the heuristic. No new role with no affordable shortage. Scoped decision port permits only this 60-minute procurement grant, not admission, external work, arbitrary construction authority or revocation. The domain retains its existing independent validations.

## Proof

`npm run build` (Node 22.16.0; globally available TypeScript 5.8.3 instead of locked 5.9.3).

`node --test --test-concurrency=2 simulation/sandbox-web/founder-migration.test.mjs simulation/sandbox-web/founder-authority.test.mjs simulation/sandbox-web/founder-construction-approval.test.mjs simulation/sandbox-web/decision-world-ports.test.mjs tools/check-decision-ports.test.mjs` — 24/24 pass (5 new, 19 existing).

`node --test --test-concurrency=2 simulation/sandbox-web/household-procurement.test.mjs simulation/sandbox-web/governance.test.mjs` — 5/5 pass, including existing HTTP procurement run.

Migration proof includes SQLite rollback, idempotency, byte-equivalent event contents, historical snapshot and signed checkpoint across migration, export/import, cold reopen, forged roster denial, missing proof denial, and pending legacy order delivery. Procurement proof includes actual order after separate mandate receipt and a simulated case where no founder volunteers.

## Limits / next

No user's actual database shipped or migrated; temporary databases only. Default activation remains off. The pilot is an explicit deterministic personality/availability heuristic based on the existing shared-stock projection, not full subjective perception, a new cognitive engine, or an LLM decision. A recent voluntary resignation can still be reconsidered by the policy; persistent opt-out/cooldown, workload/needs, other scopes and autonomous construction approvals require further design/implementation. No live-LLM, multiseed or full opted-in host run. All remaining protected dispatch paths need safe handling before activation; external work acceptance vs. execution, multi-founder approvals/conflicts, external trade ledger, business cycle and rainwater repair remain open. Next: protect and split external job acceptance from execution, add other scoped mandate decisions and complete dispatcher audit before activating the standard world. Do not reset or copy a second production world.
