# DEV68f1 — Emergence & Stress Testing / erste freie Alpha-Prüfung
Basis: veröffentlichtes DEV68e3d-ZIP. Keine neuen Simulationsmechaniken oder Assets.

## Kritischer Startfehler und Korrektur
Der unveränderte reguläre Alpha-Start über createSandboxServer scheiterte reproduzierbar bei TOOL_PUMP_ENABLE mit INVALID_TOOL_CONTROL. `tool-control-pump-v1` hat nur sieben Zeichen hinter dem Präfix, der Vertrag verlangt mindestens acht. Neuer Schlüssel: `tool-control-pump-enable-v1`. Kein alter erfolgreicher Befehl mit dem ungültigen Schlüssel möglich; keine Änderung am Domain-/Replay-Vertrag. Neues Regressionstestskript `simulation/scripts/verify-alpha-maintenance-start.test.mjs`: alle Wartungsmodule, vier Geräte, alle Türen, Garten und Kochmechanik werden aktiviert; SQLite-Neustart liefert denselben Journalbeleg. Zusammen mit maintenance.test.mjs 40/40 Tests erfolgreich. Architektur und Build-Fingerprint geprüft.

## Freier Lauf
Neues Skript `simulation/scripts/verify-alpha-maintenance-freerun.mjs`. Isolierter temporärer SQLite-Spielstand, Alpha Home V1, Seed 17, Start 08:00, sechs Bewohner, offline, kein externes Mind und keine manuell ausgelösten Bewohnerbefehle oder zusätzliche Ressourcen. In-process advance nutzt dieselbe Engine-Dispatch-Funktion wie HTTP. Abtastung alle 15 Simulationsminuten; Brot-/Apfel- und Wasserkonservation, nichtnegative Haushaltsmittel und Hungergrenzen werden geprüft; vollständige kanonische Journalprüfung mit kaltem Neustart alle 240 Minuten. Der vollständige Geldvertrag wird über die kanonische Validierung geprüft, nicht über die veraltete vereinfachte Bilanzformel des allgemeinen Longrun-Skripts. Temporärer Testspielstand wird am Ende gelöscht, Bericht bleibt erhalten. Laufzeitlimit ist weich: laufende Schritte und Abschlussprüfung werden beendet.

- Ziel 1440 Minuten; tatsächlich 480 Minuten (08:00–16:00), Status PARTIAL_TIME_BUDGET, 71,53 Sekunden reale Gesamtlaufzeit. 33 Stichproben. Zwei erfolgreiche vollständige Journalprüfungen und kalte Neustarts, 1860 und 3522 Ereignisse. Kein Fehler der geprüften Invarianten.
- Brot/Äpfel im Kühlschrank 4/4 → 3/2. Sieben Mahlzeiten (5 Brot, 2 Äpfel), Nachversorgung erfolgt; Hunger maximal 85 in den Stichproben. Haushaltsguthaben 600 → 602,20 EUR, 48 EUR Einkommen. Computerzustand 120 → 70. Wasserverbrauch und begonnene Nachversorgung; keine nachgewiesene Pumpenwartung.
- Zwei gleichzeitig aktive Gartenaufträge beobachtet; Mia pflanzt Salat um 11:39; Noras Aussaatauftrag bleibt von 09:09 bis mindestens 16:00 mit nur zwei bestätigten Arbeitsminuten offen. Tim hat einen Pflegeauftrag ohne Arbeitsfortschritt. Keine Ernte im Beobachtungsfenster (Wachstumszeiten beachten). Pflanzschaufel verliert einen Zustandspunkt. Keine abgeschlossene Wartung, kein Werkzeughandel und keine Dienstleistungen in diesem Lauf.
- Verdacht auf zu lange Wege/konkurrierende Aufgaben bzw. fehlende Wiederaufnahmepriorität; Ursache nicht bewiesen. Die nächste Untersuchung soll Auftragsalter, Blockierungsgrund, tatsächliche Schritte und Unterbrechungen erfassen, bevor die Policy verändert wird.

## Grenzen und nächste Schritte
Kein vollständiger 24h-Test; 72h, 7d und 30d nicht gestartet. Keine Aussage über langfristige Lebensfähigkeit oder autonome Reparatur. Kein Browser-, Mac-, Launcher- oder vollständiger Systemtest. Keine externen KI-Anfragen. Nur ein Seed (das Alpha-Profil ist auf 17 festgelegt). Testbericht enthält Stichproben und Journalbelege, keinen vollständigen Event-Export. Weitere Priorität: autonome Aufgabenvollendung und Ressourcenlogistik prüfen; danach gezielte Engpassszenarien und längere Läufe. Vor Update Spielstand sichern.

## Reproduktion
Vom Projektordner: `node --test simulation/scripts/verify-alpha-maintenance-start.test.mjs simulation/sandbox-web/maintenance.test.mjs`

`node simulation/scripts/verify-alpha-maintenance-freerun.mjs --minutes 1440 --report /tmp/alw-alpha-freerun.json`

Optional `--max-seconds 55`. Standard 3600 Sekunden; pro Ausführung neuer isolierter Spielstand. Berichtstatus PASS_INVARIANTS bedeutet nur bestandene technische Prüfungen über die angeforderte Dauer, keine inhaltliche Lebensfähigkeitsabnahme.
