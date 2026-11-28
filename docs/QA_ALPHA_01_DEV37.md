# DEV37 – Live Intelligence / Live-Evidenz

Basis: frisch entpacktes DEV36-Release.

## Änderungen
- `tools/studio/live-evidence.mjs`: unabhängige asynchrone, inkrementelle Leseschicht für die vom Watchdog referenzierte Beobachtung. Keine Welt-Datenbank, keine Schreibzugriffe, keine Provider. Höchstens 256 KiB pro Leseaufruf, eine parallele Verarbeitung, vier zwischengespeicherte Läufe, jeweils 48 Stichproben und 48 Warnungen. Ausgabe enthält die letzte Stichprobe, wiederholte Lebenssignale, Warnungen (letzte 20) und bis zu 24 deduplizierte Intent-Referenzen im Fenster. Fehlende Werte bleiben unbekannt.
- Prüft Sequenzsprünge, ungültige Datensätze, Rückschritte, fehlenden Abschluss und unvollständige Dateiende. Teilzeilen werden bis zur Fertigstellung erneut gelesen; Rotation erfolgt erst nach vollständigem Lesen der vorherigen Datei. Keine Symlinks oder mehrfach verlinkten Dateien, keine fremden Beobachtungsordner. Pfade werden nicht in die API-Ausgabe übernommen.
- `menu-server.mjs`: geschützter lokaler GET-Endpunkt und drei Sekunden Hintergrundintervall für den zuletzt aus dem Studio gestarteten Alpha-Lauf (Watchdog-Verzeichnis aus Startmeldung); UI-Aktualisierung im Auswertungsbereich.
- `menu.html`, `menu.js`: Anzeige mit Bewohnerwerten, Vorräten, Quellenreferenzen und manuell übernehmbaren Beobachtungsentwürfen; kein automatischer Forschungsauftrag.
- `test-runner.mjs`: neuer Live-Evidenz-Prüfschritt im Quick-Profil mit TAP-Erfolgskontrolle.

## Ausgeführte Prüfungen
- `node --test tools/studio/*.test.mjs tools/developer-agent/alpha-research-agent.test.mjs tools/alpha-observation.test.mjs`: 72/72 bestanden, 0 Fehler. Sieben neue Live-Evidenz-Tests; realer Alpha-Start mit sechs Bewohnern, Stichproben während des Betriebs, sauberer Abschluss mit gleicher Weltminute, Journalversion und Stichprobenanzahl wie im Laufbericht. Hintergrundleser mit simuliertem Startprozess separat geprüft.
- `node --check tools/studio/menu.js`: bestanden.
- `node tools/check-architecture.mjs`: 329 Produktionsdateien, 29 zulässige Abhängigkeitskanten, keine Grenzverletzungen.
- `node tools/check-runtime-build.mjs`: 127 Module bestätigt.
- Vergleich sämtlicher ausgelieferter Dateien in `simulation`, `mind`, `memory`, `render`, `dashboard`, `web-preview` gegen DEV36: keine Abweichung.
- Offizieller Release-Packer mit sechs Release-Gates und vollständiger Archiv-Prüfsummenverifikation.

## Grenzen und Entscheidungen
- Kein kanonischer Journal-Lesedienst, keine Kausaldiagnostik, keine LLM-Aufrufe. Wiederholte Stichproben sind keine Aussage über Dauer oder Ursache. Fehlerhafte Beobachtungsdaten bleiben als Teilbefund erkennbar.
- Der Projektion-Cursor lebt im Arbeitsspeicher. Nach einem Studio-Neustart oder Cache-Verdrängung wird beim Öffnen des jeweiligen Laufes aus den Originaldateien schrittweise neu gelesen. Lange historische Läufe brauchen entsprechend länger; keine garantierte Echtzeit-Aufholzeit. Keine zusätzliche persistente Projektion. Ein aus CLI/Hosting gestarteter Lauf wird nur bei Auswahl im Studio gelesen; die Hintergrundverfolgung ist zunächst auf den zuletzt aus dem Studio gestarteten Lauf begrenzt und endet beim Schließen des Studios. Ein neuer Lauf muss in der Laufübersicht ggf. manuell ausgewählt werden.
- Append-only-Quelle vorausgesetzt: bereits gelesene Teile werden nicht erneut auf nachträgliche Veränderungen geprüft. Kein kryptografischer Nachweis oder OS-Sandbox; lokale gleichzeitige Manipulation durch denselben OS-Nutzer ist nicht als Angriffsmodell abgesichert. Statusdatei eines abgestürzten Prozesses kann veraltet sein. Die Anzeige des Beobachtungsendes ersetzt nicht die Abschlussverifikation.
- Forschungsakte verknüpft den Lauf; genaue Stichprobenreferenzen stehen im Reproduktionstext, nicht als validierte separate Journalreferenzen. Keine automatische Aufgabenanlage oder Patch-Übernahme.
- Keine visuelle Browser-Abnahme, vollständige Quick-/Langlauf-Suite, echte Provider oder Docker ausgeführt. Automatischer Coding-Agent, Watchdog, Launcher, Simulationskern und öffentliche Schnittstellen unverändert. DEV38 bleibt Agenten-Leitstelle.
