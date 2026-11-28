# AP06.5 – Handlungskoordination (24.11.2026)

Status PARTIAL: optionaler Host-Pilot; keine Änderung kanonischer Regeln, Standardstart oder historischer Weltformate. `open-coordinated` aktiviert Preflight auf bestehender kanonischer Bausperre und kurzzeitige Zurückstellung freiwilliger Gegenstandswege während frischer, stationärer STUDY-Phasen. Akute Bedürfnisse, Pflege, Ruhe und Wasser bleiben unverändert. Keine allgemeine neue Prioritätsordnung.

## Verifikation
Node v22.16.0, 51/51 gezielte Tests; QUICK 436/436 gemeldete Tests, 40/40 Schritte PASS; 7 Architektur-/Runtime-Gates PASS. 284 produktive Quellen, 127 Runtime-Module. TypeScript und dist unverändert, kein neuer TS-Build. Smoke zur lesenden Audit-Schnittstelle PASS. Alle vier neuen 1440-Minuten-Läufe inklusive striktem SQLite-Replay/Kaltstart PASS. Seed 17 Referenzhash identisch AP06.4. Seed 41/73 Referenz aus AP06.4. Keine manuellen Aktionen, autoDevelopment/Governance aus, V4/Praxis V2. Kein freies Experiment abgeschlossen.

| Seed | STUDY bestätigt vorher/nachher | STUDY gescheitert vorher/nachher | TRAVEL Personenminuten vorher/nachher | Journal Pilot |
|---|---|---|---|---|
|17|2/2|5/1|5330/5581|9623|
|41|1/4|8/2|5094/5196|9299|
|73|3/5|7/0|5708/5752|9954|
|Summe|6/11|20/3|16132/16529|28876|

Terminale STUDY-Quote 6/26 = 23.1% zu 11/14 = 78.6%; offene Absichten am Fensterende nicht als Abschluss oder Fehler gezählt (Seed 73 ein STUDY noch offen). Keine Garantie für andere Seeds. Mehr Abschlüsse trotz weniger terminaler Versuche. TRAVEL 62.24% zu 63.77%; keine Verbesserung der Wegeökonomie. Alle drei verbleibenden Fehler STUDY_INTERRUPTED. Keine weiteren kanonischen Ablehnungen oder Anreiseabbrüche in diesen Pilotfenstern.

## Bewegungsdiagnostik
Eine Referenzunterbrechung Nora ist per Route seq 2410 dem freiwilligen Haushaltsgegenstandsdispatcher zugeordnet. Im Pilot Seed 17 38 derartige Anfragen, 761 MOVED-Schritte; in Seeds 41/73 33/48 Anfragen und 620/729 Schritte. MOVED enthält nicht ARRIVED und ist nicht mit Personenminuten gleichzusetzen. Bewegungs-Audit V1 erfasst nur ausgewählte lokale Routenevents, nicht alle Wegauslöser. Alle drei verbleibenden STUDY-Abbrüche ohne zuordenbare Route. Quellcode zeigt separaten `nextLocalSense` / `LocalPerceptionEvaluatedV2` APPROACH-Pfad, dessen busy-Prüfung keine aktive STUDY-Prüfung enthält. Dieser Pfad fehlt in Audit V1; mögliche Ursache, noch nicht kausal nachgewiesen. Keine privaten Wahrnehmungsdaten ungefiltert exportieren. Nächster Schritt: vertrauenswürdige minimierte Projektion dieser Route, kausale Gegenproben; anschließend versionierte Koordination. Nutzen von Seifen-/Kerzentransporten und wiederkehrenden Ruhe-/Sozialwegen prüfen, nicht pauschal löschen.

Seed17-A/B wurde vor Umstellung des Audit-Lesewegs auf den bestehenden vertrauenswürdigen Adapter gestartet; dieselben Ereignistypen und dieselbe Auswertungsfunktion. Seeds41/73 und Smoke prüfen den endgültigen Adapter. Kein neuer SQL-Zugriff außerhalb des Persistence-Adapters im Release. FULL, 72h pro Seed, Mac und freier Praxis-/Kompetenzkreislauf bleiben offen. Keine automatische Aktivierung.
