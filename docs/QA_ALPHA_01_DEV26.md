# Alpha 0.1 DEV26 – Hosted Alpha

Stand: 25. November 2026. Basis: DEV25. Ziel: gemeinsame Betriebsarchitektur für lokalen und gehosteten Alpha-Lauf. Simulationskern bleibt DEV22; keinerlei Änderung an Bewohnern, Weltregeln, Simulationsquelltext, Runtime-Build, Persistenzformat oder Seed. Keine echte Welt im Release-Paket.

## Umsetzung

- FastAPI-Lifespan besitzt einen eigenen Node-Supervisor (`tools/alpha-hosted.mjs`) in einer dedizierten POSIX-Prozessgruppe. Gemeinsame Betriebssperre, Architektur-/Runtime-/Strategie-Preflight, Watchdog, Beobachtung, Coding-Agent, Abschlussberichte. Standardtakt wie lokal 60.000 ms. Keine automatische Wiederaufnahme nach technischem Abbruch; manuell gestarteter neuer Lauf nutzt den gespeicherten Spielstand.
- Gateway bindet vor der Freigabe an einen festen privaten Loopback-Port. Eine private Pipe bestätigt den Start des eigenen Supervisors. Ein zufälliger Bridge-Token pro Start wird ausschließlich im HTTP-Client und Gateway verwendet; er ist kein Operator-Token. Nur vier exakte Lese-Routen, keine Besucher-Credentials an den internen Weltserver, keine Operator-Routen oder Schreiboperationen selbst mit Bridge-Token. Bestehender FastAPI-Filter, Rate-Limit und Antwortprüfung bleiben erhalten. Ein belegter Port bricht den Start ab; kein Zugriff auf fremde Prozesse. Sperre erst nach Abschluss oder vor Weltstart freigeben, bei unklarem harten Supervisor-Abbruch konservativ beibehalten.
- Python signalisiert den eigenen Supervisor, mit maximal 960 s äußerer Frist. Nur im Fehlerfall/bei Fristüberschreitung darf die eigens beim Start erzeugte Prozessgruppe beendet werden, niemals per Prozessname oder global. Bei Tod nur des HTTP-Elternprozesses erkennt Node den PPID-Wechsel und initiiert einen geordneten Stopp. Der Grund steht im Hostlog; der Watchdog verwendet die bestehende Signalabschlusssemantik `OPERATOR_STOP`. Kein Schutz gegen vollständigen Hostausfall, SIGKILL des gesamten Containers oder Dateisystemverlust.
- Standard offline, auch bei vorhandenen API-Schlüsseln. `ALW_HOSTED_PROVIDER_MODE=live` muss explizit gesetzt werden; nur dann dürfen ausgewählte Provider-Variablen weitergegeben werden. Keine lokalen gespeicherten Schlüssel, Docker-Ausführung oder automatische Patches im gehosteten Betrieb. Vorabprüfungen erhalten keine Provider-Schlüssel. Die Betriebsgrenzen und Deployment-Voraussetzungen stehen in README_ALPHA.md.
- Neue gehostete Integration, aktualisierte Hosttests sowie Bridge-Gegenproben. Gateway-Regression zusätzlich im Quick-Profil. Versionsanzeige DEV26.

## Ausgeführte Abnahme

| Prüfung | Ergebnis |
|---|---|
| Python: Host, öffentlicher Proxy, echter gehosteter Lebenszyklus | 107/107 bestanden |
| Node: Gateway, Watchdog, Hardening, gemeinsamer Start, Coding-Agent | 89/89 bestanden |
| Lokaler Live-HTTP-Test über echten FastAPI-/Node-Stack | 68/68 bestanden; Download-Test abgewählt |
| Architektur | 317 Produktionsdateien, 29 erlaubte Abhängigkeitskanten, keine Verletzung |
| Runtime-Fingerabdruck | 127 Module verifiziert |
| Strategie- und Projektvertrag | bestanden |
| Gezielter Python-AST-Scan | 25 Dateien, keine Treffer; beide Backend-Kernmodule vollständig annotiert, Proxy-Verzweigungswert 8 |

Echter isolierter Lauf: Start Minute 480 mit sechs Bewohnern, Fortschritt Minute 481, Weltprozess per SIGKILL beendet. Watchdog meldete `CHILD_EXIT_ERROR`, Agent speicherte einen lokalen Vorfall; keine API-Anfrage und kein automatischer Neustart. Öffentliche API meldete 503, paralleler Start gesperrt. Manuelle Wiederaufnahme Minute 481, geordneter Abschluss Minute 482, Journal- und Checkpoint-Version 50. Weitere Gegenproben: belegter privater Port blockiert den Start und gibt die Betriebssperre frei; hart beendeter HTTP-Elternprozess löst einen geordneten Weltstopp aus. Ein früher Test scheiterte an der Erwartung von Exit 0 bei Uvicorn-SIGTERM (installierte Version beendet nach sauberem Lifespan mit -15). Die Abnahme prüft den echten Weltabschluss statt allein den HTTP-Prozesscode. Ein weiterer Test deckte eine Aufräumrace bei Portkollision auf; die Ready-Pipe wird nun erst nach dem Aufräumen geschlossen. Beide Fälle nach Korrektur bestanden.

Lokal genutzte Umgebung: Node 22.16.0, Python 3.13, FastAPI 0.128.2, Uvicorn 0.48.0, httpx 0.28.1. Nicht exakt die gepinnten Python-Versionen des Pakets. Keine externe Verbindung zu Emergent. Tests wurden in isolierten Kopien mit beschleunigtem Takt durchgeführt.

## Offen / Grenzen

- DEV26 ist ein lokal geprüfter Hosting-Kandidat, kein bereits veröffentlichtes Emergent-Deployment. Ein Worker/eine Instanz, persistentes Volume, private interne Ports, ausreichend Start-/Stop-Fristen und externe Restart-Policy sind beim Hosting zwingend zu prüfen. Operator-Diagnose bleibt auf dem Server, nicht öffentlich im Browser. Kein Nachweis einer echten PID-1-Containerumgebung.
- Keine echten Gemini-/Radium-Anfragen, kein Docker-/macOS-Test, keine Prüfung externer Abhängigkeits-CVEs, kein React-Produktionsbuild und kein erneuter proprietärer Emergent-Score. Live-Provider-Freigabe noch ausstehend.
- Quick-Gesamtsuite (DEV24 519/519) nicht erneut komplett ausgeführt; DEV26 prüft die veränderten Bereiche. 48h-Simulationsprüfung von DEV25 weiterhin PARTIAL (12 simulierte Stunden). Kein mehrtägiger freier Dauerlauf nachgewiesen. Nächste sinnvolle Abnahme: echter Hosting-Start mit persistenter Welt und anschließend beobachteter Alpha-Lauf.
