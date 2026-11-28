#!/bin/bash
# Offline by default: never spend API credits on a double-click diagnostic.
set -e
cd "$(dirname "$0")/../.."
if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js >=22.13 erforderlich.'; read -r -p 'Enter zum Schliessen ... ' _; exit 1
fi
NODE_ENV_ARGS=(--env-file-if-exists=.env.local --env-file-if-exists=simulation/.env.local)
echo '=== AI Living World · KI-Selbsttest ==='
node "${NODE_ENV_ARGS[@]}" mind/ai-preflight.mjs --check
node "${NODE_ENV_ARGS[@]}" mind/ai-preflight.mjs --mock
echo
if [ "${1:-}" = '--live' ]; then
 echo 'Ausdruecklicher Live-Test: eine externe Gemini-Anfrage (kann Kontingent verbrauchen).'
 node "${NODE_ENV_ARGS[@]}" mind/ai-preflight.mjs --live
else
 echo 'Kein echter Gemini-Aufruf. Fuer einen bewussten Live-Test:'
 echo '  ./tools/commands/KI_Pruefen.sh --live'
fi
if [ -t 0 ]; then read -r -p 'Enter zum Schliessen ... ' _; fi
