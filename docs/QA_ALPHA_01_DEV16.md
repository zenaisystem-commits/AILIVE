# DEV.16 – Gemeinsamer Betriebsmanager

## Umfang
17 sichtbare .command-Dateien aus DEV.15 wurden durch einen einzigen öffentlichen Einstieg ersetzt. Die historischen Werkzeuge bleiben unter tools/commands als interne .sh-Dateien verfügbar. Starten.command führt den Manager aus; dieser startet immer den Wächter mit demselben ALPHA_HOME_V1-Spielstand. Gemini wird bei vorhandenem Schlüssel aktiviert, der Coding-Agent läuft immer (Radium oder lokale Dokumentation). Bereits vorhandenes lokales Docker-Image wird nur nach Zustimmung für seine konkrete ID verwendet. Keine automatische Installation, kein Download, keine Live-Codeübernahme. Standardtakt 60000 ms; bisherige Kostenlimits und Weltregeln unverändert. Der frühere reguläre P07-Spielstand wird nicht migriert.

Optional gespeicherte Zugangsdaten befinden sich außerhalb des Projektordners im Benutzerverzeichnis, unverschlüsselt mit restriktiven Dateirechten; keine Keychain-Integration. Keine Schlüssel in der Distribution. Ohne Zustimmung keine Speicherung. Live-Provider nicht getestet. Der Docker-Transport und die Auswahl wurden mit Testdoubles geprüft; kein realer Containerlauf. Die Tests verwenden Linux mit Node 22.16.0; die macOS-benannten Tests sind keine tatsächliche Mac-Abnahme.

## Tatsächlich ausgeführt
- 35/35 gezielte Tests: Einstellungen, öffentliche Startdatei, Modusauswahl, realer lokaler Start/Neustart mit Entwicklerprozess und Abschlussbericht, Wächter, Coding-Agent und isolierter Patch-Verifizierer. [TAP](verification/alpha-dev16/targeted.txt)
- 8/8 zusätzliche Integrationstests: echte lokale Alpha, Gemini mit Mock-Netzwerk, autonome Beobachtung, eingefrorener Prozess, Absturz/Neustart/Sicherung, älterer Launcher und Schutz gegen manipulierte Runtime. [TAP](verification/alpha-dev16/integration.txt)
- Architektur: 306 Produktionsdateien, 29 zulässige Abhängigkeitskanten, PASS.
- Runtime: 127 Module, unveränderter Fingerabdruck, PASS.
- Projekt- und Strategievertrag: PASS.

## Offen
Echte Gemini- und Radium-Verbindung, tatsächliche Docker-Ausführung, interaktive Schlüsselabfrage im macOS-Terminal, Browser/Mac-Abnahme, mehrtägige Mehrseed-Läufe, vollständige Regression, gezielte Fehlerreproduktion und automatische Übernahme geprüfter Patches. Keine Freigabe einer automatisch selbstverändernden Simulation.
