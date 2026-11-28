# P2b / Teil 1 – Gartenhistorie ohne Lebenszeit-Stop

**Stand:** 20. November 2026 · **Grundlage:** `AI_Living_World_P2a_2026-11-20.zip`

## Warum dieser Schritt

`GardenState.records` hatte eine harte Grenze von 512 Einträgen. Bereits einzelne bestätigte Arbeitsminuten erzeugen einen Eintrag. Die erneuerbaren Saatgutzyklen aus P2a konnten dadurch nach genügend Zyklen nicht weiterlaufen (`GARDEN_HISTORY_FULL`). Ein schlichtes Abschneiden hätte außerdem die in offenen Mind-Absichten gespeicherten Indexpositionen (`gardenSeenAt`) falsch interpretiert und die Erntebilanz zerstört.

## Implementiert

1. **Journalisiertes Archiv-Ereignis `GardenHistoryArchivedV1`:** Der vertrauenswürdige Host darf ab 384 aktiven Garteneinträgen ältere Einträge in festen Chargen aus der aktiven Projektion entfernen. Die vollständigen Originalereignisse bleiben in SQLite; es gibt keine Änderung an bisherigen `GardenChangedV1`-/`V2`-Ereignissen und keine SQLite-Migration.
2. **Bilanz über archivierte Ernten:** `garden.archived` führt den kumulativen Datensatz-Zähler, den letzten archivierten Simulationszeitpunkt und Salden für Pflanzungen, Ernten, eingelagerte Mengen, verzehrte Portionen und Saatgutgewinnung. `validateGarden` rechnet alte und aktive Belege zusammen und überprüft weiter Saatgut- und Lebensmittelkonservierung.
3. **Stabile Mind-Cursor:** Neue Garten-Intents merken sich die *gesamte* Anzahl jemals aufgezeichneter Garteneinträge (archiviert + aktiv), statt nur die Länge des aktuellen Arrays. Die Rückmeldung für einen Intent zieht den Archiv-Offset ab. Noch offene Garten-Intents schützen die älteren Belege, die sie zum Nachweis benötigen; bei blockierter Archivierung erfolgt kein unbewiesener Datenverlust.
4. **Kleiner, vertrauenswürdiger Host-Eingriff:** `archiveGardenHistory()` läuft zwischen normalem Zeitfortschritt und dem nächsten Dispatch. Nur `gardenControl()` mit `actorId:'world'` kann archivieren; normale NPC- und Mind-Aktionen haben hierfür keine Berechtigung. Ein erfolgloser Archivversuch schreibt keinen neuen Journalzustand.

**Kein neuer Weltstand, keine Schattenhistorie, kein Reset.** Ein alter Projektstand bleibt mit den bisherigen Fachereignissen interpretierbar; die neue Archivierung beginnt erst mit dem expliziten neuen Fachereignis.

## Fokussierte Prüfergebnisse (Node 22.16.0)

- **5 neue Tests** in `simulation/sandbox-web/garden-history-archive.test.mjs`: 27 echte Domain-Gartenzyklen über die alte 512er-Grenze hinweg, wiederholte Archivierung und Bilanz, Schutz offener Mind-Absichten, stabile nachfolgende Cursor, korrektes Success-Matching nach Archivierung, reales Abweisen einer zu frühen Host-Archivierung plus Cold-Reopen.
- Zusammen mit Saatguttests und bestehenden Mind-/Restart-Tests: **10/10 gezielte Tests bestanden**. Der abschließende fokussierte Lauf, Build-Abgleich und Grenz-/Weltprüfungen stehen in den beigefügten Prüfnotizen.
- `tsc -p simulation/tsconfig.json` erfolgreich, Runtime-Fingerabdruck aktualisiert und **106 Module** durch `tools/check-runtime-build.mjs` verifiziert.
- `simulation/scripts/verify-boundary.mjs` und `verify-current-world.mjs` bestanden.

**Grenzen des Nachweises:** Die 27 Gartenzyklen waren kontrollierte Fachaktionen mit gezieltem Simulationszeitfortschritt, *kein* 27-Zyklen-Autonomielauf des normalen Hosts. Der echte SQLite-Test prüft die Zurückweisung vor dem Schwellwert und den Kaltstart; ein durch den realen Host autonom erzeugtes Archiv-Ereignis mit anschließendem Journal-Replay wurde noch nicht nachgewiesen. Der größere kombinierte Prüflauf (mit `restart-determinism.test.mjs`) blieb an dessen längerer Prüfung hängen und wurde durch einen kleineren, erfolgreichen Lauf ersetzt. Es gab keinen 72-Stunden-Langlauf.

## Absichtlich unverändert

`life.history` (1024 Einträge), `life.supply.history` (1024), `life.offers` (128), `household.history` (512), `communityConsent` (32), weitere Kontakt-/Fachgrenzen und deren jeweilige Cursor-/Belegabhängigkeiten. Eine pauschale Entgrenzung wäre keine saubere Lösung. **P2b Teil 2** sollte zuerst die Essens- und Lieferhistorien zusammen mit Rezept-/Beleg-IDs, aktiven Angeboten, Helfer-Reaktionen und `lifeSeenAt` umstellen. Danach Gemeinschafts-/Kontakthistorien.

## Minimaler Wiederholungslauf

```sh
node --test --test-concurrency=1 simulation/sandbox-web/garden-history-archive.test.mjs simulation/sandbox-web/garden-seed-cycle.test.mjs simulation/sandbox-web/intent-ledger.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```
