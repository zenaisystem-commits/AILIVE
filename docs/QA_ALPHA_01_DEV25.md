# Alpha 0.1 DEV25 – Final Alpha Hardening

Stand: 25. November 2026. Basis: unverändertes DEV24-Release. Ziel: stabiler lokaler Alpha-Betrieb, nicht Änderung des Bewohnerverhaltens. Simulationsdomäne, kompilierte Laufzeit und SQLite-Adapter sind byte-identisch zu DEV24 (Simulationskern DEV22). Kein Eingriff in den ursprünglichen Spielstand.

## Umgesetzt

- Profilmarker mit exklusivem Link veröffentlicht. Ein leerer Alpha-Ordner oder ein valider Marker ohne Datenbank und ohne uneindeutige Datenbankreste kann wiederverwendet werden. Ein vorhandener valider 48-Byte-Checkpoint-Key bleibt erhalten. Unklare Teil-Datenbanken, Symlinks, ungültige Schlüssel, widersprüchliche Profile oder unsichere Dateien bleiben gesperrt. Keine automatische Datenbankreparatur oder Löschung. Eine Unterbrechung während Veröffentlichung des Markers kann weiterhin einen manuellen Eingriff erfordern (z. B. zusätzlicher Hardlink).
- Abschlusshandshake: letzter beobachteter Stand, Checkpoint-Sequenz, Reason und Status über IPC; Supervisor prüft Übereinstimmung mit geschlossenem Beobachtungsbericht. Heartbeat bleibt getrennt. Abweichungen führen zu Nicht-Erfolg. Operations-Projektion zeigt bei bestätigtem Ende den finalen Zustand statt des alten Heartbeats.
- Coding-Agent bekommt eigene Abschlussfrist (30 s, im Test 100 ms), danach SIGKILL nur an diesen Kindprozess. Der Supervisor protokolliert forced/ended. Integrationslauf deckte zusätzlich ein Warten auf Node-`close` statt `exit` auf; auf `exit`/`error` umgestellt. Keine Garantie für separat laufende Docker-Container.
- Projektinventar kann analysierbare JS-/TS-Dateien bis 512 KiB für begrenzte Textausschnitte nutzen. Auswahl nach exakt passendem Fehlercode bzw. Suchbegriffen, keine echte AST-Funktionsanalyse; max. 100 Zeilen und 16.000 Byte je zusätzlichem Ausschnitt. Integrität der gesamten Quelldatei bleibt geprüft. Große Dateien und TypeScript sind nicht patchbar. Kein Zugriff auf eigenen Agentencode, Geheimnisse, Laufzeitdaten oder ausgeschlossene Pfade. Kein automatischer Patch.
- Typisierte Diagnoseinformationen über RSS und Alter des letzten Heartbeats; keine ungefilterten Stacktraces, Rohlogs oder Zugangsdaten an externe Provider. Bestehende Budget- und Kontextgrenzen gelten weiter.
- Abschlussauswertung begrenzt die bisher wachsenden Maps auf 100.000 unterschiedliche Fehlerreferenzen und 3.660 Tagesfenster. Überschreitungen explizit als ausgelassene Stichproben markiert; alle Rohprotokolle bleiben erhalten. Kein allgemeiner Beweis konstanter Speicherkosten für alle Komponenten.
- Versionsanzeige, Einstieg und Download-Teststandard DEV25; fünf neue Hardening-Tests ins Quick-Profil aufgenommen.

## Aktuell ausgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| Profil, Hardening, Watchdog, Beobachtung, Operations-View | 28/28 bestanden |
| Finaler erneuter Watchdog-/Hardening-Lauf nach letzter Heartbeat-Korrektur | 14/14 bestanden (Teilmenge der 28) |
| Coding-Agent vollständig | 69/69 bestanden |
| Echter Start, Crash, Wiederanlauf, Backup/Restore, Abschluss, gemeinsamer Einstieg | 6/6 bestanden vor abschließender Korrektur des Agenten-Warteereignisses |
| Gezielte erneute reale Freeze- und Unified-Start-Integration nach dieser Korrektur | 2/2 bestanden (Teilmenge der 6), 10,96 s Gesamtdauer |
| Architekturprüfung | 316 Produktionsdateien, 29 erlaubte Kanten, keine Verletzung |
| Runtime-Fingerabdruck | 127 Module verifiziert |
| Gezielter Python-AST-Scan | 24 Dateien, keine Treffer, Kernmodule vollständig annotiert, Proxy-Komplexität 8 |

Die Testzahlen enthalten Wiederholungen und dürfen nicht addiert werden. DEV24 hatte das vollständige Quick-Profil mit 519/519 bestanden; es wurde in DEV25 nicht vollständig erneut ausgeführt. Im DEV25-Lauf wurden die betroffenen Bereiche gezielt regressionsgeprüft. Das Paket enthält keine Welt-DB, Logs, API-Schlüssel oder temporäre Testdaten.

## Offene Abnahme

- Die öffentliche Web-Vorschau startet weiterhin bewusst nur eine eingeschränkte Offline-Beobachtung direkt über den Python-Host. Vollständiger Watchdog, integrierter Agent und gemeinsamer Standardtakt im gehosteten Betrieb sind offen. Keine ungetestete Änderung an der öffentlichen Sicherheitsgrenze. Ein öffentlicher Alpha-Dauerlauf ist damit noch nicht freigegeben.
- Tatsächliche externe Gemini-/Radium-Aufrufe, Docker, macOS, React-Produktionsbuild, Dependency-/CVE-Scan und Emergent-Deployment nicht neu abgenommen. Kein proprietärer Emergent-Score.
- Die langfristige Skalierung der Journal-Wiederaufnahme und Speicherbedarf über mehrere reale Tage sind nicht abschließend vermessen. DEV25 ist ein lokaler Testkandidat, keine Produktionsfreigabe.
- Reproduzierbarer isolierter, beschleunigter 48h-Prüflauf (keine reale 48h-Wallclock-Abnahme): `node tests/alpha-hardening-longrun.mjs`. Das Skript nutzt explizite 30-Minuten-Schritte und eine separate temporäre Welt; es ersetzt den freien Dauerlauf nicht.

Ergebnis des zeitbegrenzten isolierten Langlaufversuchs: **PARTIAL**. Letzter protokollierter Fortschritt: 720 simulierte Minuten (12 Stunden), Weltminute 1200, Journalversion 5060, RSS ca. 171 MB. Das externe Testlimit von 100 Sekunden beendete den Versuch (Exit 124); Abschluss/Checkpoint/Resume dieses Versuchs nicht bestätigt. Kein nachgewiesener Simulationsabsturz und kein vollständiger 48h-PASS. Der zuvor erfolgreiche echte Start-/Stopp-/Wiederanlauftest bleibt davon getrennt.
