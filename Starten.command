#!/bin/bash
# Single public entry point: Studio menu by default; explicit CLI modes remain available.
set -eu
cd "$(dirname "$0")"
# Finder/Terminal sessions may have different PATHs. Use standard Homebrew locations
# only if Node is missing; never replace an explicitly selected Node installation.
if ! command -v node >/dev/null 2>&1 && [ "$(uname -s)" = Darwin ]; then
  export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
fi
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js >=22.16 erforderlich. Installiere Node.js und oeffne dieses Startskript erneut." >&2
  exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||a===22&&b>=16?0:1)'; then
  echo "Node.js >=22.16 erforderlich. Gefundene Version: $(node --version 2>/dev/null || echo unbekannt)." >&2
  exit 1
fi
if [ "$#" -eq 0 ] || { [ "$#" -eq 1 ] && [ "$1" = --studio ]; }; then
  exec node tools/studio/menu-server.mjs
fi
if [ "$#" -eq 1 ] && [ "$1" = --web ]; then exec bash tools/commands/hosted.sh; fi
if [ "$#" -eq 1 ] && [ "$1" = --run ]; then exec node tools/alpha-operation.mjs; fi
exec node tools/alpha-operation.mjs "$@"
