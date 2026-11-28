# QA – Kausales Erfahrungslernen in der bestehenden Welt

**24. November 2026. Ausgangspunkt:** `AI_Living_World_Agenten_Eigeninitiative_Abnahme_2026-11-22.zip`. Keine neue Welt-, Lern-, Memory- oder Ziel-Engine.

## Änderungen und tatsächliche Grenzen

- `meal-experience-e2e.test.mjs`: kontrollierte Trainingsphase mit legalen `MOVE_LOCAL`, `LIFE_TAKE`, `LIFE_EAT`-Befehlen am vorhandenen WorldStore. Kein direktes Setzen von Hunger, Vorrat oder History. Autonomes Herumlaufen in der Test-Fixture auf 1440 Minuten begrenzt; kein kompletter Host-Alltag während der Trainingsphase. Zwei Kopien erst nach Schließen derselben SQLite-Quelle. Beide mit identischem Frame, Life-State und Weltprüfnachweis. Der produktive `dispatchResidentFood` wählt und führt TAKE/EAT aus; je Arm abschließend SQLite-Kaltstart, Weltprüfung und Bestandsabgleich.
- `local-market-policy.mjs`, `need-decisions.mjs`, `server.mjs`: bestehender Lernschalter ist nun in beiden Marktpfaden wirksam. Der alternative Food-Need-Pfad hatte zuvor das günstigere gelernte Produkt auch ohne Opt-in verwendet; der normale Markt-Dispatcher hatte es noch nicht verwendet. Kein neues Recht, keine neue Konfiguration. Kaufentscheidung bleibt an vorhandene Affordability-, Bestands-, Orts- und Hungerregeln gebunden. Routen werden nicht durch die Lernregel geändert. Der alternative Pfad ist weiterhin standardmäßig deaktiviert.
- `local-market-policy.test.mjs`: Ablation, tatsächliche Befehlswahl an der Theke, ungültige Flag-Werte, fehlender Bestand/kein Geld, dringlicher Hunger. Der Markt-Test benutzt einen Befehlsrecorder, keine tatsächliche Kaufbuchung; er ersetzt nicht den vollständigen Markt-Langlauf.
- `tools/test-runner.mjs`: eigenständiger, TAP-geprüfter Lern-E2E-Schritt im Schnellprofil; auch über `test:meal-strategy` ausführbar.
- Standardstart, Architekturgrenzen, Event-Schemas und vorhandene Datenbanken unverändert. `ALW_MEAL_LEARNING=1` ist freiwillig und für alle Bewohner derselbe Schalter; die Erfahrung selbst bleibt actor-scoped. Kein Live-LLM verwendet.

## Beobachteter Kausalvergleich – Seed 17, Nora

| Schritt | Simulationsminute | Tatsächlicher Beleg |
|---|---:|---|
| Erste kontrollierte Apfelmahlzeit | 539 | Hunger danach 62, `food-train-eat-first` |
| Zweite kontrollierte Apfelmahlzeit | 1019 | Hunger danach 56, `food-train-eat-second` |
| Vergleich am identischen gespeicherten Ausgangszustand | 1679 | Beide Alternativen legal; OFF Brot, ON Apfel, zwei persönliche Belege |
| Durch Dispatcher gegessene Mahlzeit | 1680 | OFF Brot, Hunger 43; ON Apfel, Hunger 56 |

Hungerwert 78 ist die Dringlichkeitsschwelle. Die Wahl dient der Schonung stärkerer Nahrung, nicht der Maximierung der Sättigung. Bei nur einer Erfahrung wird noch Brot gewählt. Beide Arme haben TAKE und EAT im tatsächlichen Journal; Verbrauch, Inventar, Vorratsbilanz und kalte Wiederherstellung stimmen. Der Test prüft keine unbekannte/neue Zielart und kein selbst initiiertes Experiment. Der Lernnachweis rekonstruiert die Ursache aus der persönlichen Historie und dem Opt-in; es gibt keinen neuen persistenten Motiv-Event.

**Gezielte Abnahme:** 28/28 Tests PASS (Markt, Strategie, Neustart, neue kausale SQLite-Prüfung); `test-reports/meal-experience-targeted.tap`, `test-reports/meal-experience-e2e.json`. Die ersten zwei Entwicklungsanläufe der neuen Test-Fixture scheiterten an einem falsch benannten Life-Open-Key bzw. einer nicht existierenden Core-Methode; beide wurden auf die bestehenden offiziellen Verträge korrigiert, keine Änderung im Weltkern nötig.

## Offene Gates

- Freier autonomer Erwerb der Mahlzeitenerfahrungen, spätere Nutzung im normalen vollständigen Host-Takt und Varianten über mehrere Seeds; das aktuelle kontrollierte Experiment belegt nur den A5-Kausalzusammenhang.
- Realer **gelernter** Marktkauf mit Waren- und Geldbeleg und Replay ist nicht in dieser Runde gelaufen. Der alte Markt-End-to-End-Nachweis bleibt historisch gültig für seinen Stand, nicht automatisch für diese Änderung.
- A3 Arbeitslernen, A0–A2/A4 Claims und A7/A8 soziale Folgen gemeinsam über die bestehende Handlungskette prüfen; gesamtes Eko-End-to-End-Gate bleibt offen. FULL, Mehrseed-Langläufe und freie institutionelle Entwicklung offen.
- Kein Starttest auf dem tatsächlichen Mac; Node 22.16.0 in der Prüfungsumgebung. Kein neues UI für gespeicherte Lernbelege.

## Gesamtabnahme

QUICK: **371/371 Tests, 34/34 Schritte PASS**, 77,729 s, Node 22.16.0, `test-reports/latest-quick.json`. TypeScript-Build PASS, Runtime-Fingerabdruck unverändert (125 Module), Architekturgrenzen PASS (276 Produktionsdateien), Dispatcher-, Operationsport-, Projekt-, Strategie- und Lernvertrag PASS. Keine neue Architekturpolicy und keine Datenmigration. FULL und Mehrseed weiterhin offen.
