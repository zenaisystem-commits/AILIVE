# Mac-Erststart mit laufender Fehlerdiagnose – 20. November 2026

## Was hier wirklich läuft

`Starten.command` startet **dieselbe** laufende AI-Living-World-Simulation, die auch die P07-Tests verwenden (kein Video, keine Demo-Animation). Dazu gehören SQLite-WorldStore, automatische Minutentakte und NPC-Regeln, navigierende Bewohner, Versorgung, freiwillige Aufgaben, Bauvorhaben und Marktlogik. Bei Bedarf ist der externe Mind-Adapter anschließbar; ohne Schlüssel arbeitet die bestehende Offline-Entscheidungsschicht. Der Browser rendert den aktuellen kanonischen Zustand.

### Erster Start in drei Schritten

1. Das ZIP vollständig entpacken (nicht aus dem ZIP heraus starten). Auf dem Mac **Node.js mindestens 22.13** installieren, danach Terminal neu öffnen. Im Terminal `node -v` prüfen.
2. `Starten.command` im Finder doppelklicken. Falls macOS den Start einmalig verhindert, Rechtsklick → Öffnen. Alternativ im Terminal innerhalb des entpackten Ordners `./Starten.command` eingeben. Nur wenn am Standardort noch **keine** `simulation/data/world.sqlite` existiert und `ALW_WORLD_DB` nicht gesetzt ist, legt dieser bewusste Erststart eine neue P07-Welt an. Ansonsten wird **genau dieser** Spielstand geöffnet; es gibt weder Reset noch Migration.
3. Browser öffnet sich unter <http://127.0.0.1:4242> automatisch. Zum Beobachten ist kein Login nötig. Für Pause, 1×/2×/4× und +1 Minute im Browser „Operator“ öffnen und dort den **nur im Terminal angezeigten** Token eintragen. Das Terminal für die Dauer der Simulation geöffnet lassen. Mit **Strg+C** im Terminal sauber beenden. Für eine neue Sitzung `Starten.command` erneut öffnen.

Bei abweichendem Browserport steht die tatsächliche lokale URL im Terminal. Bei einem vorhandenen eigenen Spielstand `ALW_WORLD_DB=/absoluter/pfad/zur/world.sqlite ./Starten.command` verwenden; bei einem unbekannten/alten Format wird der Start bewusst verweigert, statt die Datei automatisch zu konvertieren.

**Bestehende Welt sichern:** Bei gestopptem Prozess `simulation/data/world.sqlite` als Kopie außerhalb des Projektverzeichnisses sichern. Nicht während des Schreibbetriebs einfach einzelne SQLite-Dateien herauskopieren. `P07_Prueflauf.command` und `Bau_Prueflauf.command` erzeugen ausdrücklich **temporäre** Testwelten und ersetzen kein echtes Spiel.

## Laufende Diagnose

Jede Launcher-Sitzung erzeugt im entpackten Projektordner `logs/session-<Zeit>-<Prozess>.jsonl` eine eigene Datei (lokal, eingeschränkte Dateirechte). Den aktuellen vollständigen Dateipfad findest du im Terminal hinter **Diagnose-Log**. Mit `Diagnose_Anzeigen.command` lassen sich die jüngsten Einträge zeigen und auf dem Mac die Datei im TextEdit öffnen.

