/** Main agent orchestrator.
 *  Implements the development cycle:
 *  Observe → Analyze → Select Model → Plan → Patch → Test → Evaluate → Document
 */
import { resolve, dirname } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { discoverProject, findCandidateTasks, safeReadFile } from './discovery.mjs';
import { CostManager } from './cost-manager.mjs';
import { ModelRouter } from './model-router.mjs';
import { RadiumClient } from './radium-client.mjs';
import { PatchEngine } from './patch-engine.mjs';
import { Verifier } from './verifier.mjs';
import { config, sanitize } from './config.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(DIR, '../..');
const DATA_DIR = resolve(DIR, 'data');

export class DeveloperAgent {
  constructor(options = {}) {
    this.costManager = new CostManager(options.budgetUsd ?? config.budget.totalUsd);
    this.router = new ModelRouter(this.costManager);
    this.client = new RadiumClient(options);
    this.patchEngine = new PatchEngine();
    this.verifier = new Verifier();
    this.results = [];
    this.overview = null;
  }

  /** Phase 1: Discover and analyze the project. */
  discover() {
    this.overview = discoverProject();
    return this.overview;
  }

  /** Phase 2: Find and select a development task. */
  selectTask() {
    if (!this.overview) this.discover();

    // Run gates first to find a concrete verifiable issue
    const gateResults = this.verifier.runGates();

    // Try to find a test file that actually fails (pure domain tests that don't need networking)
    const domainTests = [
      'simulation/tests/domain-memory.test.mjs',
      'simulation/tests/domain-relationships.test.mjs',
      'simulation/tests/domain-planning.test.mjs',
      'mind/decision-priorities.test.mjs',
    ];

    const testResults = {};
    for (const testFile of domainTests) {
      const result = this.verifier.runTest(testFile);
      testResults[testFile] = { passed: result.ok, summary: result.output.slice(0, 300) };
    }

    // Build a concrete task: generate a project health diagnostic
    return {
      id: 'health-diagnostic',
      type: 'code_generation',
      difficulty: 'simple',
      name: 'Generate Project Health Diagnostic Tool',
      description: 'Create a lightweight health check script that summarizes project status, test results, open gates, and architecture compliance in a single report.',
      context: {
        gateResults,
        testResults,
        openGates: this.overview.knownOpenGates,
        blockCount: this.overview.architectureContract?.blockCount ?? 0,
      },
      estimatedInputTokens: 3000,
      maxOutputTokens: 2048,
    };
  }

