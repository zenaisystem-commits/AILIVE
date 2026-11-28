#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
if [ "$#" -eq 2 ] && { [ "$1" = --restore ] || [ "$1" = --recover ]; }; then
  node tools/check-architecture.mjs
  node tools/check-runtime-build.mjs
  exec node simulation/scripts/alpha-save-admin.mjs "${1#--}" "$2"
fi
if [ "$#" -gt 1 ]; then echo 'Nur eine Betriebsoption erlaubt.' >&2; exit 2; fi
case "${1:-}" in
  --report) exec bash tools/commands/Alpha_Auswerten.sh;;
  --finish-restore) node tools/check-architecture.mjs; node tools/check-runtime-build.mjs; exec node simulation/scripts/alpha-save-admin.mjs finish-restore;;
  --backup) node tools/check-architecture.mjs; node tools/check-runtime-build.mjs; exec node simulation/scripts/alpha-save-admin.mjs backup;;
  --diagnose) exec bash tools/commands/Alpha_Diagnose.sh;;
  --sandbox) node tools/check-architecture.mjs; node tools/check-runtime-build.mjs; exec node launcher.mjs --verify-world;;
  --test-quick) exec node tools/test-runner.mjs --profile quick;;
  --test-full) exec node tools/test-runner.mjs --profile full;;
  --test-resilience) exec node tools/test-runner.mjs --profile resilience;;
  --help) echo 'Starten.command: Studio-Hauptmenü. Optionen: --studio, --run, --web (Serverbetrieb), --sandbox, --test-quick, --test-full, --test-resilience, --offline, --setup, --report, --testbericht, --backup, --restore <Sicherungsname>, --recover <Sicherungsname>, --finish-restore, --diagnose, --release (manuelle Versionsverwaltung).'; exit 0;;
  ''|--offline|--setup) ;;
  *) echo 'Unbekannte Option. Starten.command --help' >&2; exit 2;;
esac
if ! command -v node >/dev/null 2>&1 || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||a===22&&b>=16?0:1)'; then echo 'Node.js >=22.16 erforderlich.' >&2; exit 1; fi
# Before asking for credentials, check the shipped runtime and authority boundaries.
node tools/check-architecture.mjs
node tools/check-runtime-build.mjs
node tools/check-project-contract.mjs
node tools/check-dispatcher-contract.mjs
node tools/verify-strategy-contract.mjs
printf '\nAI Living World · %s · Ein Start, eine Welt\n' "$(cat VERSION 2>/dev/null || printf 'Alpha 0.1')"
export ALW_AUTO_TICK_MS="${ALW_AUTO_TICK_MS:-60000}"
export ALW_ALPHA_DEVELOPER=1
export ALW_PERSISTENT_DASHBOARD=1
export ALW_DEVELOPER_BUDGET_USD="${ALW_DEVELOPER_BUDGET_USD:-0.25}"
# Explicit offline always bypasses saved credentials and external services.
if [ "${1:-}" = --offline ]; then
  unset GEMINI_API_KEY RADIUM_API_KEY ALW_DEVELOPER_TEST_IMAGE GEMINI_API_KEY_1 GEMINI_API_KEY_2 GEMINI_API_KEY_3
