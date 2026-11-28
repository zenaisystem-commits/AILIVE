# AP06 – Freier Lebenslauf: Beobachtung, keine Freigabe vollständiger Autonomie

**Teilabnahme, 24.11.2026.** Zwei isolierte, frische SQLite-Welten Seed 17, P07, Startminute 480, 1440 Minuten bis 1920. Ausschließlich `app.advance(1)`, keine NPC-Testbefehle, keine künstlichen Erinnerungen, keine Bauanweisungen, kein LLM. Alle sechs Gründer OPEN, Memory V4, PRACTICE V2 und Work Learning; Governance in beiden aus. Einziger Vergleichsschalter: `autoDevelopment` aus/an. Standardstart und bestehende Spielstände unverändert.

| Beobachtung | OPEN | AUTO ohne Governance |
|---|---:|---:|
| Endminute | 1920 | 1920 |
| Weltjournal-Ereignisse gesamt | 9907 | 9830 |
| Bestätigte ROAM-Intents | 20 | 16 |
| Bestätigte PANTRY-Intents | 15 | 13 |
| Bestätigte GARDEN-Intents | 4 | 4 |
| Bestätigte STUDY-Intents | 1 | 1 |
| Nicht erfolgreich beendete STUDY-Intents | 5 | 4 |
| Praxisabschlüsse | 0 | 0 |
| Strikter Kaltstart/Journalvergleich | PASS | PASS |
| Laufzeit advance + Beobachtung, ohne Replay | 105.611 s | 117.253 s |
| GoalPilot-Phase (Teil der Laufzeit) | 45.304 s | 47.006 s |

Gezählt werden eindeutige, beobachtete abgeschlossene GoalPilot-Trace-IDs aus dem begrenzten Recent-Ledger, nicht alle Alltagsaktionen; private Recall-Projektion ist ebenfalls begrenzt. Die sechs Bewohner bleiben erhalten. Keine kausale Generalisierung aus einem Seed. OPEN: keine Bauten, Nora bestätigt Kühlschrank (Minute 1234), eigene V4-Landmark-Erinnerung. AUTO: Geräteschuppen fertig; Marktstand zugewiesen, noch nicht fertig; Jonas bestätigt Kühlschrank (1233), eigene V4-Erinnerung. Beide ohne Produktionswerkstatt und ohne Praxisabschluss. Der Report-Status `OBSERVED` sagt nur, dass Lauf und Replay bestanden sind, nicht dass Emergenz oder freie Praxis bestanden sind.

## Neue Diagnose

`simulation/scripts/verify-free-practice.mjs`: neue isolierte Testwelt, 1–10080 Minuten, Seed, Modi open/auto/auto-governed, 60-Minuten-Status, terminale Intent-Traces, eigene Erinnerungen, Produktionsbelege, Zustände, striktes `verify()` und SQLite-Reopen, temporäre Welt wird gelöscht. Kein neuer Executor. Server `performanceDiagnostics()` erfasst zusätzlich GoalPilot-Prüfgründe nach Person/Ziel/Status sowie Werkstatt-Planstatus (hostlokal, Reset auf Abruf, ohne Weltmutation). Die 24h-Läufe starteten vor dieser reinen Instrumentierungsänderung; sie enthalten die vorhandenen Phasenmessungen, aber noch nicht die neuen Zähler. Seed 41, 120 Minuten OPEN, und Seed 73, 3 Minuten AUTO-GOVERNED, mit neuen Zählern und striktem Kaltstart PASS. Seed 41: 120 Minuten ohne Werkstattplan; 285 CARE_HAS_PRIORITY-, 186 SHARED_GARDEN_RESERVED-, 172 NO_FEASIBLE_EXPLORATION-Prüfgründe. Mehrere Gründe je Planung möglich; dies sind keine Minuten oder eindeutigen Handlungszahlen. Kein weiterer langer Lauf.

## Befunde und nächste Umsetzung

- PRACTICE hat noch keine echte Startmöglichkeit: `buildingProductionStations()` liefert ausschließlich gebaute Produktionsorte. Haus-Werkbank ist nur Landmark. Einfache sichere Praxis im bestehenden Haus mit kanonischem Standort, Lager, Rezept und Eigentums-/Rechteprüfung ermöglichen, ohne WorkshopLedger oder historischen Replay umzubauen. Vorhandene Infrastruktur nicht künstlich erzeugen.
- Freie Werkbank-Entdeckung und STUDY sind noch nicht nachgewiesen. Beide freie Läufe bestätigen Kühlschrank, nicht Werkbank. Fünf STUDY-Fehler in OPEN (dreimal CANCELLED, einmal FAILED, einmal EXPIRED), vier in AUTO. Prüfen, welche realen Routen-/Pflege-/Versorgungskonflikte auftreten; keine Bedürfnisse deaktivieren, keine beobachteten Objekte erzwingen. Wiederholte Beobachtung alter/wechselnder Entdeckungen und denied evidence gesondert untersuchen.
- GoalPilot ist in beiden Phasenmessungen der größte separat instrumentierte Abschnitt (43% bzw. 40% der gemessenen Vorschub-/Beobachtungslaufzeit ungefähr). Parallel ausgeführte Läufe; keine Mac-Prognose. Erst Profiling der Opportunitäts-/Pfadprojektionen, dann begrenzte Kandidatenauswertung bzw. schreibfreie Caches mit klarer Invalidierung. Keine pauschale Taktänderung ohne A/B-Replay.
- Danach 24h erneut und 72h Seeds 17/41/73, freie Entdeckung → STUDY → Praxis → wiederholte Übung; optionaler Standardstart erst nach Regression und belastbarer Abnahme. Nicht alle Personen müssen lernen.

## Prüfungen

49/49 gezielte Tests PASS (inkl. 3 neuer AP06-Tests und bestehender Ziel-, Erkundungs-, Praxis-/Erfahrungsregeln und Ablation). 7 Architektur-/Projekt-/Runtime-Gates PASS; keine TypeScript-/dist-Änderung, kein erneuter TypeScript-Build. QUICK/FULL, 72h-Mehrseed, Mac, freie Praxis und allgemeine Kompetenz bleiben offen. JSON-Belege: `QA_EKO_FREIER_LEBENSLAUF_SEED17_OPEN.json`, `...SEED17_AUTO.json`, `...SEED41_120MIN.json`, `...SEED73_3MIN.json`. Vollständiger TAP: `QA_EKO_FREIER_LEBENSLAUF_UNIT.txt`.
