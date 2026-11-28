# DEV.17 – Gemeinsames Betriebsdashboard

## Umsetzung
Ein öffentlicher Einstieg (`Starten.command`), die bestehende Weltansicht und drei weitere Betriebsbereiche. Karte, Chronik, Bewohnerinspektor und Weltregeln sind unverändert. Der zusätzliche Endpunkt `/api/alpha/operations` ist ausschließlich im Beobachtungsmodus verfügbar, benötigt den Operator-Token und akzeptiert keine Schreiboperation. Gemini-Mind-Token hat keinen Zugriff. Keine Rohprotokolle, API-Schlüssel, Prompts, Patch-Inhalte oder Modelltexte im Dashboard. Statusdaten werden aus dem konkreten überwachten Lauf und den bestehenden lokalen Budgetkonten projiziert; keine zusätzlichen Modellanfragen. Die UI fragt alle fünf Sekunden ab; die Wächterdaten selbst werden mit den Beobachtungssamples aktualisiert. Die jüngsten maximal 40 Hinweise sind keine vollständige Historie. Fehlende/veraltete Daten werden als solche ausgewiesen. Kein automatischer Neustart, keine automatische Codeübernahme. Nach Ende des Weltservers bleibt der Abschlussbericht als lokale Datei verfügbar; keine dauerhafte Browseransicht nach Prozessende.

## Tatsächlich ausgeführt (Linux, Node 22.16.0)
- 19/19 gezielte Projektions-, Wächter- und Dashboard-Semantik-/Uhrtests: [TAP](verification/alpha-dev17/tests.txt).
- 5/5 Start-/Routing- und Gemini-Integrationstests: [TAP](verification/alpha-dev17/integration.txt). Start/Neustart mit demselben echten Alpha-Spielstand, Zugriff auf den neuen geschützten Endpunkt, Sperre für Schreibzugriffe und Mind-Token, tatsächliche Budgetauslese bei nachgebildeter Gemini-API.
- 25/25 Regressionstests für Coding-Agent, Patch-Verifizierung und Beobachtung: [TAP](verification/alpha-dev17/regression.txt). Docker-Transport nachgebildet, keine reale Docker-Ausführung.
- Architektur 307 Produktionsdateien / 29 erlaubte Kanten; Runtime-Fingerabdruck 127 Module; Projekt-/Strategievertrag PASS.
- JavaScript-Syntaxprüfung des Dashboards PASS.
- Chromium/Playwright: **BLOCKED**, localhost-Aufruf mit `ERR_BLOCKED_BY_ADMINISTRATOR`; kein DOM-/Layout-/Mobile-Nachweis, keine echte Mac-Abnahme. [Fehlerprotokoll](verification/alpha-dev17/browser.txt). Wiederholbar mit `python3 tools/alpha-operations-browser.py` und optional `ALW_TEST_CHROMIUM`.

## Offene Freigabepunkte
Echter Gemini- und Radium-Aufruf, Docker, tatsächlicher macOS-/Browserbetrieb, mehrtägige Langzeitabnahme, vollständige Regression, Fehlerreproduktion und automatisierte Versionsübernahme. Kein realer kostenpflichtiger Forschungsdurchlauf in diesem Durchgang. Zugangsdaten bleiben wie DEV.16 freiwillig lokal gespeichert (unverschlüsselt mit restriktiven Dateirechten). Keine Änderungen an den simulierten Weltregeln. Der Release-Packer verlangt jetzt nur noch den öffentlichen Einstieg statt der entfernten Legacy-Launcher.
