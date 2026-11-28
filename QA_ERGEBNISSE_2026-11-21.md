# AI Living World – Qualitätsbericht Controller/Testoptimierung

**Stand:** 21.11.2026. Grundlage: direkt bearbeitetes Projektarchiv `AILIVEA_Controller_P3_2026-11-21.zip`; keine Änderung an GitHub oder am persönlichen Spielstand.

## Ausgeführte Prüfungen

| Prüfung | Ergebnis | Umfang / gemessene Zeit |
|---|---|---|
| Schneller lokaler Qualitätslauf | **PASS** | 74/74 Tests; 14,4 s (Finalprüfung mit `Testen.command`) |
| Erweiterte Paketprüfung | **PASS** | 234/234 Tests; 59,3 s, 20 Prüfblöcke |
| Welt-Testsuite darin | **PASS** | 81/81 Tests; 20,5 s |
| Controller/Mind/Zieltests darin | **PASS** | 37/37 Tests; 8,5 s |
| P07-Integration darin | **PASS** | 6/6 Tests; 10,5 s |
| Architektur / Build | **PASS** | 230 Quelldateien in der Architekturprüfung; 118 Runtime-Module im Fingerabdruck |
| Zusätzlicher P07-Langlauf | **PASS** | Seeds 17, 41, 73; je 120 Minuten; Kaltstart- und Journalprüfung; 26,7 s |
| Resumierbarkeit | **PASS** | Ein vorher bewusst abgebrochener 120-Minuten-Test meldete PARTIAL/Exitcode 2; Fortsetzung erreichte PASS |

Die Welt-Testsuite mit 80 Fällen wurde vor der Ergänzung der neuen Regression sowohl seriell (36,1 s) als auch mit zwei parallelen Testdateien (18,8 s) ausgeführt: beide Male **80/80 bestanden**. Das entspricht einem gemessenen Zeitgewinn von rund 48 % bei diesem Stand. Mit der zusätzlichen Regression umfasst sie jetzt 81 Fälle. Alle Zeitwerte sind Messungen einer Node-22.16.0-Laufzeit und nicht universelle Versprechen für andere Computer.

## Produktänderungen

- `listResidentChoices(world, layout, personId)` kann nun Angebote für **nur einen Bewohner** erzeugen; ohne ID bleibt das Gesamtverhalten unverändert. Ein Regressionstest vergleicht die Vereinigungsmenge der persönlichen Angebote mit der Gesamtmenge auf mehreren P07-Zeitpunkten.
- `simulation/scripts/verify-goal-shadow.mjs` untersucht rein lesend persönliche Zielkandidaten: alle Aktions-IDs müssen tatsächlich angeboten sein; die Weltversion bleibt gleich; SQLite-Neustarts verändern weder Hash noch Zielprojektionen.
- `tools/test-runner.mjs` und `tools/test-process.mjs` bieten begrenzte Prüfprofile, Laufzeitprotokolle, abbrechbare Teilprozesse und verständliche PASS/FAIL/TIMEOUT/PARTIAL-Status. `Testen.command` startet die Schnellprüfung durch Doppelklick auf dem Mac.
- Die bisherigen Testfälle bleiben erhalten. `test:world`, `test:controller` und `test:p07` verwenden kontrollierte Zweifach-Parallelisierung. Ein Testfehler, Timeout oder unvollständiger Langlauf gilt **nicht** als bestandene Freigabe.

## Grenzen der Aussage

Dieser Bericht belegt **keinen** vollständigen 72-Stunden- oder 14-Tage-Langlauf, keinen echten externen KI-Provideraufruf und keine grafische Spielabnahme auf macOS. Das persönliche Zielsystem läuft weiterhin im Beobachtungsmodus und steuert den Alltag nicht eigenmächtig. Die realen Welt-, Ressourcen- und Zugriffsregeln bleiben zuständig.