  /** Phase 3: Execute the full development cycle on a task. */
  async executeTask(task) {
    const startTime = Date.now();
    const result = {
      taskId: task.id,
      taskName: task.name,
      startTime: new Date().toISOString(),
      routing: null,
      apiCall: null,
      patchApplied: false,
      verification: null,
      costReport: null,
      elapsedMs: 0,
    };

    try {
      // Step 1: Route - decide model or local
      result.routing = this.router.selectModel(task);
      console.log(`[Agent] Routing: ${result.routing.reason}`);

      if (result.routing.method === 'budget_exhausted') {
        result.error = 'Budget exhausted; aborting.';
        return this._finalize(result, startTime);
      }

      let generatedCode = null;

      if (result.routing.method === 'local') {
        // Local solution: build the diagnostic without API
        generatedCode = this._buildLocalDiagnostic(task);
        result.apiCall = { method: 'local', cost: 0 };
      } else if (result.routing.method === 'api' && this.client.isAvailable()) {
        // API solution: ask Radium to generate code
        generatedCode = await this._apiGenerateCode(task, result);
      } else {
        // Fallback to local if API unavailable
        console.log('[Agent] API unavailable, falling back to local solution');
        generatedCode = this._buildLocalDiagnostic(task);
        result.apiCall = { method: 'local_fallback', cost: 0 };
      }

      if (!generatedCode) {
        result.error = 'No code generated';
        return this._finalize(result, startTime);
      }

      // Step 2: Patch - apply changes in isolated worktree
      this.patchEngine.createWorktree(task.id);
      this.patchEngine.writeFile('tools/developer-agent/health-check.mjs', generatedCode);
      this.patchEngine.commit(`feat(agent): ${task.name}`);
      result.patchApplied = true;
      console.log(`[Agent] Patch applied in worktree: ${this.patchEngine.branchName}`);

      // Step 3: Verify - run checks in worktree
      const archCheck = this.verifier.checkArchitecture(this.patchEngine.worktreePath);
      const testRun = { ok: false, output: '' };
      try {
        const out = execSync(
          'node tools/developer-agent/health-check.mjs',
          { cwd: this.patchEngine.worktreePath, timeout: 45000, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
        );
        testRun.ok = true;
        testRun.output = out.slice(0, 2048);
      } catch (err) {
        testRun.output = (err.stdout ?? '').slice(0, 1024);
        testRun.error = (err.stderr ?? err.message ?? '').slice(0, 1024);
      }

      result.verification = {
        architecturePassed: archCheck.ok,
        healthCheckRan: testRun.ok,
        healthCheckOutput: testRun.output,
        healthCheckError: testRun.error,
        diff: this.patchEngine.diff(),
      };

      if (!archCheck.ok) {
        console.log('[Agent] Architecture check FAILED; discarding patch.');
        this.patchEngine.discard();
        result.patchApplied = false;
        result.error = `Architecture violation: ${archCheck.error?.slice(0, 200)}`;
      } else {
        console.log('[Agent] Verification passed. Patch ready for review on branch:', this.patchEngine.branchName);
        this.patchEngine.cleanup(); // remove worktree, keep branch
      }
    } catch (err) {
      result.error = `Agent error: ${err.message}`;
      console.error('[Agent] Error:', err.message);
      try { this.patchEngine.discard(); } catch { /* ok */ }
    }

    return this._finalize(result, startTime);
  }

  /** Use Radium API to generate code. Reserves budget first. */
  async _apiGenerateCode(task, result) {
    const model = result.routing.model;
    const ticket = this.costManager.reserve(model, task.estimatedInputTokens, task.maxOutputTokens);
    if (!ticket) {
      result.apiCall = { method: 'api', error: 'Budget reservation failed' };
      return this._buildLocalDiagnostic(task); // fallback
    }

    const systemPrompt = `You are a development agent for the AI Living World project.
The project uses Node.js ESM, native node:sqlite, node:test, and has a strict architecture boundary system.
Generate ONLY valid JavaScript (ESM) code. No markdown, no explanations. Output executable .mjs code only.`;

    const contextSummary = sanitize(JSON.stringify({
      openGates: task.context.openGates?.slice(0, 5),
      blockCount: task.context.blockCount,
      archPassed: task.context.gateResults?.passed,
      testSummary: Object.fromEntries(
        Object.entries(task.context.testResults ?? {}).map(([k, v]) => [k, v.passed])
      ),
    }));

    const userPrompt = `Create a project health diagnostic script (tools/developer-agent/health-check.mjs).

Requirements:
- It must be a standalone Node.js ESM script
- Run architecture check and build check via child_process
- Report: open gates count, test suite count, architecture status, build status
- Output structured JSON to stdout
- Exit code 0 on success
- Use only node: built-in modules
- Max 80 lines of code

Project context (sanitized): ${contextSummary}`;

    try {
      console.log(`[Agent] Calling Radium ${model}...`);
      const response = await this.client.complete(model, systemPrompt, userPrompt, task.maxOutputTokens);
      this.costManager.settle(ticket, response.inputTokens, response.outputTokens, true);

      result.apiCall = {
        method: 'api',
        model: response.model,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        stopReason: response.stopReason,
        costUsd: this.costManager.log.at(-1)?.costUsd ?? 0,
      };

      // Extract code from response (strip markdown fences if present)
      let code = response.content;
      const fenceMatch = code.match(/```(?:javascript|js|mjs)?\n([\s\S]*?)```/);
      if (fenceMatch) code = fenceMatch[1];
      return code.trim();
    } catch (err) {
      this.costManager.cancel(ticket);
      result.apiCall = { method: 'api', error: err.message };
      console.warn(`[Agent] API call failed: ${err.message}; falling back to local.`);
      return this._buildLocalDiagnostic(task);
    }
  }

  /** Build the health diagnostic locally (zero cost). */
  _buildLocalDiagnostic(task) {
    return `#!/usr/bin/env node
/** Project Health Diagnostic – generated by developer-agent (local solver). */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function run(cmd) {
  try {
    const out = execSync(cmd, { cwd: ROOT, timeout: 30000, encoding: 'utf8', stdio: ['pipe','pipe','pipe'] });
    return { ok: true, output: out.trim() };
  } catch (err) {
    return { ok: false, output: (err.stdout ?? '').trim(), error: (err.stderr ?? err.message).slice(0, 500) };
  }
}

const report = { timestamp: new Date().toISOString(), checks: {} };

// Architecture check
report.checks.architecture = run('node tools/check-architecture.mjs');

// Build fingerprint check
report.checks.build = run('node tools/check-runtime-build.mjs');

// Open gates from HANDOFF_MANIFEST
try {
  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'HANDOFF_MANIFEST.json'), 'utf8'));
  report.openGates = { count: manifest.knownOpenGates?.length ?? 0, gates: manifest.knownOpenGates ?? [] };
  report.verifiedGates = { count: manifest.verifiedGates?.length ?? 0, gates: manifest.verifiedGates ?? [] };
  report.milestone = manifest.implementedMilestone ?? 'unknown';
} catch { report.openGates = { count: 0, gates: [] }; }

// Domain tests (network-free)
const domainTests = [
  'simulation/tests/domain-memory.test.mjs',
  'simulation/tests/domain-relationships.test.mjs',
  'simulation/tests/domain-planning.test.mjs',
  'mind/decision-priorities.test.mjs',
];
report.checks.domainTests = {};
for (const t of domainTests) {
  report.checks.domainTests[t] = run(\`node --test \${t}\`);
}

// Summary
const allChecks = [report.checks.architecture, report.checks.build,
  ...Object.values(report.checks.domainTests)];
report.summary = {
  totalChecks: allChecks.length,
  passed: allChecks.filter(c => c.ok).length,
  failed: allChecks.filter(c => !c.ok).length,
  healthy: allChecks.every(c => c.ok),
};

console.log(JSON.stringify(report, null, 2));
process.exit(report.summary.healthy ? 0 : 1);
`;
  }

  _finalize(result, startTime) {
    result.elapsedMs = Date.now() - startTime;
    result.costReport = this.costManager.report();
    this.results.push(result);

    // Write result to data directory
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(
      resolve(DATA_DIR, `result-${result.taskId}-${Date.now()}.json`),
      JSON.stringify(result, null, 2),
      'utf8'
    );
    return result;
  }
}
