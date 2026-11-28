/** Dynamic Model Router.
 *  Selects the most cost-effective model based on task attributes,
 *  model capabilities, budget, and historical success rates.
 *  Local/deterministic solutions always have priority. */
import { config } from './config.mjs';

/** Task difficulty levels and their characteristics. */
const DIFFICULTY = {
  trivial:  { reasoning: 0, coding: 0, context: 'small' },
  simple:   { reasoning: 1, coding: 1, context: 'small' },
  moderate: { reasoning: 2, coding: 2, context: 'medium' },
  complex:  { reasoning: 3, coding: 3, context: 'large' },
};

/** Score a model for a given task. Higher = better fit.
 *  Considers: cost efficiency, capability match, historical success, budget feasibility. */
function scoreModel(model, spec, task, costManager) {
  const diff = DIFFICULTY[task.difficulty] ?? DIFFICULTY.moderate;
  let score = 100;

  // Cost efficiency: heavily reward cheaper models
  const estimatedCost = costManager.estimateCost(model, task.estimatedInputTokens ?? 2000, task.maxOutputTokens ?? 1024);
  score -= estimatedCost * 500;  // penalize expensive options

  // Budget feasibility: reject if over budget
  if (estimatedCost > costManager.available()) return -Infinity;

  // Capability match: penalize under-qualified models
  if (diff.reasoning >= 3 && model === 'tycho-1.0') score -= 60;
  if (diff.coding >= 3 && model === 'tycho-1.0') score -= 40;

  // Context fit
  const inputTokens = task.estimatedInputTokens ?? 2000;
  if (inputTokens > spec.context * 0.8) score -= 100;  // approaching context limit

  // Historical success rate from cost manager stats
  const stats = costManager.modelStats[model];
  if (stats && stats.calls >= 2) {
    const successRate = stats.successes / stats.calls;
    score += successRate * 30;  // reward models that have worked before
    if (successRate < 0.3) score -= 50;  // penalize unreliable models
  }

  // Reward cheaper models for simpler tasks
  if (diff.reasoning <= 1 && model === 'tycho-1.0') score += 20;
  if (diff.reasoning === 2 && model === 'clarke-1.0') score += 10;

  return score;
}

export class ModelRouter {
  constructor(costManager) {
    this.costManager = costManager;
  }

  /** Determine if a task can be solved locally (without API calls). */
  canSolveLocally(task) {
    const localSolvable = ['lint_check', 'syntax_fix', 'formatting', 'file_analysis',
      'architecture_check', 'build_check', 'test_run', 'static_analysis'];
    return localSolvable.includes(task.type);
  }

  /** Select the best model for a task. Returns null if local solution preferred. */
  selectModel(task) {
    if (this.canSolveLocally(task)) return { method: 'local', model: null, reason: 'Task solvable with deterministic local tools' };
    if (this.costManager.isExhausted()) return { method: 'budget_exhausted', model: null, reason: 'Budget exhausted; cannot make API calls' };

    const models = config.radium.models;
    const scored = Object.entries(models).map(([name, spec]) => ({
      model: name, spec, score: scoreModel(name, spec, task, this.costManager),
    })).filter(m => m.score > -Infinity).sort((a, b) => b.score - a.score);

    if (scored.length === 0) return { method: 'no_model', model: null, reason: 'No model fits within budget or capability' };

    const best = scored[0];
    return {
      method: 'api',
      model: best.model,
      score: best.score,
      reason: `Selected ${best.model} (score: ${best.score.toFixed(1)}) for ${task.difficulty ?? 'moderate'} task`,
      alternatives: scored.slice(1).map(m => ({ model: m.model, score: m.score.toFixed(1) })),
    };
  }
}
