# AI Living World – Sprint J: bounded-run startup starvation

Status: PARTIAL. Basis: geprüftes Sprint-I-Paket und zugehöriges Fixture; Node v22.16.0.

## Kausaler Befund
`verify-long-run.mjs` öffnete in `for(const seed of scheduledSeeds)` **alle** Journale, auch nachdem `--max-steps` verbraucht war. Im reproduzierten Lauf wurde Seed 73 von Minute 60 auf 61 in 5,7 Sekunden fortgesetzt, danach begann die teure Cold-Open-Prüfung des Seed-41-Journals (151 Minuten), obwohl kein Schrittbudget mehr verfügbar war. Der Prozess überschritt dabei das 80-Sekunden-Zeitlimit. Damit war der Timeout **nicht** Beweis für einen langsamen Simulationsschritt bei Seed 41. Die vorherige Seed-17-HTTP-Störung ist weiterhin ungeklärt.

## Codeänderung
Die Schleife bricht bei aufgebrauchtem Schrittbudget vor dem Öffnen des nächsten Journals ab. `--verify-only` bleibt ausdrücklich vollständig und prüft alle Seeds. Die Runtime-Fingerprint-Funktion erfasst auch das Testskript, daher ist das alte Fixture nach dieser Änderung inkompatibel; kein Fingerprint wird manipuliert.

## Tests
- VOR Änderung: `node --test scripts/verify-long-run-resume.test.mjs` 1/1 PASS.
- NACH Änderung: derselbe Test 1/1 PASS; `node --test sandbox-web/world-identity.test.mjs` 4/4 PASS.
- Negativtest: altes Fixture unter neuem Code `--verify-only --resume` verweigert mit `Runtime changed since fixture creation`: PASS.
- Neues Fixture: `--max-steps 1 --chunk-minutes 1` verarbeitet Seed 17 Minute 1 und beendet den Prozess, ohne andere Journale zu öffnen: PASS.
- Resume: zweiter Aufruf verarbeitet Seed 41 Minute 1: PASS.
- `--verify-only --resume`: alle 3 Seeds geöffnet und geprüft: PASS.
- Gesamt-72h-Test: PARTIAL. Neues Fixture Seed 17 = 1/4320, Seed 41 = 1/4320, Seed 73 = 0/4320. Keine produktive SQLite im Paket.
- Vollständige Regression: NICHT durchgeführt.

## Risiken / Handoff
Der ursprüngliche Sprint-I-Checkpoint bleibt separat archiviert und darf nur mit dem Sprint-I-Fingerprint `abec01421d2e7505b30bbfaa0f5dd90b38e9076b2528bb8e04c3d4a43f71a433` wiederaufgenommen werden. Für Sprint J gilt Fingerprint `04aff740caf38f7e4f23069c2841d641bcd8555d7353293ada1f674a4c67526c`. Das neue Fixture liegt separat; Wiederaufnahme nur mit exakt dieser Runtime. Nächster Schritt: Cold-Open-Profiling und Seed-41-Journalwachstum unabhängig vom begrenzten Scheduler messen; dann zielgerichtete Runtime-Optimierung und vollständige Regression.
