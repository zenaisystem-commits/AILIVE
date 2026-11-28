# AP06.5b – Bewegungsökonomie und freie Praxis (24.11.2026)

Status PARTIAL. Optionaler Host-Pilot `open-purpose`; kanonische Domänen, TypeScript, Runtime, Standardstart und bestehende Weltformate unverändert. Keine neue Engine, kein zweites Inventar. Neue spekulative Seifen-/Kerzenausleihen aus `dispatchProperty` werden nicht mehr angestoßen, da ihre Nutzung in den aktuellen Fachdomänen nicht modelliert ist. Physische Rückgabe vorhandener Leihgegenstände, tatsächliche Werkstattlogistik, Wasser- und Grundversorgung bleiben möglich. Keine Aussage, dass Bedarfspflege grundsätzlich ohne Seife stattfinden soll: eine zukünftige fachliche Nutzung muss separat modelliert werden.

## Abnahme und Befunde
Vier neue 1440-Minuten-Welten, Seed 17 Referenz (open-coordinated), Seeds 17/41/73 Pilot (open-purpose), alle striktes Replay und SQLite-Kaltstart PASS. Referenzhash, Outcomes und Zeitbudget exakt gleich AP06.5 Seed 17. Gegenüber historischen Referenzberichten Seed 41/73 sind die gleichen Ausgangszustände und Konfigurationen bis auf den Pilot-Schalter bestätigt; das Bewegungsaudit V1 dieser Referenzen kennt soziale Annäherungen nicht, daher Schrittzuordnung nicht unmittelbar mit V2 vergleichen.

| Seed | TRAVEL alt/neu | STUDY bestätigt alt/neu | STUDY gescheitert alt/neu | Gegenstandswege alt/neu | Praxis alt/neu |
|---|---:|---:|---:|---:|---:|
|17|5581/5648|2/4|1/1|38/0|0/2|
|41|5196/5407|4/4|2/1|33/0|0/2|
|73|5752/6069|5/4|0/1|48/0|0/2|
|Summe|16529/17124|11/12|3/3|119/0|0/6|

25.920 Personenminuten je Arm. TRAVEL 63,77% → 66,06% (+595 Personenminuten); keine Verbesserung der gesamten Bewegungsökonomie. Geschützte Nachtruhe 4848 → 4019 Personenminuten; Tageserholung 73 → 183. Unbekannter Leerlauf 2040 → 2241, nicht automatisch Freizeit. Wiederholte autonome Ruheaufträge innerhalb 60 Minuten desselben Bewohners 37 → 58; kein Beweis für unnötige Wege im Einzelfall. Grundversorgung bleibt regelkonform im verifizierten Journal; stündliche Hungerstichproben maximal 85 in allen vier Läufen, Endvorrat Brot/Äpfel vorhanden. Keine hinreichende Aussage zur langfristigen Versorgungsgesundheit.

## Freier Lernkreislauf
Alle drei Pilotwelten: Nora entdeckt die Werkbank ohne Teststeuerung, untersucht sie, produziert zwei Kerzensets am bestehenden Hausarbeitsplatz ohne Bauauftrag. Der erste Versuch benötigt 6, der zweite 5 bestätigte Arbeitsminuten; Materialmenge und Rezept unverändert. Beide Receipts je Welt verweisen auf dieselbe eigene strukturierte Beobachtung; jeweils eine frühere eigene Entdeckung mit Landmark-Beleg im exportierten Gedächtnis. Keine künstlich eingefügte Erinnerung, kein manuell gestarteter Intent. Kein Beweis für allgemeine Interessenvielfalt, da alle drei Seeds dieselbe Person und dasselbe Rezept hervorbringen. Arbeitsminuten sind nicht die gesamte Zeit von Jobstart bis Abschluss. Vollständige Rücklieferung jedes Produkts im freien Bericht nicht separat ausgewiesen. Kontrollierte Rücklieferung wurde in AP06.2 belegt.

| Seed | Entdeckung | STUDY | 1. Abschluss (6min) | 2. Abschluss (5min) |
|---|---:|---:|---:|---:|
|17|724|728|1263|1664|
|41|757|761|1355|1648|
|73|713|717|1232|1527|

## Soziale Wegursache
Minimierte APPROACH-Projektion aus `LocalPerceptionEvaluatedV2` im vertrauenswürdigen Adapter; private Sichtlisten und Stimmungen werden nicht ausgegeben. Audit V2 erfasst zudem superseded als diagnostischen Zielwechsel, nicht als kanonisches Abbruchurteil. In der unveränderten Seed-17-Referenz kann Jonas' STUDY-Abbruch auf seq 2985, Minute 878, `PERCEPTION_APPROACH` zurückgeführt werden. Im neuen Seed 73: Nora, seq 6231, Minute 1298, gleiche Wegfamilie. Andere zwei Pilotabbrüche zeigen die kanonische Ruhe- bzw. Pflegesituation ohne aktiven Bewegungsauftrag. Die kanonische Wahrnehmungslogik selbst ist unverändert; spätere Korrektur nur explizit versioniert. Keine vollständige historische Neuverifikation der fehlenden Seed-41/73-Routen.

## Tests
Node v22.16.0. 20 gezielte Tests PASS inkl. sechs Smoke-Tests; zusätzliche 2 Vergleichstests PASS (16/16 im kombinierten erneuten Fachtestlauf, überlappt mit den 20). 7 Architektur-/Runtime-Gates PASS, 284 produktive Quellen, 127 Runtime-Module. Kein neuer TS-Build (TS/Dist unverändert). Vier Tagesreplays PASS. `compare-purpose-audit.mjs` vergleicht Ausgangslage, Modi, Schalter und Budget, verbindet Receipt mit exakter eigener Beobachtung und vorheriger Entdeckung. Begrenzter Erinnerungsabruf; kein fehlender Beleg wird als Nichtgeschehen ausgegeben. QUICK 439/439, 40/40 Schritte PASS (231,3 s); Lauf vor Aufnahme der zwei neuen Offline-Vergleichstests in den bestehenden Aktivitätskoordinationsschritt gestartet. Beide Vergleichstests separat PASS und jetzt dauerhaft im Profil registriert.

## Nächster Schritt
Zunächst Ruhe-/Versorgungs-Pendeln und belegte Zielwechsel genauer untersuchen (insbesondere Seed 73 mit geringem geschütztem Ruhebudget). Kanonisch versionierte Koordination sozialer Annäherung während tatsächlich aktiver Beobachtung entwickeln. Danach AP06.6 beiläufige Wahrnehmung auf Alltagswegen; freie Entwicklung nicht an Werkbank oder Nora festschreiben. FULL, 72h pro Seed, sieben Tage, Interessenvielfalt, Mac-Abnahme und echte Lebenszeitverbesserung bleiben offen. Keine automatische Aktivierung des Piloten.
