/** Cost Manager with budget reservation before every API call.
 *  Tracks spent, reserved (in-flight), and remaining budget in micro-USD.
 */
import { config } from './config.mjs';

export class CostManager {
  constructor(totalBudgetUsd = config.budget.totalUsd) {
    this.totalBudget = totalBudgetUsd;
    this.spent = 0;          // confirmed cost in USD
    this.reserved = 0;       // in-flight reservations in USD
    this.log = [];           // { ts, model, action, inputTokens, outputTokens, costUsd, reserved }
    this.modelStats = {};    // { [model]: { calls, totalCost, totalInput, totalOutput, successes, failures } }
  }

  /** Current available budget (total - spent - reserved). */
  available() { return Math.max(0, this.totalBudget - this.spent - this.reserved); }

  /** Estimate the worst-case cost of a request BEFORE sending it.
   *  Includes the reserve margin for retries and output overrun. */
  estimateCost(model, inputTokens, maxOutputTokens) {
    const spec = config.radium.models[model];
    if (!spec) throw new Error(`UNKNOWN_MODEL: ${model}`);
    const inputCost = (inputTokens / 1_000_000) * spec.inputPer1M;
    const outputCost = (maxOutputTokens / 1_000_000) * spec.outputPer1M;
    return (inputCost + outputCost) * config.budget.reserveMarginFactor;
  }

  /** Reserve budget for an upcoming request. Returns a reservation ticket or null if over budget. */
  reserve(model, inputTokens, maxOutputTokens) {
    const estimate = this.estimateCost(model, inputTokens, maxOutputTokens);
    if (estimate > this.available()) return null;
    const ticket = { id: `rsv-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      model, inputTokens, maxOutputTokens, estimate, ts: new Date().toISOString() };
    this.reserved += estimate;
    return ticket;
  }

  /** Settle a reservation with actual usage. */
  settle(ticket, actualInputTokens, actualOutputTokens, success = true) {
    const spec = config.radium.models[ticket.model];
    const actualCost = ((actualInputTokens / 1_000_000) * spec.inputPer1M) +
                       ((actualOutputTokens / 1_000_000) * spec.outputPer1M);
    this.reserved = Math.max(0, this.reserved - ticket.estimate);
    this.spent += actualCost;
    // Update model stats
    const stats = this.modelStats[ticket.model] ??= { calls: 0, totalCost: 0, totalInput: 0, totalOutput: 0, successes: 0, failures: 0 };
    stats.calls++;
    stats.totalCost += actualCost;
    stats.totalInput += actualInputTokens;
    stats.totalOutput += actualOutputTokens;
    if (success) stats.successes++; else stats.failures++;
    // Append log
    this.log.push({ ts: new Date().toISOString(), model: ticket.model, inputTokens: actualInputTokens,
      outputTokens: actualOutputTokens, costUsd: actualCost, success });
    return actualCost;
  }

  /** Cancel a reservation without spending. */
  cancel(ticket) {
    this.reserved = Math.max(0, this.reserved - ticket.estimate);
  }

  /** Is budget exhausted? */
  isExhausted() { return this.available() <= 0.001; }

  /** Summary report. */
  report() {
    return {
      totalBudget: this.totalBudget,
      spent: Math.round(this.spent * 1_000_000) / 1_000_000,
      reserved: Math.round(this.reserved * 1_000_000) / 1_000_000,
      available: Math.round(this.available() * 1_000_000) / 1_000_000,
      calls: this.log.length,
      modelStats: { ...this.modelStats },
      log: [...this.log],
    };
  }
}
