/** Agent configuration. All secrets from environment variables or .env.local only. */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(DIR, '../..');
const ENV_KEY = 'RADIUM_API_KEY';
const MAX_FILE_READ_BYTES = 64 * 1024;       // 64 KiB per file read
const MAX_COMMAND_TIMEOUT_MS = 30_000;        // 30 s per subprocess
const ALLOWED_COMMANDS = [
  'node tools/check-architecture.mjs',
  'node tools/check-runtime-build.mjs',
  'node --test',
  'git diff', 'git status', 'git log', 'git worktree',
  'git checkout', 'git add', 'git commit', 'git branch',
];

export const config = Object.freeze({
  radium: {
    baseUrl: 'https://api.radium.cloud',
    apiKeyEnv: ENV_KEY,
    requestTimeoutMs: 15_000,
    maxRetries: 1,
    models: Object.freeze({
      'tycho-1.0':  { inputPer1M: 0.10, cachedPer1M: 0.02, outputPer1M: 1.50, maxOutput: 8192,  context: 128_000 },
      'clarke-1.0': { inputPer1M: 0.75, cachedPer1M: 0.075, outputPer1M: 4.50, maxOutput: 16384, context: 200_000 },
      'hal-1.0':    { inputPer1M: 2.00, cachedPer1M: 0.20, outputPer1M: 10.00, maxOutput: 32768, context: 128_000 },
    }),
  },
  budget: {
    totalUsd: 2.00,
    warnAtUsd: 1.50,
    reserveMarginFactor: 1.3,  // reserve 30% extra for retries / output overrun
  },
  security: {
    maxFileReadBytes: MAX_FILE_READ_BYTES,
    maxCommandTimeoutMs: MAX_COMMAND_TIMEOUT_MS,
    allowedCommandPrefixes: ALLOWED_COMMANDS,
    sensitivePatterns: [
      /sk_[a-zA-Z0-9_]{10,}/g,
      /api[_-]?key\s*[:=]\s*["'][^"']+["']/gi,
      /RADIUM_API_KEY/g,
      /Bearer\s+[a-zA-Z0-9._-]{20,}/gi,
    ],
  },
  worktree: {
    basePath: '.alw-worktrees',
    branchPrefix: 'agent-patch/',
  },
});

/** Resolve API key from environment or .env.local/.env. Never returns the key in logs. */
export function resolveApiKey(env = process.env, checkFiles = (env === process.env)) {
  let key = env[ENV_KEY];
  if (!key && checkFiles) {
    try {
      for (const f of ['.env.local', '.env']) {
        const p = join(ROOT, f);
        if (existsSync(p)) {
          const content = readFileSync(p, 'utf8');
          const m = content.match(/^RADIUM_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/m);
          if (m && m[1]) { key = m[1].trim(); break; }
        }
      }
    } catch { /* ok */ }
  }
  if (!key || typeof key !== 'string' || key.trim().length < 10) return null;
  return key.trim();
}

/** Strip sensitive content from a string before sending to an API. */
export function sanitize(text) {
  if (typeof text !== 'string') return '';
  let clean = text;
  for (const pat of config.security.sensitivePatterns) {
    clean = clean.replace(new RegExp(pat.source, pat.flags), '[REDACTED]');
  }
  return clean;
}
