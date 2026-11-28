# AP06.2 – Haus-Werkbank ohne Bauprojekt (24.11.2026)

## Umsetzung
- Optionaler Hostschalter `enableHousePractice` (Standard false, nur PRACTICE V2 und Memory V4). Erlaubte einfache Produktion an kanonischem Haus-Landmark, kein synthetisches Gebäude oder zusätzliches Lager. Die Domain prüft unabhängig vom Hostschalter alle Voraussetzungen; die Option schaltet die automatische Initiative, nicht NPC-Rechte.
- Ein exakter getragener Gemeinschaftsstapel von zwei Kerzen wird zu einem getragenen Set. Verbrauchter Stapel bleibt als Nullmengen-Lineage am bestehenden Schrank (keine materielle Teleportation). Physische Abholung und Einlagerung nutzen die bestehende Property-Logistik. Abbruch lässt Inputs unverändert. Kein Lohn; Eigentum bleibt Gemeinschaft.
- Bestehender WorkshopLedger, gleiche Produktionsbefehle, Lernregel und WorldStore. Kein Bauregister erforderlich. Neue Hostprojektion `housePracticeStation`, nur wenn kanonischer Ort und Lager sowie V4 existieren. Kein Umbau der gespeicherten alten Events.
- `open-house` im freien Prüfläufer aktiviert den Pilot ohne automatische Siedlungsentwicklung oder Governance.

## Nachweis
- 64/64 gezielte Tests (inklusive neue Domänen-Gegenproben), 48/48 weitere Regressionen, 8/8 Prüfläufer/Smoke (3 davon erneut ausgeführt). 1/1 neuer realer SQLite-Integrationslauf. Node 22.16.0, TypeScript 5.8.3 statt Lockfile 5.9.3. Architektur-, Projekt-, Dispatcher-, Entscheidungs-/Operations-/Scoped-Port-Gates und Build-Fingerabdruck PASS.
- Kontrollierter Seed 17: Nora beobachtet Werkbank bei Minute 640, automatische Produktion bei 1034, Einlagerung bei 1086. Keine neuen Bauwerke. Materialabholung und Rücklieferung durch kanonische Property-Belege nachgewiesen; Inventar/Journal/Frame nach SQLite-Kaltstart identisch. 12 weitere Minuten ohne Doppelproduktion. Initiale Erkundung/Studium und Versorgung wurden kontrolliert gesteuert, keine erfundenen Erinnerungen/Produktionsbelege.
- Zwei anfängliche Integrationsfehler: fehlendes Bauregister war noch vorausgesetzt; anschließend falscher Index bei gemischten Arbeitsbelegen im Test. Beides korrigiert und Integration bestanden.

## Reproduzieren
```
node --test simulation/sandbox-web/house-practice.integration.test.mjs
node simulation/scripts/verify-free-practice.mjs --minutes 1440 --seed 17 --mode open-house
```

## Grenzen
Ein Rezept, exakter einzelner Zweier-Stapel, kein automatischer Nachschub. Wiederholung im Haus und echter Abbruch mit Kaltstart noch offen; vorheriger Kompetenzgewinn 6→5 stammt aus gebauter Werkstatt. Freie Mehrseed-Abnahme, Beobachtungsabbrüche, Garten-Plot-Identitäten, QUICK/FULL und Mac-Abnahme offen. Standardstart unverändert; kein externes LLM geprüft.

## Freier Tageslauf (Seed 17, open-house)
24h / 1440 Minuten vollständig und strikter SQLite-Kaltstart PASS; 9907 Journalereignisse, 20 bestätigte Erkundungen, 1 bestätigte Beobachtung(en), keine Produktion und keine neuen Gebäude. Werkstatt-Diagnose: {'NO_INTERESTED_WORKER': 1440}. Kein Beleg freier handwerklicher Motivation; Haus-Werkbank allein verändert hier das Ergebnis nicht. Daten: QA_EKO_HAUSWERKBANK_SEED17_OPEN.json.
