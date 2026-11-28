# AP06.6 – Beiläufige Wahrnehmung (24.11.2026)

Status PARTIAL, optionale Autonomieregel V3 `open-aware` auf der Hostkonfiguration `open-stable`. Standardstart unverändert, keine Migration alter Welten. Echte lokale Schritte können sichtbare, bisher nicht erinnerte Objekte aus dem vorhandenen STUDY-Katalog als private strukturierte V4-Erfahrungen vermerken; keine neuen Befehle, kein neues Inventar, keine automatische Nutzungsberechtigung. Aufmerksamkeit ist eine deterministische Neugier-Radiusheuristik. Sicht, Kontext, Privatbereich und eigene bestätigte Erinnerung sind Voraussetzung; maximal drei neue Objekte pro Schritt. Keine stationären Entdeckungen, keine Entdeckung durch eine Zonengrenze im selben Schritt. Erinnerung im 48h-Fenster verhindert erneute beiläufige Aufzeichnung, solange sie im begrenzten Recall vorhanden ist. Bestehende ROAM-Erinnerungen bleiben unverändert; beiläufige Entdeckung kann auch auf einem ROAM-Weg auftreten. In einem separaten echten Integrationslauf ohne persönlichen Zielpilot bemerkte Jonas am Kühlschrank eine private Entdeckung (Minute 526, Bewegungsbeleg ai-living-world-main:387), mit SQLite-Kaltstart. Gegenproben für falsche Ereignisse, blockierte Schritte, Wände, geschlossene Türen, private Bereiche, fremdes Wissen, Aufmerksamkeit und Deduplizierung PASS.

## Freie 24h-Vergleiche
Alle drei neuen 1440-Minuten-Welten (Seeds 17, 41, 73) mit striktem Replay und SQLite-Kaltstart PASS. Vergleich mit den verifizierten historischen AP06.5c-Berichten, nicht erneut ausgeführt. Anfangszustand und Hostkonfiguration bis auf die Autonomieversion sowie Auditversion abgeglichen. Die Zahlen sind beschreibende Pilotdaten, keine statistische Allgemeingültigkeit.

| Seed | TRAVEL alt/neu | REST_WINDOW alt/neu | Sozialbindung alt/neu | STUDY bestätigt alt/neu | STUDY gescheitert alt/neu | Praxis alt/neu | Beiläufige Episoden im Recall |
|---|---:|---:|---:|---:|---:|---:|---:|
|17|4911/4202|1619/2027|22/92|3/5|0/0|2/0|7|
|41|5472/4993|1243/1695|0/75|2/3|1/1|3/2|10|
|73|5064/4964|1955/1916|0/75|4/3|0/3|2/2|12|
|Summe|15447/14159|4817/5638|22/242|9/11|1/4|7/4|29|

Je Arm 25.920 Personenminuten. TRAVEL 59,59→54,63%, -1288 Personenminuten bzw. -71,56 Minuten/Bewohner-Tag. WAIT_ROUTE 752→533, WAIT_UNKNOWN 2706→3487, DAY_RECOVERY 127→85. REST_WINDOW ist geschützte Ruhe, nicht Schlaf; SOCIAL_COMMITMENT ist belegte Bindung, nicht Gesprächszeit. STUDY-Abschlüsse 11/15 (73,33%) gegenüber 9/10 (90%); am Ende aktive Intents nicht als abgeschlossen gewertet. Die 29 erhaltenen markierten Episoden betreffen alle sechs Personen je Seed und vier Objektarten: Kühlschrank 18, Werkbank 4, Leseplatz 4, Hof 3. Begrenzter Recall, keine vollständige historische Entdeckungszählung.

## Praxis
Seed 17 keine Praxis, Seed 41 Nora (6 Arbeitsmin., Abschlussminute 1284) und Tim (6, 1408), Seed 73 Nora (6, 1301; 5, 1594). Alle vier Praxisreceipts mit eigener Beobachtung und früherer kompatibler Entdeckung. Bei Seed 41 markierte beiläufige Entdeckungen im Recall vorhanden; bei Seed 73 im Vergleich herangezogene frühere explizite Erkundung. Keine Behauptung, dass der STUDY-Entschluss exakt durch eine bestimmte Episode verursacht wurde. Tim ist erstmals in diesen freien Vergleichsläufen ein weiterer Praxisakteur. Keine allgemeine Interessenvielfalt, kein Kompetenzzuwachs für Tim (nur ein Versuch). Keine erzwungene Produktion; weniger Abschlüsse und mehr STUDY-Abbrüche bleiben offene Befunde.

## Tests und Build
Node 22.16.0, vorhandenes TypeScript 5.8.3 statt Lockfile 5.9.3. Build erneuert, 127 Module Fingerabdruck PASS; acht Architektur-/Projekt-/Runtime-/Lerngates PASS. 5 neue Wahrnehmungstests, 1 Vergleichstest PASS; 31 zusätzliche Regressionen PASS, korrigierter Werkstatt-/Wahrnehmungsblock 22/22 PASS. Die erste QUICK-Ausführung fand eine fehlende Abgrenzung bei historischen Nicht-Bewegungsereignissen im Werkstatt-Test; Guard korrigiert, Build neu erzeugt und gezielte Tests erneut ausgeführt. Die drei Tagesläufe starteten vor dieser Guard-Korrektur; die Änderung schließt ausschließlich den Nicht-Bewegungsfall früher aus und ändert keine beabsichtigten Bewegungsergebnisse. Die endgültige Regel wurde im Kaltstart-Integrationstest erneut geprüft. Neue Tests im QUICK-/FULL-Profil registriert.

## Nächster Schritt
AP06.7: vorhandene RECOVER- und CONNECT-Ziele mit nachweisbarer Erholung bzw. realem Kontakt verbinden, Ursache der unbekannten Wartezeiten und vier STUDY-Abbrüche untersuchen; keine künstliche Freizeitquote. FULL, 72h/7 Tage, Mac-Abnahme, dynamische Interessen und breite Objektabdeckung bleiben offen. Optionale Version unverändert, kein Default-Wechsel.


AP06.6 – Vollständiger QUICK-Wiederholungslauf nach Korrektur: PASS, 41/41 Prüfschritte, 453/453 gemeldete Tests, 181,0 Sekunden. FULL bleibt offen.
