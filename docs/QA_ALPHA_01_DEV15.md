# Alpha 0.1 DEV.15 – isolierte Patch-Regression

## Ergebnis und Umfang
Der DEV.14-Beobachter und das getrennte Radium-Budget bleiben erhalten. Änderungen am Simulationskern, an den Bewohnern, an deren Weltregeln und am Gemini-Budget wurden nicht vorgenommen. Die neue QA-Stufe verwendet kein weiteres Sprachmodell. Sie nimmt ausschließlich den bereits syntaktisch geprüften Vorschlag entgegen.

`Alpha_Entwickeln.command` bleibt ohne Docker funktionsfähig. Optional: `Alpha_Entwickeln_Pruefen.command` verwendet ein bereits lokal installiertes vertrauenswürdiges Node-Linux-Image. Einmalig außerhalb des Projekts bewusst ein passendes Docker/Colima-Setup und z.B. `docker pull node:22.16.0-bookworm-slim` bereitstellen. Die Image-ID wird lokal aufgelöst und festgehalten. Alternativ die ID eines selbst geprüften Node>=22.16 Linux-Images als `ALW_DEVELOPER_TEST_IMAGE=sha256:…` setzen. Keine automatischen Downloads. Docker/Colima-Kompatibilität mit dem Ziel-Mac ist nicht geprüft.

## Ablauf
1. Typisiertes technisches Signal -> Radium-Hypothese -> inerte Candidate-Textdatei und Patch wie DEV.14.
2. Optionaler Prüfer kontrolliert Zielpfad und Fingerabdrücke; nur bekannte technische Module (Launcher, Watchdog, Beobachter). Er erstellt eine begrenzte Quellkopie, ohne Spielstände, Logs, `.env`-Dateien oder Nutzerordner. Symlinks und bekannte Secret-Muster werden abgelehnt. Quellcode sollte grundsätzlich keine Secrets enthalten. Ein altes Agententestmodul mit Secret-Muster-Testwerten wird nicht kopiert.
3. Lokaler Unix-Docker-Kontext und vorab vorhandene, feste Image-ID erforderlich. Keine Ausführung auf Host als Fallback.
4. Zwei getrennte Container nacheinander: unveränderte Baseline und Kandidat. Falls die Baseline nicht grün ist, wird der Kandidat nicht ausgeführt. Jeweils identische feste Architektur-, Build-, Strategie- und ausgewählte Alpha-Tests. Vollständige TAP-Zählung erforderlich; geänderte Testanzahl oder übersprungene Tests gelten nicht als Erfolg. Der Modellvorschlag darf keine Befehle oder Testauswahl steuern.
5. Container ohne externe Netzwerkverbindung, ohne Docker-Socket und Weltmount, ohne Provider-Schlüssel, mit nichtprivilegierter UID, ohne Linux-Capabilities, ohne Privilegienerhöhung, read-only Root-Dateisystem und einzige read-only Quellkopie. Schreibbarer begrenzter tmpfs, 1 CPU, 1536 MiB RAM, 96 Prozesse, 240 Sekunden je Lauf. Ausgabe begrenzt, Aufräumversuch bei Abbruch. Container-Isolation reduziert Risiken, ist keine unfehlbare Sicherheitsgrenze. Ein vertrauenswürdiges Image und ein gepflegter lokaler Container-Host sind Voraussetzung.
6. `logs/alpha-watchdog/run-*/developer/<CODE>.verification.json` enthält Baseline, Kandidat, Snapshot-/Quell-/Kandidatenfingerabdruck und Status. `REGRESSION_PASS_REVIEW_REQUIRED` heißt nur, dass die ausgewählten Tests laut Laufbericht grün sind. `incidentReproduced=false`, `releaseApproved=false` bleiben bewusst gesetzt. Ein Kandidat kann Tests manipulieren; kein automatischer Merge oder Neustart. Die spezifische Fehlerreproduktion ist noch nicht implementiert. Ein Docker-Fehler oder fehlendes Image bleibt eine offene Prüfung.

Der alte direkte DeveloperAgent-CLI-Ausführungspfad ist aus Sicherheitsgründen gesperrt (Dry-run bleibt). Git-Worktrees sind keine OS-Sandbox; die Legacy-Klassen bleiben im Repository, werden durch die Alpha nicht verwendet. `Radium_Starten.command` ist ein separater Bewohner-KI-Start und wurde nicht geändert.

## Tatsächliche Prüfung in der Entwicklungsumgebung
- 34 gezielte Tests in `verification/alpha-dev15/tests.txt`, einschließlich nachgebildeter Docker-Kommunikation, Statusklassifikation, Snapshot, Sidecar, unveränderte Beobachtung und Wächter.
- 3 reale Alpha-Integrationstests in `verification/alpha-dev15/integration.txt` (Linux, lokale Offline-Welt, echter Prozess und SQLite, keine Docker-Ausführung).
- Architektur (305 Produktionsdateien), Runtime-Fingerprint (127 Module), Projekt- und Strategievertrag bestanden.
- Docker ist in dieser Umgebung nicht installiert. Weder tatsächliche Containerisolation noch Kandidatenausführung im Container sind abgenommen. Gemini/Radium Live-API, Mac-/Browser-Abnahme, vollständige Regression und Mehrtageslauf bleiben offen.

Docker-Referenz: https://docs.docker.com/reference/cli/docker/container/run/ und https://docs.docker.com/engine/network/drivers/none/ .
