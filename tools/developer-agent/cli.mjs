#!/usr/bin/env node
/** Developer Agent CLI – entry point for the self-adapting development agent.
 *  Usage: node tools/developer-agent/cli.mjs [--budget 2.00] [--dry-run]
 */
import { DeveloperAgent } from './agent.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
if (!dryRun) { console.error('Legacy host execution disabled. Use Starten.command for review-only proposals and optional isolated QA.'); process.exit(2); }
const budgetIdx = args.indexOf('--budget');
const budgetUsd = budgetIdx >= 0 ? parseFloat(args[budgetIdx + 1]) : 2.00;

if (isNaN(budgetUsd) || budgetUsd <= 0 || budgetUsd > 25) {
  console.error('Invalid budget. Must be 0 < budget <= 25 USD.');
  process.exit(1);
}

console.log('=== AI Living World · Developer Agent ===');
console.log(`Budget: $${budgetUsd.toFixed(2)} | Dry-run: ${dryRun}`);
console.log('');

const agent = new DeveloperAgent({ budgetUsd });

// Phase 1: Discovery
console.log('[Phase 1] Discovering project structure...');
const overview = agent.discover();
console.log(`  Blocks: ${overview.blocks.length} | Open gates: ${overview.knownOpenGates.length} | Tests: ${overview.testCommands.length}`);
console.log('');

// Phase 2: Task selection
console.log('[Phase 2] Selecting development task...');
const task = agent.selectTask();
console.log(`  Task: ${task.name}`);
console.log(`  Type: ${task.type} | Difficulty: ${task.difficulty}`);
console.log('');

if (dryRun) {
  console.log('[Dry-run] Would execute task with routing:', agent.router.selectModel(task));
  console.log('[Dry-run] No changes applied.');
  process.exit(0);
}

// Phase 3: Execute
console.log('[Phase 3] Executing development cycle...');
const result = await agent.executeTask(task);

// Phase 4: Report
console.log('');
console.log('=== Development Cycle Report ===');
console.log(`Task: ${result.taskName}`);
console.log(`Routing: ${result.routing?.reason}`);
console.log(`API call: ${result.apiCall?.method ?? 'none'} ${result.apiCall?.model ?? ''}`);
if (result.apiCall?.costUsd !== undefined) {
  console.log(`API cost: $${result.apiCall.costUsd.toFixed(6)}`);
}
console.log(`Patch applied: ${result.patchApplied}`);
if (result.verification) {
  console.log(`Architecture check: ${result.verification.architecturePassed ? 'PASS' : 'FAIL'}`);
  console.log(`Health check ran: ${result.verification.healthCheckRan ? 'PASS' : 'FAIL'}`);
  if (result.verification.diff) console.log(`Diff:\n${result.verification.diff}`);
}
if (result.error) console.log(`Error: ${result.error}`);
console.log('');
console.log('=== Cost Summary ===');
const cost = result.costReport;
console.log(`Budget: $${cost.totalBudget.toFixed(2)} | Spent: $${cost.spent.toFixed(6)} | Available: $${cost.available.toFixed(6)}`);
console.log(`API calls: ${cost.calls}`);
for (const [model, stats] of Object.entries(cost.modelStats)) {
  console.log(`  ${model}: ${stats.calls} calls, $${stats.totalCost.toFixed(6)}, ${stats.successes}/${stats.calls} success`);
}
console.log(`Elapsed: ${result.elapsedMs}ms`);

if (result.patchApplied && result.verification?.healthCheckRan) {
  console.log('');
  console.log('=== Health Check Output ===');
  try {
    const healthData = JSON.parse(result.verification.healthCheckOutput);
    console.log(`Healthy: ${healthData.summary?.healthy}`);
    console.log(`Checks: ${healthData.summary?.passed}/${healthData.summary?.totalChecks} passed`);
    console.log(`Open gates: ${healthData.openGates?.count}`);
    console.log(`Milestone: ${healthData.milestone}`);
  } catch {
    console.log(result.verification.healthCheckOutput?.slice(0, 500));
  }
}

process.exit(result.error && !result.patchApplied ? 1 : 0);
