#!/bin/bash
cd "$(dirname "$0")/../.." || exit 1
latest=$(ls -t logs/session-*.jsonl 2>/dev/null | head -n 1)
if [ -z "$latest" ]; then
  echo 'Noch kein Diagnoseprotokoll vorhanden. Starte zuerst Starten.command.'
else
  echo "Letztes Diagnoseprotokoll: $latest"
  echo
  echo 'Zum schnellen Prüfen die letzten 50 Einträge:'
  echo '------------------------------------------------'
  tail -n 50 "$latest"
  echo
  if [ "$(uname)" = 'Darwin' ]; then open -a TextEdit "$latest" || true; fi
fi
read -r -p 'Enter zum Schließen ... ' _
