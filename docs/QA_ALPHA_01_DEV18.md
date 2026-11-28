# Alpha 0.1 DEV.18 – Betriebsdiagnose und kontrollierte Änderungsvorschläge

Stand: 25.11.2026. Ausgangsbasis: ausgeliefertes DEV.17-ZIP. Weltregeln, Alpha-Profil und kompiliertes Simulationsruntime unverändert.

## Implementiert

- Einziger normaler Einstieg bleibt `Starten.command`. Der unabhängige Wächter bindet den lokalen Browserport; der Weltserver bindet einen separaten dynamischen Loopback-Port. GET-Proxy mit fester Zieladresse, Host-/Origin-Prüfung, keine Weitergabe fremder Authentifizierung oder Cookies, keine Schreibanfragen. Gemini verwendet weiterhin den separaten privaten Mind-Token am internen Weltserver.
- Die geschützte Betriebsprojektion gehört dem Wächter. Letzte Gemini-Budgetwerte werden per IPC übermittelt, ohne Schlüssel oder Prompts. Bei Weltprozess-Abbruch wird der öffentliche Port nicht geschlossen; die lesende Recovery-Ansicht steht unter `/recovery` sowie nach Neuladen der Startseite bereit. Bereits geöffnete Weltansichten zeigen die fehlende Weltverbindung und können Betriebsdaten weiter abrufen. Technischer Abbruch wird nicht als Live-Status dargestellt. Ctrl+C beendet den Wächter; ein ordentlicher, absichtlich beendeter Lauf schließt den Browserzugang wie zuvor. Bei Ausfall des Wächters selbst besteht keine Verfügbarkeitsgarantie.
- Abschlussbericht auch bei fehlendem Beobachtungsordner, sofern Dateisystem beschreibbar. Weder Weltjournal noch Originalprotokolle werden vom Dashboard geschrieben. Die Ansicht projiziert begrenzte Felder, keine Rohprompts, Patches oder Rohlogs.
- Drei vertrauenswürdig vorgegebene synthetische Szenarien: HEARTBEAT_TIMEOUT, NO_SIMULATION_PROGRESS, HEARTBEAT_REGRESSION. Bei freigegebenem Docker-Image werden nach grüner Referenzregression die Szenarien auf Original und Kandidat ausgeführt. Status trennt bereits funktionierenden Schutz, synthetisches Vorher-Fail/Nachher-Pass, fehlgeschlagenen Schutz und unvollständige Prüfung. `incidentReproduced` bleibt ausdrücklich false: keine Rekonstruktion einer konkreten realen Fehlerursache. Keine Modellbefehle und keine zusätzliche LLM-Anfrage. Die Regression umfasst für Launcher/Wächter auch den Gateway-Test.
- Für syntaktisch gültige Änderungsvorschläge speichert der Agent Kandidat, Patch, unveränderten Originaltext und Review-Manifest mit Fingerabdrücken. Der tatsächliche Projektquellcode bleibt unverändert. Diese Artefakte ermöglichen spätere manuell kontrollierte Übernahme/Rücknahme; ein Installationsmechanismus oder automatisches Rollback ist noch nicht implementiert. Testergebnisse sind kein Sicherheitsreview. `releaseApproved` bleibt false.

## Tatsächlich ausgeführte Tests

Node 22.16.0, Linux:

```
node --test --test-concurrency=1 tools/alpha-dashboard-gateway.test.mjs tools/alpha-watchdog.test.mjs tools/alpha-launch.test.mjs tools/alpha-unified-start.test.mjs tools/alpha-operations-view.test.mjs tools/alpha-gemini.test.mjs tools/alpha-observation.test.mjs tools/developer-agent/alpha-patch-verifier.test.mjs tools/developer-agent/alpha-research-agent.test.mjs
```

50/50 PASS, 0 fail/cancel/skip/todo (37,1 s). Gateway-Tests anschließend erneut ausgeführt: 2/2 PASS (einschließlich zusätzlichem Budget-Snapshot-Check; keine Addition zur obigen Testzahl). Reale lokale Start-/Crash-/Wiederaufnahmetests enthalten eine sechs Bewohner umfassende persistente Welt, autonomen Weltfortschritt, absichtlichen SIGKILL, geschützte Diagnosedaten unter unveränderter HTTP-Adresse, Agentenbericht und Wiederaufnahme desselben Weltzustands. Weitere Tests prüfen eingefrorenen Prozess, Beobachtung, Gemini-Modellentscheidung über Mock-Netzwerk und Patch-Prüfpfad mit Mock-Docker.

Alle drei synthetischen Szenarien lokal mit dem Original-Wächter separat ausgeführt: 3/3 PASS. Das ist ein Nachweis der Schutzreaktionen, nicht einer realen Fehlerkorrektur. Vorher-/Nachher-Auswertung durch nachgebildete Docker-Aufrufe geprüft, einschließlich inkonsistenter/unvollständiger Ergebnisse. Kein Docker installiert. Keine tatsächliche Ausführung von KI-generiertem Code in Docker oder auf dem Host.

Architektur: 310 Produktionsdateien, 29 erlaubte Kanten, keine Verletzungen. Runtime-Fingerabdruck: 127 Module OK. Strategie- und Projektvertrag PASS.

## Offene Abnahme und Grenzen

- Playwright/Chromium-Browserabnahme versucht, `net::ERR_BLOCKED_BY_ADMINISTRATOR` bei lokalem HTTP. HTTP-Integration bestanden, tatsächliche Darstellung und Navigation im Browser nicht abgenommen.
- Kein echter Gemini-/Radium-Aufruf, keine echte Docker-Ausführung, keine Mac- oder mehrtägige Dauerabnahme. Vollständige Gesamtsuite und Langzeit-Replay nicht erneut ausgeführt.
- Keine automatische Versionsübernahme, kein automatischer Neustart, kein automatisches Rollback, keine automatische Korrektur der Welt. Reale Fehlerreproduktion benötigt konkrete passende Evidenz und vertrauenswürdige Tests. Synthetische Szenarien sind keine Ursachenbeweise.
- Der Diagnose-Gateway schützt gegen den Ausfall des Weltprozesses, nicht gegen den Ausfall des Wächters, Stromverlust oder Betriebssystemfehler. Bei Ctrl+C kann der Agent noch laufende begrenzte Prüfungen abschließen. Zugangsdaten-Speicherung unverändert freiwillig, lokal und unverschlüsselt mit Dateirechten.
