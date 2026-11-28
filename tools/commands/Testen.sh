#!/bin/bash
# Doppelklick auf dem Mac: schnelle lokale Qualitätsprüfung. Kein GitHub.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
MODE=quick
if [[ "${1:-}" == "voll" ]]; then MODE=full; fi
if [[ "${1:-}" == "garten" || "${1:-}" == "garten-neu" ]]; then MODE=longrun; fi
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js (mindestens 22.13) ist nicht installiert."
  exit 1
fi
if ! node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=13)?0:1)"; then
  echo "Mindestens Node.js 22.13 erforderlich (vorhanden: $(node -v))."
  exit 1
fi
echo "AI Living World – lokale Prüfung ($MODE)"
if [[ "$MODE" == "longrun" ]]; then
  # One bounded, resumable garden proof per invocation; no production save.
  FLAGS=(--profile longrun --garden-cycle --minutes 4320 --seeds 17 --steps 3)
  if [[ "${1:-}" == "garten-neu" ]]; then FLAGS+=(--new-run); fi
  node tools/test-runner.mjs "${FLAGS[@]}"
else
  node tools/test-runner.mjs --profile "$MODE"
fi
result=$?
echo
echo "Protokolle: $(pwd)/test-reports/"
if [[ $result -ne 0 ]]; then echo "Die Prüfung war nicht vollständig erfolgreich (Code $result)."; fi
if [[ -t 0 ]]; then read -r -p 'Zum Schließen Enter drücken ...' _; fi
exit "$result"
