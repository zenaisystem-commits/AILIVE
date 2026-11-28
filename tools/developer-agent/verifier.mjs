/** Verifier: runs architecture checks, build checks, and targeted tests.
 *  All commands are allowlisted. Outputs are truncated. */
import { execSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(DIR, '../..');

function runSafe(cmd, cwd = ROOT) {
  try {
    const output = execSync(cmd, {
      cwd,
      timeout: config.security.maxCommandTimeoutMs,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { ok: true, output: output.slice(0, 4096) };
  } catch (err) {
    return { ok: false, output: (err.stdout ?? '').slice(0, 2048), error: (err.stderr ?? err.message ?? '').slice(0, 2048) };
  }
}

export class Verifier {
  /** Run the architecture boundary check. */
  checkArchitecture(cwd = ROOT) {
    return runSafe('node tools/check-architecture.mjs', cwd);
  }

  /** Run the build fingerprint check. */
  checkBuild(cwd = ROOT) {
    return runSafe('node tools/check-runtime-build.mjs', cwd);
  }

  /** Run a specific test file. */
  runTest(testFile, cwd = ROOT) {
    if (typeof testFile !== 'string' || testFile.includes('..') || testFile.includes(';'))
      return { ok: false, output: '', error: 'INVALID_TEST_PATH' };
    return runSafe(`node --test ${testFile}`, cwd);
  }

  /** Run all mandatory gates (architecture + build). */
  runGates(cwd = ROOT) {
    const arch = this.checkArchitecture(cwd);
    const build = this.checkBuild(cwd);
    return {
      passed: arch.ok && build.ok,
      architecture: arch,
      build: build,
    };
  }

  /** Run a focused test suite by name from package.json scripts. */
  runTestSuite(suiteName, cwd = ROOT) {
    const safeName = String(suiteName).replace(/[^a-z0-9:_-]/gi, '');
    return runSafe(`node --test ${safeName}`, cwd);
  }
}
