# DEV70b — Employment and payroll foundation

Status: DOMAIN_PASS / ECONOMIC_CYCLE_OPEN. Not a completed labour market.

Canonical retail employment uses existing community consent, household funds, market stalls and personal wallets. A unanimous current-day approval for the exact terms is required. The first contract reserves 1350 cents, pays 15 cents per eligible minute for a maximum 90-minute shift, retains the existing 25-cent sales bonus, and refunds the unused reserve on ending. One paid contract per site/day. No automatic employer approval, independent enterprise treasury, long-term contract or application UI. Explicit actor-scoped employment commands and a read-only operations projection are available. Unpaid legacy shifts remain possible. Bulk clock jumps do not accrue wages. Expiry settlement requires the existing dispatcher or an explicit end command; raw clock advance alone does not refund escrow.

## Evidence
60 targeted tests passed (0 failures). New domain fixtures cover consent, funds, stock, duplicate acceptance, actual presence, competing activity, minute accrual, wage cap, money conservation, refund, and sale bonus. Scoped-command validation tested. TypeScript built. Existing restart regressions passed; a paid contract's own SQLite cold replay is not yet demonstrated.

Controlled build + 800-minute autonomous stocking verification FAILED: the grocery was built at minute 1085, but no stock reached it by minute 1885. The test remains available as a separate diagnostic, `node --test simulation/sandbox-web/verify-retail-employment-cycle.mjs`, intentionally outside QUICK discovery. A follow-up from a persistent snapshot (minute 1730, version 9625) attempting a real supply assignment was rejected with LIFE_SUPPLY_NOT_NEEDED. The exact cause of the absence of business deliveries is not established. No fabricated stock, wages or success results. No completed paid shift or new payroll cold replay proven in a physical household.

## Next major milestone
DEV70c: connect enterprise procurement, inventory, sales revenue, funded payroll and financial viability in a single canonical economic cycle. Then DEV71a public institutions and DEV71b urban growth. Remaining DEV69 social refinements stay deferred. Full QUICK/FULL and GitHub upload open. Existing worlds are not reset.
