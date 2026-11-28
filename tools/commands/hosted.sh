#!/bin/bash
# One hosted service; never load saved local provider keys.
set -euo pipefail
cd "$(dirname "$0")/../.."
root="$PWD"
if [ "$#" -ne 0 ]; then echo 'Konfiguration ausschliesslich ueber serverseitige Umgebungsvariablen.' >&2; exit 2; fi
if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||a===22&&b>=16?0:1)'; then echo 'Node.js >=22.16 erforderlich.' >&2; exit 1; fi
export SIM_DIR="$root"
export SIM_PORT="${SIM_PORT:-4242}"
export CORS_ORIGINS="${CORS_ORIGINS:-}"
export ALW_HOSTED_PROVIDER_MODE="${ALW_HOSTED_PROVIDER_MODE:-offline}"
export ALW_AUTO_TICK_MS="${ALW_AUTO_TICK_MS:-60000}"
export ALW_SERVE_OBSERVER=1
port="${PORT:-8000}"
for value in "$port" "$SIM_PORT"; do
  if ! [[ "$value" =~ ^[1-9][0-9]{0,4}$ ]] || (( value > 65535 )); then echo 'Ungueltiger Port.' >&2; exit 2; fi
done
if [ "$port" = "$SIM_PORT" ]; then echo 'HTTP-Port und interner Port muessen verschieden sein.' >&2; exit 2; fi
cd web-preview/backend
exec "${PYTHON_BIN:-python3}" -m uvicorn server:app --host 0.0.0.0 --port "$port" --workers 1
