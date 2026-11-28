#!/bin/bash
# Doppelklick: 72h aktiven Welt mit autonomer Zielsteuerung in wiederaufnehmbaren Portionen.
# Der Test benutzt ausschliesslich eine eigene temporäre SQLite-Testwelt.
cd "$(dirname "$0")/../.." || exit 1
if [[ "${1:-}" == "neu" ]]; then
  exec bash "./tools/commands/Testen.sh" garten-neu
fi
exec bash "./tools/commands/Testen.sh" garten
