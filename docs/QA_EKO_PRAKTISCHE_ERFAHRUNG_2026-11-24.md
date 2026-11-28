# AP04 – Vom Beobachten zum praktischen Versuch (Teilabnahme)

## Änderungen
- Gemeinsames Rezept deklariert `practiceStudyObjectId`; bestehender Werkstattpilot optional `PRACTICE`. Nur eigene bestätigte strukturierte V4-STUDY-Episode im korrekten Kontext innerhalb 2880 Minuten. Der WorldStore bestimmt den Quellbeleg selbst; kein vom Auftraggeber wählbarer Beleg.
- Bestehende WORKSHOP_START/WORK_MINUTE/COMPLETE/CANCEL-Befehle und PropertyState bleiben autoritativ. Nur neue Praxisjobs/-belege tragen optionale Zweck-/Quellfelder. Normale Aufträge bleiben unverändert. Startreplay rekonstruiert den Befehl einschließlich Zweck. Der Praxisabschluss ist privat, die produzierten Gemeinschaftsgüter sind im vorhandenen Inventar sichtbar. Kein Lohn, keine zweite Queue, keine zusätzliche Ressourcenbilanz.
- Praktischer Versuch: vorhandenes Rezept 2 Kerzen → 1 Kerzenset, 6 echte Arbeitsminuten, physische Beschaffung/Einlagerung über vorhandene Logistik. Kein privates Material; bestehende Werkstatt zwingend. Nicht an der Haus-Landmarke herstellen. Maximal ein bestätigter Praxisabschluss je Person/Rezept im Pilot; kein dynamischer Schwierigkeitsgrad oder erfundener Produktfehler.
- Bei Hunger, Pflege, fehlendem Material oder unzugänglicher Rückroute können Praxisjobs abgebrochen werden. Kein Produkt, keine Vergütung, kein Materialverbrauch durch unvollständigen Auftrag. Zuvor transportierte Materialien verbleiben in der realen Lagerlogistik. Private Erinnerungen an Abschluss oder Abbruch werden aus bestätigten Ereignissen erzeugt. Abbruch trägt intern FAILED (kein COMPLETED, keine Aussage über tatsächliche Kompetenz).
- In PRACTICE-Modus bekommt der bestehende Werkstattpilot vor neuer OPEN-Intent-Registrierung die Möglichkeit, genau einen freien Akteur zu binden. Bereits laufende Intents werden nicht verdrängt. Das ist noch keine gemeinsame Utility-Rangliste; Standardmodus behält alte Reihenfolge.
- Server prüft V4 vor schreibendem Weltzugriff. Launcher-Opt-in `ALW_WORKSHOP_PILOT_PURPOSE=PRACTICE` plus ausgewählte Bewohner. Keine Seedmigration und keine Standardaktivierung.

## Prüfungen
- 75/75 gezielte Tests: bestehende Produktions-, Logistik-, Fortsetzungs-, Erkundungs-, Dispatch-, Weltidentitäts- und Memorytests sowie neue Praxis-Gegenproben. Praxis-Logistik und Memory-Projektion wurden mit kontrollierten synthetischen Zuständen auf den echten Reducern/Policies getestet, nicht mit injektionsfreier SQLite-Welt.
- V3-Ablehnung bytegleich, Wiederöffnung unverändert, V4-Start mit Praxismodus und einer Simulationsminute ohne erfundene Werkstatt bestanden.
- TypeScript 5.8.3 (Lockfile 5.9.3), Node 22.16.0, Runtime-Fingerabdruck 127 Module, Architektur 278 Produktionsquellen, Dispatcher-, Decision-/Operational-Port-, Scoped-Authority- und Projektvertrag bestanden.
- Reproduzieren: `node --test simulation/sandbox-web/{workshop-production,work-continuation-policy,workshop-initiative,work-capabilities,resident-exploration,dispatch-policy,world-identity}.test.mjs simulation/tests/domain-memory.test.mjs` (Shell mit Brace Expansion).

- 2/2 erneut ausgeführte V4-Integrationen (Werkbank: bezahlte Handlung und unbezahltes STUDY; Küche: Objektidentität und Kaltstart), PASS. Dies sind AP03-Regressionsbelege, kein neuer PRACTICE-SQLite-Nachweis.

## Offen
- Neue Praxis-Kette im realen WorldStore (inkl. tatsächlich erworbener STUDY-Erinnerung, Produktion und SQLite-Replay) muss noch nachgewiesen werden; auch das gemeinsame OPEN-/PRACTICE-Verhalten über mehrere Tage. Abbruch-Retry-Cooldown und Konkurrenz mit anderen persönlichen Zielen prüfen.
- Haus-Werkbank als Produktionsplatz, Garten-Plot-Anbindung, dynamische Kompetenz, AP05+, vollständige QUICK/FULL-Regression, Mehrseed-Langläufe und Mac-Browserabnahme offen. Keine externe LLM-Nutzung.
