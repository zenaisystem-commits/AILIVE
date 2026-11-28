#!/bin/bash
set -e
cd "$(dirname "$0")/../.."
if [ "$#" -ne 1 ] || { [ "$1" != '--legacy' ] && [ "$1" != '--radium-preview' ]; }; then
  echo 'Internes Forschungswerkzeug: explizit --legacy oder --radium-preview erforderlich' >&2
  exit 2
fi
if ! command -v node >/dev/null 2>&1; then echo 'Node.js >=22.13 erforderlich'; read -r -p 'Enter zum Schließen ... ' _; exit 1; fi
if ! node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=13)?0:1)"; then
  echo "Node.js >=22.13 erforderlich (installiert: $(node -v))"; read -r -p 'Enter zum Schließen ... ' _; exit 1
fi
if ! [ -f simulation/dist/core/domain-v2.js ]; then
  echo 'FEHLER: Die geprüfte Runtime fehlt. Bitte das vollständige Projekt-ZIP verwenden.' >&2
  exit 1
fi
# Architektur- und Build-Grenzen werden NICHT automatisch überschrieben.
# Ein manipuliertes Paket darf sich nicht selbst als geprüft markieren.
if ! node tools/check-architecture.mjs; then
  echo 'FEHLER: Architekturverletzung. Simulation wird nicht gestartet.' >&2
  exit 1
fi
if ! node tools/check-runtime-build.mjs; then
  echo 'FEHLER: Quellcode und Runtime stimmen nicht mit dem Release überein.' >&2
  echo 'Für Entwicklung: bewusst bauen, prüfen und Fingerabdruck separat freigeben.' >&2
  exit 1
fi
# A5: the strategy catalog is documentation, never a permission registry.
# Check it against actual source before starting a potentially persistent world.
if ! node tools/verify-strategy-contract.mjs; then
  echo 'FEHLER: Strategievertrag ungueltig; Welt wurde nicht geoeffnet.' >&2
  exit 1
fi
# The launcher decides after loading the environment whether this is the first
# default start. The Radium preview always receives a temporary world.
if [ "${1:-}" = '--radium-preview' ]; then
  exec node --env-file-if-exists=.env.local --env-file-if-exists=simulation/.env.local launcher.mjs --radium-preview
fi
echo 'Historisches Forschungsprofil; nicht die reguläre Alpha-Welt.' >&2
if [ "$1" = '--legacy' ]; then shift; fi
exec node --env-file-if-exists=.env.local --env-file-if-exists=simulation/.env.local launcher.mjs --start "$@"
