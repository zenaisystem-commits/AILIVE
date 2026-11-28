# AI Living World · P0-Handel: belegter Zwischenstand

Stand: 20. November 2026. Das Projekt führt **eine** fortgesetzte SQLite-Welt. Dies ist eine gezielte Verhaltenskorrektur und Diagnose, **kein** Abschluss des vollständigen autonomen Marktverkaufs.

## Änderungen dieser Iteration

1. `simulation/sandbox-web/local-market-policy.mjs` behandelt den Einkauf eines transportablen Lebensmittels nun als mögliche **frühzeitige Beschaffung ab Hungerwert 56**, bevor die Körperversorgung bei 78 akut wird. Die Figur benötigt weiterhin Geld, vorhandene Ware, freien Inventarplatz, einen erreichbaren Thekenplatz und eine echte Verkaufskraft. Ist die gemeinsame Küche ähnlich gut erreichbar, wird der kostenlos verfügbare Vorrat weiter bevorzugt. Der Schichtbeginn bleibt freiwillig, bei dringenden Bedürfnissen wird eine Schicht regulär beendet. Es wird **kein** Verkauf automatisch erzeugt.
2. Die read-only Marktprojektion zeigt zusätzlich die Gründe für fehlende Verkaufskräfte: fehlende Kaufinteressenten, laufende Wege/Aufgaben, geschützte Ruhe, dringende Bedürfnisse, fehlende Erreichbarkeit oder mangelnde Verkaufsbereitschaft. Diese Information erscheint im Dashboard und wird von der lokalen Diagnose mitgesammelt. Sie ändert kein Journal und reserviert keine Person.
3. Die neuen Abfragen werden nur bei tatsächlichen Kaufkandidaten vertieft. Ohne Ware oder mögliche Käufer wird keine zusätzliche Verkäufer-Wegsuche ausgelöst.

## Bereits vorhandener echter P07-Spielstand als Diagnosegrundlage

Ein **read-only** eingesehener gespeicherter P07-Prüflauf zeigt zur Simulationsminute **3236** die vorhandenen acht Waren (vier Brote, vier Äpfel), fünf Bewohner mit eigenem Guthaben, drei Bewohner mit einem Interesse an einem Kauf, **null** zu diesem Zeitpunkt erreichbare Kaufkandidaten und **keine** Verkaufsschicht. Die Ruhe-/Erholungsschutzregeln sind dann für die derzeitigen Bewohner wirksam. Dies ist eine Untersuchung des aktuellen gespeicherten Zustands, **kein** strenger Replay-Nachweis dieses älteren Prüflaufs. Der Zustand wurde nicht verändert.

Das erklärt die zeitlichen Lücken besser als eine manipulierte Thekenposition. Die Kernfrage ist, ob eigenständige Wege und Tagesrhythmen eine zeitlich überlappende, sinnvolle Kaufgelegenheit zulassen.

## Ausgeführte Prüfungen in dieser Iteration

- `npm --prefix simulation run test:local-market`: **17/17** erfolgreich, einschließlich Waren- und Geldbilanz, Verhinderung unerlaubter Fernkäufe, Schichtunterbrechung, freiwillige Wahl und neue Verkäuferdiagnose.
- `node --test tools/mac-live-start.test.mjs tools/check-architecture.test.mjs simulation/sandbox-web/checkpoint-resume.test.mjs`: **13/13** erfolgreich, einschließlich kontrollierter Wiederaufnahme und Manipulationsabwehr.
- `node tools/check-architecture.mjs`: **194** aktive Produktionsdateien, keine Grenzverletzung.
- `node tools/check-runtime-build.mjs`: **110** TypeScript-Module stimmen unverändert mit der Runtime überein.
- `npm --prefix simulation run test:local-market:p07` wurde mit äußerem Zeitbudget von **250 Sekunden** erneut versucht und erreichte den Abschluss **nicht**. Exitcode 124 bedeutet Time-out, **nicht** bestandener Test und **nicht** bewiesener Kauf. Die ursprüngliche vollständige Testdauer liegt darüber.
- Grafische Interaktion in Chrome/Safari auf einem echten Mac wurde in dieser Iteration **nicht** neu abgenommen; automatischer HTTP-/Mac-Startertest wurde ausgeführt.

## Konkrete offene Kriterien

**P0 ist erst erledigt**, wenn eine freiwillige Verkaufskraft und ein Käufer sich im normalen P07-Lauf körperlich treffen, `MarketSaleCompletedV1` entsteht, Ware und Geld bilanziert sind und nach SQLite-Kaltstart sowie vollständigem Replay unverändert bleiben. Ein kurzer künstlich vorbereiteter Kerntest ersetzt dies nicht.

**P3/P4** (echter Besuch/Einzug, zweiter Haushalt, gemeinsame Dienstleistungen) bleiben offen. Mögliche externe Kunden werden erst sinnvoll, wenn echte unabhängige Personen physisch als Akteure existieren; das darf nicht mit fiktiven Verkäufen vorgetäuscht werden.

**Performance** bleibt relevant: Der vollständige P07-Simulationstest erreicht hier in wenigen Minuten nur einen Teil des Zielzeitraums. Die bereits vorhandenen signierten Checkpoints lösen vor allem die Wiederaufnahme, nicht die hohen Kosten jedes Simulationsschrittes. Nächste Optimierung muss gemessen aus Transaktions-/WorldStore-Profiling folgen.

## Stand der Vision

Unveränderte grobe Engineering-Schätzung: **rund 30 % der Projektidee**, **rund 15 % der angestrebten Reife**. Das Ziel 50 % / 30 % setzt weitere geschlossene Spielabläufe voraus, die diese Lieferung nicht behauptet.
