#!/bin/bash
set -e
cd "$(dirname "$0")/../.."
if [ "$#" -ne 0 ]; then echo 'Aufruf: ./tools/commands/Alpha_Sichern.sh' >&2; exit 2; fi
exec bash Starten.command --backup
