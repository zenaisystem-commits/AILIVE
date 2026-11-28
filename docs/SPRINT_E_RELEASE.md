# AI Living World — Sprint E: Weltidentität und Journal-Sicherheit

**Datum:** 17.11.2026. **Basis:** geprüftes Sprint-D-Projektpaket. **Status:** PASS für den identitätsbezogenen Entwicklungsschritt; PARTIAL für den mehrseedigen 72h-Langlauf.

## Umsetzung: eine einzige autoritative Welt

- Kanonische technische ID der weiterentwickelten Simulation: `ai-living-world-main`; in der Browseroberfläche ausschließlich **AI Living World**.
- Die veraltete Benennung aus Dokumentation, UI, Code und Testfällen entfernt. Kein zusätzliches Weltprofil oder aktives Weltsystem angelegt.
- **Fail-closed beim Start:** `simulation/sandbox-web/world-identity.mjs` prüft vorhandene SQLite-Journale vor dem normalen Start. Abweichende Weltkennung oder eine fremde Nicht-Welt-DB wird abgewiesen, nicht umgeschrieben.
- **Atomare Absicherung:** `exclusiveWorldId` ist eine *optionale* SDK-Bootstrap-Grenze. Für die Anwendung aktiv; sie verhindert im selben `BEGIN IMMEDIATE`-Vorgang, dass bei einem konkurrierenden Start eine zweite Welt entsteht. Andere SDK-Projekte bleiben ohne Option unverändert.
- Vier Negativ-/Wiederanlauftests in `simulation/sandbox-web/world-identity.test.mjs` sichern ab: fremde Welt wird nicht überschrieben, aktueller Zustand überlebt Neustart mit identischem Hash, fachfremde SQLite-Datei bleibt intakt, zweiter Bootstrap wird transaktional verhindert.

### Kritische Kompatibilitätsgrenze

Die Umstellung der Welt-ID wurde bewusst **nicht** als Datenmigration ausgegeben. Eine bisher gespeicherte SQLite mit abweichender Kennung wird sicher abgewiesen. Das alte Journal enthält den Identifikator in signierten/replaybaren Ereignissen, Seeds und Hashes; bloßes Ersetzen von Text würde die Integrität zerstören. **Vor produktiver Weiterverwendung solcher Journale muss ein gesonderter verlustfreier Export-/Replay-/Migrationsprozess entwickelt und getestet werden.** Keine Datenbank wurde gelöscht, umgeschrieben oder dem Quellcode-ZIP beigelegt.

## Tatsächlich ausgeführte Tests

| Prüfung | Ergebnis |
| --- | --- |
| Baseline: Worldtests vor der Umstellung | PASS 17/17 |
| Neuer Identity-Test | PASS 4/4 |
| `npm run check` (TypeScript-Build, Welt-/Boundary-Prüfung, Worldtests, Foundations, Regression) | PASS 51/51 Tests, 0 fehlgeschlagen |
| `node --test --test-concurrency=1 mind/service.test.mjs mind/autonomous-day.test.mjs dashboard/clock.test.mjs` | PASS 11/11, simulierte KI, keine echten Providerzugriffe |
| `npm run test:longrun:resume` | PASS 1/1 |
| 72h-Mehrseed-Langlauf 17/41/73 | **PARTIAL**, kein 72h-PASS |

## 72-Stunden-Checkpoint, strikt getrennt vom Projekt-ZIP

- Die unveränderte Sprint-D-Runtime wurde vor dem ID-Wechsel zum Vergleich noch von Minute 217 auf **Minute 222** fortgesetzt. Der vorhandene ältere Fixture-Zustand war valide; nach der Runtime-Änderung darf er wegen abweichenden Fingerprints **nicht** mit dem neuen Code weiterverwendet werden.
- Der **neue** Langlauf mit Sprint-E-Code wurde deshalb bei Minute 0 begonnen und in drei separaten Aufrufen auf **Seed 17: Minute 180 / 4320** fortgesetzt. Seed 41: **0 / 4320**; Seed 73: **0 / 4320**.
- Manifest: `codeFingerprint=dd4e3fe831d428afccf15d0f9c90f90465d11c421ff0e32a5d8b1a8b625f00fa`, Seed-17-StateHash `98d263c84d45583193effdf0f1af6a01df6bbc5baf4cb977592b6435a1cfdd0b`, Version 1387.
- Kein Produktionsspielstand. Im separaten Fixture-ZIP nur `seed-17.sqlite`, `seed-41.sqlite`, `seed-73.sqlite` und `alw-longrun-fixture-v1.json`.

### Wiederaufnahme im nächsten Durchgang

1. Das **Sprint-E-Projekt-ZIP** als exakte Runtime-Basis verwenden (nicht den älteren Code mit dem neuen Marker mischen).
2. Fixture-ZIP unter `/tmp` entpacken, sodass `/tmp/alw-72h-20261117-sprint-e/alw-longrun-fixture-v1.json` und die Test-Journale existieren. Falls der Ordner vorhanden ist, nicht ohne Prüfung überschreiben.
3. Ausführen:

```bash
cd AI_Living_World/simulation
node scripts/verify-long-run.mjs --minutes 4320 --seeds 17,41,73 \
  --state-dir /tmp/alw-72h-20261117-sprint-e --max-steps 1 --resume
```

4. Marker, SQLite und Fingerprint verifizieren, anschließend den neuen Testcheckpoint erneut getrennt archivieren. Falls Fixture oder exakte Runtime nicht verfügbar ist, einen **neuen** dokumentierten Testlauf beginnen. **PARTIAL niemals zu PASS umdeuten.**

## Folgepriorität

Zuerst den verbleibenden 72h-Stabilitäts- und Performance-Blocker untersuchen und anschließend kontrolliert weiterlaufen lassen; keine weitere Weltidentitätsänderung während eines laufenden Fixtures. Bei einer produktiven Datenbank mit abweichender ID zuerst Migrationsdesign und Replay-Audit; niemals eine zweite Welt als Ersatz anlegen.