Das Protokoll dokumentiert Startmodus, Port, bestätigte Simulationsminute und Weltversion, Weltbewohnerzahl, CPU-nahe Speichernutzung (RSS), Uhrstatus inklusive Taktfehler, Bausituation, Lager und Marktpersonal sowie für die Diagnose relevante **öffentliche** Journalereignisse. Änderungen am Bau/Markt oder bestätigte Verkäufe erscheinen als eigene Einträge; Warnungen, Laufzeitfehler und reguläres Beenden ebenfalls. Automatische Stichproben kommen standardmäßig alle **20 realen Sekunden**, zusätzlich einmal beim Start und beim Stop. Bei drei Stichproben ohne Simulationsfortschritt trotz laufender Uhr entsteht `NO_SIMULATION_PROGRESS`. Wenn die gemessene Rate bei laufender Uhr dreimal hintereinander unter 60 % des eingestellten Tempos liegt, entsteht `SIMULATION_SLOW` (Hinweis, kein bestätigter Defekt). Pro `SAMPLE` wird `simMinutesPerSecond` ausgegeben. Zum schnelleren Beobachten `ALW_LOG_INTERVAL_SEC=5 ./Starten.command` nutzen (zulässig 5–300 Sekunden). Eine einzelne Datei ist auf ungefähr **3 MB** begrenzt, danach wird `LOG_SIZE_LIMIT` geschrieben; die Simulation läuft weiter.

Die Datei wird absichtlich **nicht** mit kompletten HTTP-Anfragen, Prompttexten, privaten Erinnerungen oder dem Operator-Token gefüllt. Bekannte API-Schlüssel und Token werden aus erfassten Fehlermeldungen herausgefiltert. Dennoch vor dem Weitergeben eines Fehlerberichts Pfade und andere personenbezogene Angaben prüfen.

### Fehler lesen

- `START_FAILED`: Node-Version, Build-Fingerprint, Port oder Datenbank-Weltkennung/Schreibsperre überprüfen. Die konkrete Ursache steht im dazugehörigen `ERROR`.
- `ERROR` mit `Clock paused` bzw. ein `SAMPLE` mit `clock.error`: Der automatische Minutentakt wurde wegen eines Fehlers angehalten; der Spielstand wird nicht eigenmächtig neu angelegt.
- `NO_SIMULATION_PROGRESS`: Uhr meldete „läuft“, aber mehrere aufeinanderfolgende Proben haben dieselbe Simulationsminute gesehen. Kann auf blockierten Event-Loop oder ungewöhnlich langsame Tickverarbeitung hinweisen, ist alleine keine Ursachenbestätigung.
- `SIMULATION_SLOW`: Das gewünschte Tempo wurde in mehreren Messungen deutlich verfehlt. Besonders bei wachsendem Ereignisjournal wichtig; die Uhr muss dafür weiterhin laufen.
- `EVENT_FEED_TRUNCATED`: In einem Diagnoseintervall entstanden mehr öffentliche Ereignisse, als die begrenzte Stichprobe lesen durfte. Die Weltjournal-Daten bleiben vollständig; es fehlen nur einzelne **Logeinträge**.
- `MARKET_SALES_CHANGED` und `PUBLIC_EVENT/MarketSaleCompletedV1`: Hilfreich für die noch offene natürliche Kaufszene. Ein vollständiger Neustart-und-Replay-Nachweis entsteht nicht durch das Live-Log allein.

## Unterschied zu Tests und ehrliche Grenze

Der lokale Browser-/Mac-Lauf prüft zusätzliche reale Bedingungen: Node/macOS, Dateirechte, laufenden Webserver, Browser-Rendering, Bedienung, zeitliche Nebenläufigkeit, echte Bewegungen und dauerhafte SQLite-Sitzungen. Reine Tests können Wege, Geld und Replays schneller und deterministischer nachweisen; sie testen nicht automatisch dein Browserfenster oder einen späteren Langlauf mit deiner individuellen Nutzung.

**Hier in der Linux-Prüfumgebung tatsächlich geprüft:** Entpackter Ein-Klick-Starter, Anlage einer P07-Welt, real laufende Zeit, Auslieferung von Dashboard und JavaScript, sauberes Beenden, getrennte Diagnose-Logs und Wiederaufnahme derselben SQLite-Datei. **Nicht direkt geprüft:** Finder-Doppelklick, Chrome/Safari-Rendering oder die reale Geschwindigkeit deines Macs. Offene Markt-Abnahme: autonomer Verkauf mit SQLite-Kaltstart und vollständigem Journal-Replay im regulären mehrtägigen Haushalt.
