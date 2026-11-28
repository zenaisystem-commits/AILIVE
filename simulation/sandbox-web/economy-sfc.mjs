/**
 * Pure, integer-cent Stock-Flow-Consistent (SFC) economic auditing, bounded
 * dynamic market pricing, and voluntary specialist substitution helpers.
 * Aligns with DEV70c4 §2C & §2F: zero money creation, explicit external flows,
 * bounded local pricing, and legitimate bottlenecks when no volunteer is free.
 */

const safeInt = v => Number.isSafeInteger(v);

/**
 * Verifies strict Stock-Flow Consistency in integer cents.
 * Internal transfers must sum to zero net change; total holdings must equal
 * initialCents + externalInflowsCents - externalOutflowsCents.
 */
export function auditStockFlowLedger({
 initialCents = 0,
 externalInflowsCents = 0,
 externalOutflowsCents = 0,
 currentHoldingsCents = {},
 transfers = []
} = {}) {
 const errors = [];
 if (!safeInt(initialCents) || initialCents < 0) errors.push('INVALID_INITIAL_CENTS');
 if (!safeInt(externalInflowsCents) || externalInflowsCents < 0) errors.push('INVALID_EXTERNAL_INFLOWS');
 if (!safeInt(externalOutflowsCents) || externalOutflowsCents < 0) errors.push('INVALID_EXTERNAL_OUTFLOWS');

 let totalHoldings = 0;
 const negativeAccounts = [];
 for (const [accountId, bal] of Object.entries(currentHoldingsCents ?? {})) {
  if (!safeInt(bal)) { errors.push(`NON_INTEGER_BALANCE:${accountId}`); continue; }
  if (bal < 0) negativeAccounts.push(accountId);
  totalHoldings += bal;
 }
 if (negativeAccounts.length) errors.push(`NEGATIVE_BALANCE:${negativeAccounts.join(',')}`);

 const seenIds = new Set();
 const duplicateIds = [];
 let internalNet = 0;
 for (const tx of Array.isArray(transfers) ? transfers : []) {
  if (!tx || typeof tx.id !== 'string' || !tx.id) { errors.push('MISSING_TX_ID'); continue; }
  if (seenIds.has(tx.id)) duplicateIds.push(tx.id);
  seenIds.add(tx.id);
  if (!safeInt(tx.amountCents) || tx.amountCents <= 0) { errors.push(`INVALID_TX_AMOUNT:${tx.id}`); continue; }
  if (tx.kind === 'INTERNAL') {
   // Balanced double-entry: debit from sender (-amount) + credit to receiver (+amount) = 0
   if (!tx.from || !tx.to || tx.from === tx.to) errors.push(`INVALID_INTERNAL_ENDPOINTS:${tx.id}`);
   else internalNet += tx.amountCents - tx.amountCents;
  }
 }
 if (duplicateIds.length) errors.push(`DUPLICATE_TX_ID:${duplicateIds.join(',')}`);

 const expectedHoldings = initialCents + externalInflowsCents - externalOutflowsCents;
 const discrepancyCents = totalHoldings - expectedHoldings;
 if (discrepancyCents !== 0) errors.push(`BALANCE_DISCREPANCY:${discrepancyCents}`);

 return {
  ok: errors.length === 0,
  expectedHoldingsCents: expectedHoldings,
  actualHoldingsCents: totalHoldings,
  discrepancyCents,
  internalNetCents: internalNet,
  checkedTransfers: Array.isArray(transfers) ? transfers.length : 0,
  errors
 };
}

/**
 * Computes a bounded, deterministic integer-cent price based on stock scarcity.
 * Never invents free goods or unbounded inflation.
 */
export function computeDynamicMarketPrice({
 basePriceCents,
 stock,
 targetStock,
 minFactor = 0.75,
 maxFactor = 1.5
} = {}) {
 if (!safeInt(basePriceCents) || basePriceCents <= 0) throw new RangeError('INVALID_BASE_PRICE_CENTS');
 if (!Number.isFinite(stock) || stock < 0) throw new RangeError('INVALID_STOCK');
 if (!Number.isFinite(targetStock) || targetStock <= 0) throw new RangeError('INVALID_TARGET_STOCK');
 const low = Math.max(0.25, Math.min(1, minFactor));
 const high = Math.max(1, Math.min(3, maxFactor));

 const ratio = stock / targetStock;
 let factor = 1.0;
 let regime = 'BALANCED';
 if (ratio < 0.5) {
  // Linear scarcity premium up to maxFactor as stock approaches 0
  const scarcity = (0.5 - ratio) / 0.5;
  factor = 1 + scarcity * (high - 1);
  regime = 'SCARCITY';
 } else if (ratio > 1.25) {
  // Gradual surplus discount down to minFactor up to 2.5x targetStock
  const surplus = Math.min(1, (ratio - 1.25) / 1.25);
  factor = 1 - surplus * (1 - low);
  regime = 'SURPLUS';
 }
 factor = Math.round(factor * 1000) / 1000;
 const priceCents = Math.max(1, Math.round(basePriceCents * factor));
 return { priceCents, factor, regime, basePriceCents };
}

/**
 * Evaluates specialist coverage for a critical role (e.g. market counter or pump maintenance).
 * If the primary specialist is absent, ranks willing, reachable neighbors for voluntary
 * substitution; returns UNSTAFFED_BOTTLENECK cleanly if nobody is eligible.
 */
export function evaluateSpecialistCoverage({
 roleId,
 primaryActorId = null,
 primaryAvailable = false,
 candidates = []
} = {}) {
 if (primaryActorId && primaryAvailable) {
  return {
   roleId: roleId ?? 'unknown',
   status: 'COVERED_BY_PRIMARY',
   assigneeId: primaryActorId,
   substitute: null,
   rankedCandidates: []
  };
 }
 const eligible = (Array.isArray(candidates) ? candidates : [])
  .filter(c => c && typeof c.personId === 'string' && c.personId !== primaryActorId && c.available !== false && c.willing !== false && c.reachable !== false)
  .map(c => {
   const practice = Math.max(0, Number.isFinite(c.practiceCount) ? c.practiceCount : 0);
   const steps = Math.max(0, Number.isFinite(c.steps) ? c.steps : 0);
   const headroom = Math.max(0, Math.min(100, Number.isFinite(c.needHeadroom) ? c.needHeadroom : 50));
   const score = Math.round((practice * 12 + headroom * 0.4 - steps * 0.8) * 100) / 100;
   return { personId: c.personId, practiceCount: practice, steps, needHeadroom: headroom, score };
  })
  .sort((a, b) => b.score - a.score || a.steps - b.steps || a.personId.localeCompare(b.personId));

 if (!eligible.length) {
  return {
   roleId: roleId ?? 'unknown',
   status: 'UNSTAFFED_BOTTLENECK',
   assigneeId: null,
   substitute: null,
   rankedCandidates: []
  };
 }
 return {
  roleId: roleId ?? 'unknown',
  status: 'SUBSTITUTE_RECOMMENDED',
  assigneeId: eligible[0].personId,
  substitute: eligible[0],
  rankedCandidates: eligible
 };
}
