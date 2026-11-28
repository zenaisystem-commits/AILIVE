/** Project discovery: analyze the AI Living World project structure.
 *  All file reads are bounded; no file content leaves this module untreated. */
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = realpathSync(resolve(DIR, '../..'));
function projectPath(path) {
  const abs = realpathSync(resolve(ROOT, path));
  const rel = relative(ROOT, abs);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return null;
  return abs;
}

/** Read a file safely with size limit. Returns null on failure. */
export function safeReadFile(path, maxBytes = config.security.maxFileReadBytes) {
  try {
    const abs = projectPath(path);
    if (!abs) return null;
    const st = statSync(abs);
    if (!st.isFile() || st.size > maxBytes) return null;
    return readFileSync(abs, 'utf8');
  } catch { return null; }
}

/** Enumerate declared block contents or a single-file block. */
function listDir(dir, recursive = false) {
  try {
    const abs = projectPath(dir);
    if (!abs) return [];
    if (statSync(abs).isFile()) return [dir];
    const entries = readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
    const result = [];
    for (const e of entries) {
      const rel = join(dir, e.name);
      if (e.isFile()) result.push(rel);
      else if (e.isDirectory() && recursive && !e.name.startsWith('.') && e.name !== 'node_modules')
        result.push(...listDir(rel, true));
    }
    return result;
  } catch { return []; }
}

/** Discover the project structure and produce a machine-readable overview. */
export function discoverProject() {
  const overview = {
    root: ROOT,
    timestamp: new Date().toISOString(),
    runtime: { node: process.version, platform: process.platform },
    architectureContract: null,
    capabilityContracts: [],
    blocks: [],
    testCommands: [],
    gates: { architecture: 'node tools/check-architecture.mjs', build: 'node tools/check-runtime-build.mjs' },
    sourceStats: {},
    knownOpenGates: [],
    mindProvider: null,
  };

  // Architecture contract
  const blocksJson = safeReadFile('architecture/blocks.json');
  if (blocksJson) {
    try {
      const contract = JSON.parse(blocksJson);
      overview.architectureContract = { schemaVersion: contract.schemaVersion, blockCount: contract.blocks?.length ?? 0 };
      overview.blocks = (contract.blocks ?? []).map(b => ({ id: b.id, root: b.root, mayImport: b.mayImport }));
    } catch { /* corrupt */ }
  }

  for (const path of listDir('architecture/contracts').filter(path => extname(path) === '.json')) {
    try {
      const contract = JSON.parse(safeReadFile(path));
      if (Number.isSafeInteger(contract?.schemaVersion)) {
        overview.capabilityContracts.push({ path, schemaVersion: contract.schemaVersion });
      }
    } catch { /* An unreadable contract is not a discovered capability. */ }
  }

  // Package.json scripts = test commands
  const pkgJson = safeReadFile('simulation/package.json');
  if (pkgJson) {
    try {
      const pkg = JSON.parse(pkgJson);
      overview.testCommands = Object.entries(pkg.scripts ?? {})
        .filter(([name]) => name.startsWith('test:') || name === 'check')
        .map(([name]) => ({ name, cmd: `npm --prefix simulation run ${name}` }));
    } catch { /* corrupt */ }
  }

  // Source file counts per block
  for (const block of overview.blocks) {
    const files = listDir(block.root, true).filter(f => ['.mjs', '.js', '.ts'].includes(extname(f)));
    overview.sourceStats[block.id] = { fileCount: files.length, files: files.slice(0, 10) };
  }

  // Handoff manifest
  const handoff = safeReadFile('HANDOFF_MANIFEST.json');
  if (handoff) {
    try {
      const manifest = JSON.parse(handoff);
      overview.knownOpenGates = manifest.knownOpenGates ?? [];
    } catch { /* corrupt */ }
  }

  // Mind/provider info (redacted)
  const provConfig = safeReadFile('mind/providers.config.json');
  if (provConfig) {
    try {
      const prov = JSON.parse(provConfig);
      overview.mindProvider = { configVersion: prov.configVersion, strictFreeTier: prov.globalSettings?.strictFreeTierOnly };
    } catch { /* corrupt */ }
  }

  return overview;
}

/** Find candidate tasks: test failures, open gates, or code issues. */
export function findCandidateTasks(overview) {
  const tasks = [];
  // Open gates from HANDOFF_MANIFEST
  for (const gate of overview.knownOpenGates) {
    tasks.push({ id: `open-gate:${gate}`, type: 'open_gate', name: gate, difficulty: 'unknown',
      description: `Open gate from HANDOFF_MANIFEST: ${gate}` });
  }
  return tasks;
}
