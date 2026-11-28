#!/bin/bash
# Offline only. Does not start or modify the world; run after stopping Alpha.
set -eu
cd "$(dirname "$0")/../.."
if [ "$#" -ne 0 ]; then echo 'Aufruf: ./tools/commands/Alpha_Auswerten.sh' >&2; exit 2; fi
exec node tools/alpha-report-export.mjs
