# Alpha 0.1 DEV27 – Alpha Release Candidate

Stand: 25. November 2026. Basis DEV26. Ziel: reproduzierbarer gehosteter Start und lokale Abnahme, keine Änderungen an Bewohnern, Weltregeln, Persistenzformat, Mind oder Simulationsruntime.

## Umsetzung

- Optionaler Einzel-Dienst `bash Starten_Web.sh`: FastAPI, vorhandene Browser-Weltansicht und lesende API, ein Worker; Standard 60 Sekunden pro Weltminute, offline, kein separater React-Build. Nur freigegebene statische Verzeichnisse und Dateitypen, keine Testdateien, privaten Pfade oder Traversal. Öffentliches Dokument kanonisch im Observer-Modus mit gleicher Origin. Bestehender getrennter React-Betrieb bleibt erhalten; fehlende Backend-URL wird dort als leerer Wert statt als `undefined` übergeben.
- Live-Provider-Konfiguration vor Prozessstart geprüft: mindestens ein syntaktisch plausibler Schlüssel, Gemini-Tageslimit 1–100, Radium-Budget 0–2 USD. Keine kostenpflichtigen Preflight-Requests. Authentifizierung, Quota und Preis sind damit nicht verifiziert. Offline entfernt die Schlüssel wie zuvor; Radium bleibt Review-only, kein automatisches Patchen.
- Hosting-Anleitung ergänzt: persistenter Projektordner, öffentlicher HTTP-Port, privater Loopback-Port, genau eine Instanz, keine überlappenden Deployments, keine automatische Weltwiederaufnahme nach technischem Fehler, geordneter Abschluss mit bis zu 960 s äußerer Frist. Plattformvorgaben müssen tatsächlich bestätigt werden.
- Paket-Packer erzeugt ein neues SHA-256-Verzeichnis aus den archivierten Bytes (statt eines alten Manifests) und überprüft das fertige ZIP. Beide Startdateien bleiben ausführbar. Keine Weltdaten, Logs, Schlüssel oder lokalen Umgebungsdateien im Release.

## Ausgeführte Abnahme

- Backend 115/115, einschließlich finaler Wiederholung nach verschärfter Pfad-/Query-Validierung, acht neuen Gegenproben für Providerkonfiguration und echten gehosteten Absturz-/Wiederanlauftests.
- Coding-Agent 69/69 (separate Node-Suite, Offline-/Mock-Betrieb).
- HTTP-Grenzen über den tatsächlich laufenden gemeinsamen Dienst 68/68; Deployment-Downloadtest abgewählt (kein veröffentlichter Hoster). 134 produktive Browserdateien einschließlich Observer-Dokument per HTTP erreicht; JavaScript-MIME geprüft. Statische Tests für private Pfade, überlange Dateinamen, doppelte Observer-Parameter und fremde API-URL im Dokument.
- Architektur 317 Produktionsdateien und 29 erlaubte Kanten, Runtime 127 Module, Strategievertrag bestanden. Gezielter Python-AST-Scan ohne Befund, beide Backend-Module vollständig annotiert, Proxy-Verzweigungswert 8. Kein allgemeiner SAST- oder CVE-Nachweis.
- Echtzeitstart mit `Starten_Web.sh` in einer isolierten Kopie, ohne API-Schlüssel: sechs Bewohner, Minute 480 → 482, Version 50, Checkpoint 50, Abschlussgrund OPERATOR_STOP, Abschluss `clean: true`, Beobachtung CLOSED, Agent ENDED/local/0 Requests, Sperre freigegeben. Kein manuelles Vorrücken und keine Beschleunigung. Testdauer zwei simulierte Minuten, nicht ein Dauerlauf; die temporäre Welt wurde danach entfernt. Uvicorn meldete -15 nach sauberem Lifespan-Abschluss.

## Grenzen und offene Freigaben

Chromium-Start versucht; die Administratorrichtlinie blockierte `Page.goto` zur lokalen Adresse mit ERR_BLOCKED_BY_ADMINISTRATOR. Daher kein bestätigtes visuelles Browser-Rendering. HTTP-Dateien und öffentliche Schnittstellen separat geprüft, Browser-Sperre nicht umgangen. React-Produktionsbuild weiterhin offen, für den optionalen Einzel-Dienst jedoch nicht erforderlich. Externe Dependency-CVE-Scans, gepinnte Python-Umgebung, Docker, macOS, echte Gemini-/Radium-Aufrufe und Emergent-Plattformkonfiguration nicht verifiziert. Lokal Node 22.16.0, Python 3.13.5, FastAPI 0.128.2, Uvicorn 0.48.0, httpx 0.28.1. Die DEV25-48h-Prüfung blieb PARTIAL bei 12 simulierten Stunden; hier kein neuer 48h-Nachweis. Kein dauerhaft laufender Prozess und keine reale Nutzerwelt im Release. Das Paket ist ein lokaler Offline-Release-Kandidat, keine öffentliche Produktionsfreigabe.

## Quick-Gesamtsuite

`node tools/test-runner.mjs --profile quick`: PASS, 52/52 Prüfschritte, 528/528 gemeldete Einzeltests, 0 Fehler, 276,637 Sekunden. Die Suite umfasst auch die Gemini-Budget-/Provider-Mock-Tests (19/19). Die Web-Konfiguration wurde zusätzlich durch die separate finale Backend-Suite geprüft. Keine Aussage über die erweiterte Full-Suite oder den mehrtägigen Langlauf.
