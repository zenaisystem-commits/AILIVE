# Alpha 0.1 – praktische Mac- und Browserabnahme

Status: **OFFEN**. Dies ist eine Prüfanleitung, kein Prüfnachweis. Auf dem Zielrechner benötigt das Spiel Node.js >=22.16 und einen Browser. Keine API-Schlüssel oder npm-Pakete für das Spiel erforderlich.

## 1. Vorbereitung

- Frisches ZIP in einen separaten Ordner entpacken. Den bisherigen Spielstand nicht überschreiben. `./Starten.command --diagnose` ausführen; Node/SQLite/Architektur/Fingerprint müssen erfolgreich sein.
- `Starten.command` öffnen. Startdauer bis zur sichtbaren Karte messen. Bei Startproblemen Terminalmeldung ohne Operator-Token dokumentieren.

## 2. Browser und Bedienung

- Sechs Figuren, Haus/Hof, Zeit und Chronik sichtbar. Beim Anklicken einer Figur muss der Inspektor diese Person zeigen. Persönliche Entwicklung abrufen; Wechsel zu einer anderen Figur darf keine alten Daten stehen lassen.
- Pause, Einzelschritt, Fortsetzen, 1×/2×/4×, Zoom, Kartenverschieben und Folgen prüfen. Keine Eingabe darf die Seite dauerhaft blockieren.
- Standardmäßig Lebensansicht: Stadtatelier, Bau-/Einrichtungs- und Zuzugsverwaltung verborgen. Entwickleransicht umschalten, erneut Lebensansicht. Kein Einfluss auf den Weltzustand.
- Bei beendetem Spiel `Starten.command` starten. Beobachtungsstatus sichtbar; Zeitsteuerung gesperrt. Entwickleransicht verleiht keine Schreibrechte. Fortschreitende Weltzeit, Chronik und Inspector beobachten.
- Mindestens 60 reale Minuten mit der normalen Beobachtungsgeschwindigkeit laufen lassen (Mac muss wach bleiben). Bei technischen Fehlern nicht automatisch neu starten. Uhrzeit, Weltminute, sichtbare Symptome, tatsächliche CPU/RAM-Auslastung aus der Aktivitätsanzeige und Browserfehler (ohne Token) notieren.

## 3. Spielstand

- Geordnet per Ctrl+C beenden, Abschluss abwarten. `./Starten.command --backup` starten. Sicherungsergebnis dokumentieren. Wieder starten, unveränderte bestätigte Weltzeit und korrekte Fortsetzung prüfen.
- `./Starten.command --report` nach dem Stop starten. Exportordner und Status pro Sitzung notieren; `CLOSED` ist keine fachliche Freigabe.
- Die zusätzliche Aufzeichnung liegt in `logs/alpha-observation` und `logs/alpha-watchdog`. Den zugehörigen Beobachtungsordner mit `node tools/alpha-observation-report.mjs logs/alpha-observation/run-…` auswerten. `CLOSED` bedeutet nur sauberer Protokollabschluss, keine fachliche Freigabe.
- Kein bestehender Spielstand wird für die automatisierten Tests benötigt. Für die Entwicklerprüfung kann `node --test tools/alpha-launch.test.mjs` ausgeführt werden (isolierte Testkopien, auf langsamer Hardware mögliche Test-Timeouts). Optional: `python3 tools/alpha-browser-smoke.py` mit vorher separat installierter Python-Playwright-Umgebung und Chromium. Dieses Werkzeug ist nicht Teil der normalen Spielvoraussetzungen.

## 4. Ergebnisprotokoll (manuell)

| Prüfung | Ergebnis / Messwert |
|---|---|
| macOS, CPU, RAM, Node, Browser | |
| Startdiagnose | |
| Start bis sichtbare Karte | |
| Karte, Auswahl, Inspektor | |
| Zeitsteuerung und Kamera | |
| Lebens-/Entwickleransicht | |
| Beobachtung ohne Eingriffe | |
| 60 reale Minuten Dauerbetrieb | |
| CPU/RAM, Reaktionsfähigkeit | |
| Geordneter Abschluss, Sicherung, Neustart | |
| Fehler / Auffälligkeiten | |

Nicht ausgeführte Prüfungen bleiben OFFEN. Protokolle können private Simulationsdaten enthalten. Operator-Token und Integritätsschlüssel niemals öffentlich teilen; vollständige Spielstände/Sicherungen nur bewusst für eine Ursachenanalyse weitergeben.
