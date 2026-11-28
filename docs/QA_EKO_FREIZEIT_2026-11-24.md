# AP06.7 – Selbstbestimmte Freizeit (24.11.2026)

Status PARTIAL, optionaler Hostpilot `open-leisure` auf `open-aware`. Standardstart unverändert; keine Migration alter Weltregeln. Vorhandene RECOVER-/CONNECT-Ziele treten mit den übrigen persönlichen Zielen in Konkurrenz. Kein neues Inventar, keine zweite Agentenengine, kein LLM-Dialogzwang. Siehe `PLAN_VOM_UEBERLEBEN_ZUM_LEBEN.md` für Parameter und fachliche Abgrenzung.

## Mechanismen und Grenzen
- REST: eigener erreichbarer Ruheort, begrenzte Tages-/Energieschwelle, keine konkurrierenden Verpflichtungen. Das Ledger protokolliert 30 zusammenhängende Minutengrenzen mit kanonischer Erholung; Abschluss setzt einen tatsächlichen Energiegewinn voraus. Ankunft alleine ist kein Erfolg. Minutengrenzen sind kein Beleg subminütiger Kontinuität. Freie Erholung ohne Energiebedarf und andere Ruheorte sind noch nicht implementiert.
- SOCIAL: Sicht, Nähe, Kontext, Grenzen, freie Kapazität und Beziehung als Vorprüfung. Vorhandene Einladung, Antwort und Abschluss; Ablehnung bleibt möglich. Kein vorgetäuschtes Gespräch. Kanonischer Intent-Abschluss verlangt den zugehörigen tatsächlichen Kontaktbeleg. Markierte Freizeitabsichten können nicht als direkter LLM-Gesprächserfolg abgeschlossen werden.
- Der Pilot ist begrenzt auf tagsüber freiwillige Ruhe und nahe verfügbare Partner, mit 180/30 Minuten Wiederholungspause nach Erfolg/Misserfolg. Keine garantierte Freizeitquote. Kein empirisches Persönlichkeitsmodell. Private Daten werden nur im vertrauenswürdigen Prüfpfad ausgewertet; kein zusätzlicher öffentlicher Feed.

## Tests
Node 22.16.0; TypeScript 5.8.3 statt Lockfile 5.9.3. Eine anfängliche TypeScript-Union-Typprüfung wurde durch einen Schema-Guard korrigiert. Anschließend Build und Runtime-Fingerabdruck (127 Module) PASS. Acht Architektur-/Runtime-/Projektgates PASS. 26 gezielte Regressionen und fünf neue Tests PASS, einschließlich kanonischer REST-Fortschrittsprüfung, Energiegewinn, passendem Kontaktabschluss und Abweisung direkter Sprache auf Freizeit-Trace. Neuer Testschritt im QUICK-/FULL-Profil. Die drei 360-Minuten-Läufe sowie die drei Tagesläufe starteten vor dem abschließenden Schutz direkter Sprache; ohne externen LLM-Dialogdienst wird dieser Pfad nicht aufgerufen. Der Guard ist separat getestet und kompiliert.

## Sechsstündige Prüfläufe
Seeds 17/41/73, je 360 Minuten, striktes Replay und SQLite-Kaltstart PASS. Seed 17: Jonas' Kontakt freiwillig initiiert und bei Minute 805 abgeschlossen; Seed 73: Sarahs REST-Absicht am Ende noch in Bewegung. Keine freie Erholung als abgeschlossen behauptet, wenn nicht kanonisch belegt. Belege siehe `QA_EKO_FREIZEIT_SEED*_360MIN.json`.

## Freie 24h-Abnahme
Alle drei Seeds 17/41/73 mit striktem Replay und SQLite-Kaltstart PASS (8.508/9.204/9.299 Ereignisse). Je Arm 25.920 Personenminuten. Historische AP06.6-Berichte als Referenz, nicht neu ausgeführt.

| Kennzahl | AP06.6 | AP06.7 |
|---|---:|---:|
| TRAVEL | 14159 | 14747 |
| REST_WINDOW | 5638 | 5432 |
| DAY_RECOVERY | 85 | 145 |
| SOCIAL_COMMITMENT | 242 | 325 |
| WAIT_UNKNOWN | 3487 | 2966 |
| STUDY bestätigt / gescheitert | 11 / 4 | 10 / 5 |
| Praxis | 4 | 4 |

TRAVEL 54,63→56,89%; +32,67 Minuten je Bewohner-Tag. Kein allgemeiner Wegzeitgewinn. Sozialbindung und Tageserholung wachsen, unklarer Leerlauf sinkt; Nachtruhe und STUDY-Abschluss verschlechtern sich. Vier freiwillige Praxisbelege (je zwei Nora in Seeds 41/73, 6→5 Arbeitsminuten); Seed 17 ohne Praxis. Tim diesmal ohne Praxis. Keine allgemeine Interessenvielfalt.

Freizeit: 4 bestätigte von 7 SOCIAL-Versuchen, zwei bei Jonas (Lea, Tim, Seed 17), Sarah→Lea (41), Mia→Lea (73). Zwei Angebote vor Ausführung nicht mehr möglich, eine echte Ablehnung (Nora→Mia, 17). Je abgeschlossener Kontakt 25 Minuten nach Annahme; kein Nachweis gesprochener Dialoge. REST 2/4: Jonas Seed 17 Minute 1262→1292, Energie 45→49; Jonas Seed 73 Minute 1860→1890, 63→71. Sarah Seed 41 Anreise unterbrochen; Seed 73 Minute 842→872, Energie 65→65, korrekt kein Erfolg. Das zeigt eine konkrete offene Abstimmung der freiwilligen Ruheauswahl mit der kanonischen Erholungsmechanik. Kein aktiver Rest/Social-Intent am Ende. Belege `QA_EKO_FREIZEIT_SEED*.json`, `leisureEvidence`.

QUICK PASS 42/42 Schritte, 458/458 Tests, 210,5 s. Start vor dem letzten Sprach-Guard; die fünf neuen Tests nach dem Guard erneut PASS. FULL, 72h/7 Tage, Mac, externer LLM, Performance und dynamische Interessen offen. Nächster Schritt: gezielt die beiden REST-Misserfolge untersuchen und freie Kontakt-/Erholungskapazität stabilisieren, bevor AP06.8 breitere individuelle Interessen entwickelt. Standardstart bleibt unverändert.
