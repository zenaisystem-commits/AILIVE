# Alpha 0.1 DEV24 – Quality & Runtime QA

Stand: 25. November 2026. Basis: DEV23-Archiv (1509 verifizierte SHA-256-Dateiprüfsummen). DEV24 ist ein Qualitätspaket; der Welt-/Simulationskern und die internen Weltversionen bleiben DEV22. Keine Migration, keine Änderung an Bewohnern, Weltregeln, Providerkonfiguration oder automatischer Codefreigabe.

## Befunde und Änderungen

- Erster Durchlauf: 103 lokale Python-Tests bestanden, ein Host-Test scheiterte (Child beendet durch SIGINT, bevor die Fake-Launcher-Bereitschaft tatsächlich hergestellt war). Testfixture installiert nun zuerst die Signalbehandlung und veröffentlicht das Bereitschaftsartefakt atomar. Der Produktions-Host bleibt unverändert.
- Erster Quick-Durchlauf: 30 Prüfschritte bestanden, Watchdog-Test `responsive child without simulation progress` fehlgeschlagen (childCode null statt 0). Watchdog-Stoppfrist zuvor vor synchronem Protokollieren/fsync gesetzt. Frist beginnt nun erst nach Absenden des Stoppsignals, auch beim Operator-Stopp. Testfixture installiert Signalhandler vor dem ersten Heartbeat; ausschließlich die Test-Kill-Grace von 100 ms auf 1000 ms erhöht. Produktions-Timeoutwerte bleiben unverändert. Ein weiterer Lauf der Watchdog-Suite war erfolgreich.
- Neu: `python tools/scan_web_quality.py` (offline, gezielte AST-Regeln; keine allgemeine SAST-Zertifizierung). Prüft direkte exec/eval-Aufrufe, explizite shell=True-Aufrufe und problematische Identitätsvergleiche mit Literalwerten. Erfasst Annotationen der produktiven Python-Backendmodule und eigene Proxy-Komplexität. Kein Vendor-Score.
- Download-Teststandard und Versionsdokumentation auf DEV24 aktualisiert. Der öffentliche Download muss auf der tatsächlichen Hosting-Plattform separat bereitgestellt werden.

## Ausgeführte Prüfungen

Umgebung: Linux, Node 22.16.0, Python 3.13.5, FastAPI 0.128.2, httpx 0.28.1, TypeScript 5.8.3.

| Prüfung | Ergebnis |
|---|---|
| Python-AST (24 Dateien) | 0 Treffer der oben genannten Regeln; 19/19 Parameter und 15/15 Rückgaben der beiden Backendmodule annotiert; Proxy-Verzweigungswert 8 |
| Frontend JS/JSX-Syntax mit TypeScript-Parser | 96 Dateien, 0 Syntaxdiagnosen; kein Bundling/ESLint |
| `tsc --project simulation/tsconfig.json --noEmit` | bestanden |
| Python-Backend mit pytest-cov (erneut) | 104 bestanden, 69 ohne Live-URL übersprungen, 92 % Statement-Abdeckung beider Kernmodule (167/181) |
| Lokale HTTP-Integration: uvicorn + echter Node-Beobachtungsprozess in temporärer Projektkopie | 68 bestanden, 1 Download-Test abgewählt. Sechs Bewohner, öffentliche Schreibversuche abgelehnt. Uvicorn meldete vollständigen Application Shutdown; SIGTERM-Exit des Uvicorn-Prozesses (-15). |
| Toast-Store | 2 bestanden |
| Watchdog separat (erneut) | 9 bestanden |
| Coding-Agent (`node --test --test-concurrency=1 tools/developer-agent/*.test.mjs`) | 69 bestanden |
| Dashboard-Gateway, Life-Assessment, Settings, Operations, Release Manager, Unified Start | 22 bestanden; realer lokaler Start und Resume mit Agent, Test-Freigabe/Rollback, Docker nur gemockt |
| Architektur-/Dispatcher-/Authority-/Decision-/Operational-Gates | bestanden |
| Runtime-Fingerprint | 127 Module verifiziert |
| Vollständiges Quick-Profil (erneut) | PASS: 50/50 Schritte, 519/519 gemeldete Tests, 271,3 s |

Der Quick-Lauf enthält u.a. echten Alpha-Start, Crash, Wiederanlauf, Journalprüfung, Backup-Restore, autonomen Beobachtungslauf, Watchdog-Freeze, Bewohnerziele, Garten und Domänengrenzen. Der zusätzliche Unified-Start-Test prüft den gemeinsamen Einstieg mit lokalem Agenten und Patch-Freigabe/Rollback. Testzahlen verschiedener Läufe sind nicht als disjunkte Tests zu summieren.

## Offene Gates und Freigabestatus

Lokaler Offline-Alpha-Test ist freigegeben; keine öffentliche Produktionsfreigabe. Die tatsächliche Emergent-Umgebung c82163c3-d764-46dc-8d0a-ae0dbe28b5b6 war nicht verbunden; kein neuer proprietärer Quality-Score. Versuchte Installation von Bandit/Ruff/pip-audit war nicht möglich; npm-Registry nicht auflösbar. Kein aktueller CVE-/Dependency-Audit, kein React-Produktionsbuild, keine Browser-Mount-Abnahme, keine öffentliche Live-URL/Download-Abnahme. Die installierte FastAPI-Version weicht von requirements.txt ab. Kein Full-/Langlaufprofil, keine reale Gemini-/Radium-/Docker-/Mac-Abnahme. Der tatsächliche unbegrenzte Alpha-Beobachtungslauf ist der nächste eigenständige Schritt, nicht Teil dieses Berichts. Der Originalspielstand wurde nicht verwendet. Die vorhandene Simulation und ihr Fingerprint bleiben byte-identisch.

Wiederholung: `python tools/scan_web_quality.py`, `node tools/test-runner.mjs --profile quick`, `python -m pytest -q web-preview/backend/tests` (Live-Tests nur mit expliziter URL), `node --test web-preview/frontend/src/hooks/toast-store.node-test.mjs`, `node --test --test-concurrency=1 tools/developer-agent/*.test.mjs`.