else
  # Existing environment keys take precedence. Otherwise a saved choice (even empty) is reused.
  # No secrets in arguments or stdout; noninteractive missing keys mean local operation.
  for provider in GEMINI RADIUM; do
    var="${provider}_API_KEY"
    value="${!var:-}"
    if [ -n "$value" ] && [ "${1:-}" != --setup ]; then continue; fi
    if [ "${1:-}" != --setup ]; then
      if value="$(node tools/alpha-local-settings.mjs get "$provider")"; then
        export "$var=$value"; continue
      else
        result=$?; if [ "$result" -ne 3 ]; then echo 'Lokale Einstellungen unsicher oder nicht lesbar. --setup oder --offline verwenden.' >&2; exit 2; fi
      fi
    fi
    if [ -t 0 ]; then
      read -r -s -p "$provider API-Key (leer = lokal): " value; echo
      export "$var=$value"
      read -r -p 'Diese Wahl im Projekt merken? (Schluessel unverschluesselt, nur Benutzerzugriff) [j/N] ' remember
      if [ "$remember" = j ] || [ "$remember" = J ]; then
        printf '%s' "$value" | node tools/alpha-local-settings.mjs save "$provider"
      elif [ "${1:-}" = --setup ]; then
        node tools/alpha-local-settings.mjs forget "$provider"
      fi
    else
      if [ "${1:-}" = --setup ]; then echo '--setup benoetigt ein Terminal.' >&2; exit 2; fi
      export "$var="
    fi
  done
  unset GEMINI_API_KEY_1 GEMINI_API_KEY_2 GEMINI_API_KEY_3
  # Only a preinstalled local Docker image; no pulls or installation. Explicit consent to run generated code.
  image=''
  if [ -n "${RADIUM_API_KEY:-}" ]; then image="$(node tools/alpha-local-settings.mjs image)"; fi
  unset ALW_DEVELOPER_TEST_IMAGE
  if [ -n "$image" ] && [ -n "${RADIUM_API_KEY:-}" ]; then
    qa=''
    if [ "${1:-}" != --setup ]; then
      if qa="$(node tools/alpha-local-settings.mjs get QA)"; then :; else result=$?; if [ "$result" -ne 3 ]; then exit 2; fi; fi
    fi
    if [ "$qa" != "$image" ] && [ "$qa" != no ] && [ -t 0 ]; then
      read -r -p 'Vorhandenes lokales Docker-Image fuer isolierte KI-Code-Tests freigeben? [j/N] ' allow
      if [ "$allow" = j ] || [ "$allow" = J ]; then qa="$image"; else qa=no; fi
      printf '%s' "$qa" | node tools/alpha-local-settings.mjs save QA
    fi
    if [ "$qa" = "$image" ]; then export ALW_DEVELOPER_TEST_IMAGE="$image"; fi
  fi
fi
printf 'Coding-Agent: %s\n' "$(if [ -n "${RADIUM_API_KEY:-}" ]; then echo 'Radium · Patchvorschlaege'; else echo 'lokale Fehlerdokumentation'; fi)"
printf 'Patch-QA: %s\n' "$(if [ -n "${ALW_DEVELOPER_TEST_IMAGE:-}" ]; then echo 'isolierte Vergleichstests'; else echo 'Review ohne Codeausfuehrung'; fi)"
echo 'Unbegrenzter Beobachtungslauf · keine automatische Patch-Uebernahme · Ctrl+C beendet.'
if [ "${ALW_MIND_PROVIDER:-}" = ollama ] && [ "${1:-}" != --offline ]; then
  echo "Bewohner: Lokale Ollama-KI (${ALW_OLLAMA_MODEL:-llama3.1:8b}, Null-Euro-Betrieb)"
  exec node tools/alpha-watchdog.mjs --ollama
fi
if [ -n "${GEMINI_API_KEY:-}" ]; then
  echo 'Bewohner: Gemini + lokale Regeln (kostenbegrenzter Echtzeitmodus)'
  export ALW_ALPHA_GEMINI_DAILY="${ALW_ALPHA_GEMINI_DAILY:-60}"
  node --input-type=module -e 'import {alphaGeminiSettings} from "./mind/alpha-gemini-budget.mjs"; console.log("Gemini-Budget:",alphaGeminiSettings());'
  echo 'Kein API-Vorabtest. Nur Free-Tier ohne Abrechnung verwenden, wenn keine Kosten entstehen sollen.'
  exec node tools/alpha-watchdog.mjs --gemini
fi
echo 'Bewohner: lokale Regel-KI'
if [ "${1:-}" = --offline ] && [ "${ALW_OFFLINE_CLOCK_CONTROL:-0}" = 1 ]; then
  exec node tools/alpha-watchdog.mjs --play
fi
exec node tools/alpha-watchdog.mjs
