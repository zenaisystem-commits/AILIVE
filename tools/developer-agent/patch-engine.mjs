/** Git worktree-based isolated patch engine.
 *  Creates a worktree branch for changes; main branch is never touched directly.
 *  All file writes happen in the worktree. Requires user approval to merge. */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(DIR, '../..');

function run(cmd, opts = {}) {
  const allowed = config.security.allowedCommandPrefixes.some(p => cmd.startsWith(p));
  if (!allowed && !cmd.startsWith('git ')) throw new Error(`COMMAND_NOT_ALLOWED: ${cmd}`);
  return execSync(cmd, {
    cwd: opts.cwd ?? ROOT,
    timeout: config.security.maxCommandTimeoutMs,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    ...opts,
  }).trim();
}

export class PatchEngine {
  constructor() {
    this.worktreePath = null;
    this.branchName = null;
    this.patchedFiles = [];
  }

  /** Create an isolated worktree for agent changes. */
  createWorktree(taskId) {
    const safeName = String(taskId).replace(/[^a-z0-9_-]/gi, '_').slice(0, 40);
    this.branchName = `${config.worktree.branchPrefix}${safeName}`;
    this.worktreePath = resolve(ROOT, config.worktree.basePath, safeName);

    // Create or reset worktree and branch from main
    if (existsSync(this.worktreePath)) {
      try { run(`git worktree remove "${this.worktreePath}" --force`); } catch { /* ok */ }
      try { rmSync(this.worktreePath, { recursive: true, force: true }); } catch { /* ok */ }
    }
    mkdirSync(dirname(this.worktreePath), { recursive: true });
    run(`git worktree add -B ${this.branchName} "${this.worktreePath}" main`);
    return this.worktreePath;
  }

  /** Write a file in the worktree (never in main). */
  writeFile(relativePath, content) {
    if (!this.worktreePath) throw new Error('NO_WORKTREE');
    const abs = resolve(this.worktreePath, relativePath);
    if (!abs.startsWith(this.worktreePath)) throw new Error('PATH_TRAVERSAL_DENIED');
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
    this.patchedFiles.push(relativePath);
  }

  /** Read a file from the worktree. */
  readFile(relativePath) {
    if (!this.worktreePath) throw new Error('NO_WORKTREE');
    const abs = resolve(this.worktreePath, relativePath);
    if (!abs.startsWith(this.worktreePath)) throw new Error('PATH_TRAVERSAL_DENIED');
    if (!existsSync(abs)) return null;
    return readFileSync(abs, 'utf8');
  }

  /** Commit changes in the worktree. */
  commit(message) {
    if (!this.worktreePath) throw new Error('NO_WORKTREE');
    run('git add -A', { cwd: this.worktreePath });
    try {
      run(`git commit -m "${message.replace(/"/g, '\\"')}"`, { cwd: this.worktreePath });
      return true;
    } catch {
      return false; // nothing to commit
    }
  }

  /** Get the diff of changes in the worktree vs main. */
  diff() {
    if (!this.worktreePath) return '';
    try { return run('git diff HEAD~1 --stat', { cwd: this.worktreePath }); }
    catch { return run('git diff main --stat', { cwd: this.worktreePath }); }
  }

  /** Clean up: remove worktree (changes stay on the branch for review). */
  cleanup() {
    if (!this.worktreePath) return;
    try { run(`git worktree remove "${this.worktreePath}" --force`); } catch { /* ok */ }
    this.worktreePath = null;
  }

  /** Discard: remove worktree AND delete the branch. */
  discard() {
    this.cleanup();
    if (this.branchName) {
      try { run(`git branch -D ${this.branchName}`); } catch { /* ok */ }
      this.branchName = null;
    }
    this.patchedFiles = [];
  }
}
