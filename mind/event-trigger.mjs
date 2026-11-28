/** Pure, actor-scoped event trigger & token telemetry helpers for Mind 2.0.
 * Zero I/O, zero SQLite dependency, zero private memory access.
 */
export function detectUrgentMindTrigger(p, isSupported = () => true) {
 if (!p || !Array.isArray(p.residents) || !Array.isArray(p.choices)) return null;
 const eligible = p.choices.filter(isSupported);
 if (!eligible.length) return null;
 const canAct = id => {
  const r = p.residents.find(x => x.id === id);
  return !!r && (r.bladder === null || r.bladder === undefined || r.bladder < 73);
 };
 // 1. Proactive/critical hunger (before deterministic hard lock at 78, or >=80 if still free) with an eligible PANTRY/EAT choice
 for (const r of p.residents) {
  if (Number.isFinite(r.hunger) && r.hunger >= 68 && canAct(r.id) &&
      eligible.some(c => c.personId === r.id && (c.kind === 'PANTRY' || c.kind === 'EAT'))) {
   return { reason: 'CRITICAL_HUNGER', personId: r.id };
  }
 }
 // 2. Open community vote waiting for a resident
 const voteChoice = eligible.find(c => (c.kind === 'TRADE_VOTE' || c.kind === 'CONSTRUCTION_VOTE') && canAct(c.personId));
 if (voteChoice) {
  return { reason: 'OPEN_COMMUNITY_VOTE', personId: voteChoice.personId };
 }
 // 3. Recent rejected/failed decision within 15 sim minutes (supports canonical simMinute and legacy at)
 const recent = Array.isArray(p.recentDecisions) ? p.recentDecisions : [];
 for (let i = recent.length - 1; i >= 0; i--) {
  const rec = recent[i];
  if (!rec || !['REJECTED', 'FAILED'].includes(rec.outcome)) continue;
  const recMinute = Number.isSafeInteger(rec.simMinute) ? rec.simMinute : (Number.isSafeInteger(rec.at) ? rec.at : null);
  const age = Number.isSafeInteger(p.simMinute) && recMinute !== null ? p.simMinute - recMinute : null;
  if (age !== null && age >= 0 && age <= 15 && canAct(rec.personId) &&
      eligible.some(c => c.personId === rec.personId)) {
   return { reason: 'REPEATED_INTENT_FAILURE', personId: rec.personId };
  }
 }
 return null;
}

export function createMindMetrics() {
 return {
  calls: 0,
  measuredCalls: 0,
  unmeasuredCalls: 0,
  inputTokens: 0,
  outputTokens: 0,
  eventTriggeredCalls: 0,
  lastTriggerReason: null
 };
}

/** Records provider token usage without letting unknown counts masquerade as measured zero. */
export function recordMindUsage(metrics, llm, triggerReason = null) {
 metrics.calls++;
 const hasIn = Number.isSafeInteger(llm?.inputTokens) && llm.inputTokens >= 0;
 const hasOut = Number.isSafeInteger(llm?.outputTokens) && llm.outputTokens >= 0;
 if (hasIn || hasOut) {
  metrics.measuredCalls++;
  if (hasIn) metrics.inputTokens += llm.inputTokens;
  if (hasOut) metrics.outputTokens += llm.outputTokens;
 } else {
  metrics.unmeasuredCalls++;
 }
 if (triggerReason) {
  metrics.eventTriggeredCalls++;
  metrics.lastTriggerReason = triggerReason;
 }
 return metrics;
}
