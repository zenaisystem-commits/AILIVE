# DEV43 – Konsolidierung und Systemabnahme

Basis: ausgeliefertes DEV42-Archiv. Keine neuen Weltmechaniken. Keine Änderung der 1.044 im DEV42-Archiv enthaltenen Dateien unter simulation/, mind/, memory/, render/, dashboard/ und web-preview/ (SHA-256-Vergleich). Keine Erweiterung von Schreibrechten, keine automatischen Modellaufrufe oder Patchfreigaben.

## Änderungen

- Zentraler Quick-/Full-Prüfplan entdeckt alle 15 Studio-Testmodule und alle sieben Coding-Agent-Testmodule automatisch. Betriebsintegration zusätzlich aufgenommen. Erwartete TAP-Nachweise werden aus dem Prüfschritt abgeleitet statt über eine unvollständige separate ID-Liste. Nicht-TAP-Vergleichsskripte behalten ihre Exitcode-Prüfung.
- Provider-Probe wird als aktiver Vorgang behandelt. Studio-Exit und paralleler Weltstart werden währenddessen verweigert. Geordneter Prozessabschluss wartet auch auf die Probe.
- Bei Nutzerabbruch eines Testprozesses gilt nun dieselbe SIGTERM-/SIGKILL-Eskalation wie beim Timeout (1,5 s). Separate Gegenprobe mit unkooperativem Prozess.
- Testbericht nach jedem erfolgreichen Schritt atomar gespeichert; eindeutige temporäre Dateinamen und Laufnamen mit PID. Unterbrochener Lauf behält bereits abgeschlossene Prüfschritte. RUNNING ist kein PASS. Kein Schutz gegen alle denkbaren Dateisystem-/Stromausfallfehler.
- Wissenschaftliches Gedächtnis berechnet den Provenienzfingerabdruck nicht für eine leere Berichtsliste. Kein veralteter Cache eingeführt.
- Mobile Hauptnavigation auf eine horizontal scrollbare Zeile reduziert. Aktive Navigation wird sichtbar gehalten. Einstiegstext gestrafft; historische Informationen in vorhandenen Unterlagen erhalten. Keine weiteren produktiven Altdateien ohne Nutzungsnachweis gelöscht.

## Tatsächliche Abnahme

- Erweiterter Quick-Lauf: **55/55 Schritte, 716/716 gemeldete Tests, 0 Fehler**, 306,832 s. Enthalten: 95 Studio-Tests, 69 Coding-Agent-Tests, 23 zusätzliche Betriebs-/Freigabetests. Sechs Testläufer-Tests zum Startzeitpunkt. Einige Änderungen wurden während des laufenden Quick-Laufs fertiggestellt; deshalb ist dies keine einzige vollständig eingefrorene Endstand-Ausführung. Die betroffenen Komponenten wurden anschließend separat erneut geprüft (siehe unten). Zahlen sind gemeldete Testausführungen, nicht zwingend unterschiedliche Testfälle.
- Abschließende gezielte Studio-Regression (`menu-server`, `research-lab`, `scientific-memory`): **14/14**; einschließlich Provider-Probe und echter Studio-/Welt-/Labor-Integration.
- Abschließende Testläufer-Regression: **8/8**; einschließlich Abbruch und Fortschrittsbericht. Zusätzlich in einer separaten vollständigen Projektkopie einen echten Quick-Lauf nach 13 erfolgreichen Schritten abgebrochen: 57/57 gemeldete Tests bleiben im Bericht erhalten, finaler Status INTERRUPTED (14 Schritte inkl. abgebrochenem Schritt).
- Python-Backend: **115 bestanden, 69 übersprungen** (benötigen explizite veröffentlichte Live-URL); kein Fehler. Lokale Umgebung, nicht exakt gepinnte Deployment-Umgebung.
- TypeScript `tsc --project simulation/tsconfig.json --noEmit`: PASS. Gezielt AST-Sicherheitsscan Python: 25 Dateien, keine Befunde, beide Backend-Kernmodule vollständig in den gezählten Signaturen annotiert, Proxy-Verzweigungszahl 8. Kein umfassender SAST-/Dependency-Audit.
- Architekturprüfung: 336 Produktionsdateien, 29 erlaubte Abhängigkeitskanten, keine Grenzverletzung. Projektvertrag und Runtime-Fingerprint (127 Module) bestanden.
- Studio HTML: 137 IDs, keine Duplikate, keine fehlenden statischen JS-ID- oder Label/ARIA-Referenzen. JS-Syntaxprüfung bestanden.
- Chromium/Playwright: mobile Browser-Abnahme versucht, lokale Navigation durch ERR_BLOCKED_BY_ADMINISTRATOR blockiert. Keine visuelle Freigabe oder tatsächliche Klickprüfung behauptet.
- Release-Packer prüft Architektur-/Portverträge, Runtime-Fingerprint und vollständige SHA-256-Dateiliste. Private Daten, Spielstände, Laufprotokolle und Caches werden ausgeschlossen.

## Offene Freigabepunkte

Vollständiges FULL-Profil, mehrtägiger unbeaufsichtigter Lauf, Langzeit-Performance und Speicherwachstum, echte Provider-Generierung, Docker-Isolation, Browser-/Mac-Abnahme, öffentliche Hosting-Abnahme, externe Abhängigkeitsscans und separater React-Produktionsbuild bleiben offen. Keine neue formale Gesamt- oder Emergent-Sicherheitsfreigabe. Der automatische Alpha-Agent bleibt Radium, Bewohner-KI Gemini; Multi-Provider-Rollen gelten für manuelle Untersuchungen. Forschungslabor weiterhin auf kurze, offline ausgeführte Versuche begrenzt. Empfehlung: vor neuen Features einen begleiteten Offline-Alpha-Lauf mit anschließender Auswertung starten; beobachtetes Bewohnerverhalten nicht vorsorglich verändern.
