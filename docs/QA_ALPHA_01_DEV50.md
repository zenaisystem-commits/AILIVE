# DEV50 — Alpha-Abnahme (lokale begleitete Testfreigabe, keine Vollfreigabe)

Basis: ausgeliefertes DEV49-Archiv. Keine neuen Weltmechaniken; 1.488 der 1.496 bisherigen Manifestdateien bytegenau unverändert. Änderungen: Testläufer, zugehöriger Regressionstest, Studio-Versionsbeschriftung und vier Einstiegs-/Statusdokumente.

## Umsetzung
- Alle lokalen QA-Profile erhalten eine explizite Umgebungs-Allowlist und ein temporäres HOME/USERPROFILE. Keine geerbten Provider-Schlüssel, produktiven ALW-Pfade oder NODE_OPTIONS in Testkindprozessen. Keine OS-Sandbox; vertrauenswürdiger Testcode bleibt Voraussetzung. Lokale Forschungs- und Weltordner werden nicht geändert.
- Versionsanzeige und aktueller Projektstatus auf DEV50 aktualisiert. Startanleitung empfiehlt Sicherheitsprüfung und Offline-Echtzeit vor Live-KI.

## Tatsächlicher gemeinsamer Alpha-Lauf
- Separates temporäres Projekt, echtes Studio via Starten.command, Offline, eine Sekunde pro Weltminute. Keine echten Provider-Schlüssel. 6 Bewohner, 30 simulierte Minuten (480–510), Journalversion 286, 8 Beobachtungsstichproben, Spitzen-RSS des Weltprozesses 94.654.464 Byte. Keine protokollierten Warnungen.
- Ein während des Laufs angelegter Beobachtungsauftrag wurde lokal in vier Schritten abgeschlossen; Watchdog und lokaler automatischer Agent waren aktiv. Keine automatische Codeänderung. Geordneter Stopp, verifizierter Abschluss, kanonisches Journal stimmt mit Abschlussversion überein. Sicherung erzeugt, Studio beendet. Keine Simulation läuft weiter.
- Separater realer Webstart: 68/68 lokale öffentliche HTTP-Grenztests bestanden; Download-Test (veröffentlichte Plattform) abgewählt. Abschlussversion und Checkpoint beide 10, Betriebssperre freigegeben.

## Prüfresultate
- FULL-Teilprüfung auf DEV49-Basis während der DEV50-Arbeit: 49 von 78 Schritten bestanden, 664/664 gemeldete Einzeltests; Schritt 50 (Controller: Mehrpersonenziele, Garten und Wahrnehmung) bewusst per SIGTERM unterbrochen, 28 weitere Schritte nicht gestartet. Keine vollständig abgeschlossene Quick- oder FULL-Suite in DEV50. Der bereits laufende FULL-Prozess verwendete noch den vorherigen Testläufer. Dauer ca. 286 s. Studio 120/120, Coding-Agent 69/69, Betriebsintegration 24/24, echter Alpha-Start/Absturz/Wiederanlauf 3/3 sind darin enthalten. Die Zahlen nicht addieren.
- Sicherheitsprofil final: 94/94 (24 Prozessschutz, 14 Wiederherstellung, 42 Provider/Budget, 14 Wissen). Vor der finalen Teständerung 93/93. Neun Testläufer-Tests auf Endstand bestanden. Repräsentativer npm-Weltvertrag unter eingeschränkter Umgebung: 128/128. Packer-Tests: 3/3. Überschneidungen mit der Teilprüfung möglich.
- Python-Backend: 115 bestanden, 69 übersprungen (explizite Live-URL erforderlich); 68 dieser Tests anschließend lokal gegen echten HTTP-Dienst bestanden. Installiert: Python 3.13.5, FastAPI 0.128.2, httpx 0.28.1, python-dotenv 1.2.2, Uvicorn 0.48.0; nicht exakt gepinnte Umgebung.
- Gezielter Python-AST-Scan ohne Befunde, 341 Produktionsdateien ohne Architekturverletzung, 127 Runtime-Module verifiziert. TypeScript --noEmit mit verfügbarer 5.8.3 bestanden; kein Neuaufbau mit gepinnter 5.9.3. Chromium-Desktop/Mobil offline mit simulierten API-Antworten bestanden, kein vollständiger HTTP-Browser-E2E. Keine Abhängigkeitsscan-Zertifizierung.

## Freigabegrenzen und Bedienung
- Für den ersten **begleiteten lokalen Offline-Alpha-Versuch** geeignet (Linux-Testumgebung). Kein unbeaufsichtigter Mehrtage-Freigabenachweis. Keine echte Mac-, Provider-, Docker-, Emergent- oder Stromausfallabnahme. Mehrtägiger kombinierter Lauf, vollständiges FULL/Quick, gepinnte Python-Umgebung, React-Produktionsbuild und Abhängigkeitsscans offen. Keine API-Kosten durch die hier durchgeführten Tests.
- ZIP in neuen Ordner entpacken; alten Spielstand/privates Wissen nicht überschreiben. Starten.command öffnen. Hilfe & Sicherheit → Sicherheitsprüfung. Simulation → Offline starten, Echtzeit wählen. Agent zeigt laufende Aufgaben; Codeübernahme bleibt manuell. Bei Störung Hilfe & Sicherheit nutzen, nicht blind neu starten. Vor Versionswechsel Welt und Wissen separat sichern. Automatische Sicherung ist optional und arbeitet nur bei beendeter Welt.
- Nächste Phase: realer begleiteter Lauf, Beobachtungen sammeln, aus Evidenz priorisieren. Keine weiteren vorsorglichen Weltfeatures.
