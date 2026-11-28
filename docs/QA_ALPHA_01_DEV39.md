# DEV39 – Journal-Labor / Grundlagen belegbarer Ursachenforschung

Basis: frisch entpacktes DEV38b. Neue lokale Projektion aus der kanonischen SQLite-Ereignistabelle. Keine Änderung am Simulationskern.

## Umsetzung
- Agenten-Leitstelle → Journal-Labor: explizite Abfrage nach Journalversion, bis zu 100 Ereignisse, weiterblättern. Sequenz, Weltminute, Typ, Akteur, betroffene IDs, Ereignis-ID, Causation-ID und Datensatz-SHA-256. Keine freien SQL-Anweisungen, Pfade oder Rohpayloads. Sichtbar sind auch ausgewählte interne Metadaten; nur im authentifizierten lokalen Studio.
- Aktionsketten über identische Ausführungs-ID (Start, Abschluss, dokumentierter Fehlercode, fehlender Gegenpart, widersprüchliche Belege). Intent-Traces aus CognitionIntentChangedV1 inklusive Stage, Reason und expliziter Evidenzversion; Typ des referenzierten Ereignisses nur bei Vorliegen im Fenster. Gleiche Causation-ID ist eine dokumentierte Gruppierung, kein Kausalnachweis. Kein Nachweis subjektiver Motive oder erfolgreicher Intervention.
- Fester Pfad zur aktuellen Alpha-Welt, Profil- und Welt-ID-Prüfung, Datei-/Symlink-/Hardlink-Prüfung, Betriebssperre, SQLite immutable/readOnly und query_only; nichtleeres WAL und Rollback-Journal werden verweigert, leeres WAL und reguläre SHM werden nicht verändert. Maximal 128 KiB je Ereignis. Lücken und inkonsistente Daten werden verweigert. Neuer enger SQLite-Zugriff bewusst in Architekturmanifest und Code-Ceiling eingetragen, keine weitere Modulfreigabe.
- Keine externe KI, kein automatischer Weltzugriff, keine automatische Zuordnung historischer Laufberichte zur aktuellen Datenbank. Die historische Welt-ID ist nicht generationsspezifisch. Keine neue persistente Belegablage und noch keine automatische Einbindung in Arbeitspläne.

## Abnahme
- `node --test tools/studio/*.test.mjs tools/developer-agent/alpha-research-agent.test.mjs tools/alpha-observation.test.mjs tools/check-architecture.test.mjs`: 102/102 bestanden, 0 fehlgeschlagen, 0 übersprungen, 9,42 s. Fünf neue Journaltests, erweiterter echter Studio-Integrationstest: Journalzugriff während aktiver Welt verweigert; nach Stopp Journalstand entspricht Abschlussbericht, DB-Hash unverändert. Aktionsverknüpfung und Fehlercode mit synthetischen Ereignissen geprüft.
- Zusätzliche Abfrage eines älteren echten Alpha-Spielstands: 88 Ereignisse, 12 Intent-Einträge; sämtliche vorhandenen Dateien im Spielstandordner bytegenau unverändert. 
- Architekturprüfung und Runtime-Fingerprint bestanden (332 Produktionsdateien, 29 erlaubte Abhängigkeitskanten, 127 Runtime-Module).

## Grenzen
- Strukturelle Prüfung des Fensters und Hash pro Datensatz, keine vollständige Replay-/Checkpoint-Signaturprüfung. Kein unabhängiger OS-Sandbox-Nachweis, Betriebssperre gilt für vertragskonforme Prozesse. Aktuell nur offline; keine laufende Welt, keine freien Datenbankabfragen. Große Einzelevents werden verweigert. Keine wissenschaftlich bestätigten Ursachen, kein automatisches Experiment, keine neue Modellorchestrierung. Browserdarstellung, echte Provider, Docker, vollständige Quick-Suite und Langzeittest wurden nicht durchgeführt.
