# First Home · Simulation

Der [Projektstart](../README.md) führt über `Starten.command` ins Studio. Der lokale Spielmodus in DEV71 verwendet das persistierte Profil `ALPHA_HOME_V1`. Die Simulationsuhr startet pausiert. Der [Entwicklungsbericht](../docs/DEV71_LOKALER_SPIELMODUS.md) beschreibt Bedienung und Prüfungen.

Die Simulationsregeln liegen in `src/core`, die Leseprojektionen in `src/read-models` und die SQLite-Anbindung in `adapters`. Der Host in `sandbox-web` führt Spielminuten über den vorhandenen Weltjournalpfad aus. Maßgeblich sind die [Modulgrenzen](../architecture/blocks.json).
