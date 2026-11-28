#!/bin/bash
# Read-only release checks. Does not open a world, read an API key or modify the runtime.
set -e
cd "$(dirname "$0")/../.."
printf 'AI Living World · %s – Startdiagnose\n' "$(cat VERSION 2>/dev/null || printf 'Alpha 0.1')"
uname -sm
if command -v sw_vers >/dev/null 2>&1; then sw_vers; fi
if ! command -v node >/dev/null 2>&1; then echo 'Node.js fehlt: >=22.16 erforderlich.' >&2; exit 1; fi
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); console.log("Node:",process.version,process.arch);if(major<22||(major===22&&minor<16))process.exit(1); const sqlite=require("node:sqlite");const db=new sqlite.DatabaseSync(":memory:");console.log("SQLite:",db.prepare("SELECT sqlite_version() AS version").get().version);db.close();if(typeof sqlite.backup!=="function"){console.error("SQLite-Backup-Schnittstelle fehlt");process.exit(1);}'
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
node tools/check-project-contract.mjs
node tools/verify-strategy-contract.mjs
if [ -d simulation/data/alpha-home-v1 ]; then echo 'Alpha-Ordner vorhanden (Inhalt nicht gelesen).'; else echo 'Noch kein Alpha-Ordner vorhanden.'; fi
echo 'Startvoraussetzungen in dieser Umgebung geprüft. Keine Browser- oder Mac-Laufzeitabnahme.'
