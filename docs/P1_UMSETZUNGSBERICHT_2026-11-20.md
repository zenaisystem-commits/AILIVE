# AI Living World — P1, fokussierter Umsetzungsschritt

Stand: 20. November 2026. Grundlage: vom Nutzer geliefertes `AI_Living_World.zip` und `STRATEGIE_AUTONOME_WELT_2026-11-20.md`. Es wurde **keine bestehende SQLite-Welt** geöffnet, ersetzt, migriert oder gelöscht. Die Arbeiten fanden in einer entpackten Projektkopie statt; Integrationstests verwendeten temporäre Datenbanken.

## Tatsächlich geändert

1. **Bezahlte Arbeit am richtigen Schreibtisch:** Der alte feste Zielpunkt `(48,11)` wurde im aktiven Host-Routing und Arbiter durch eine revisionsabhängige Arbeitsstation ersetzt. P06: Möbel `w-desk` bei `(57,11)`; P07: `(72,7)`, jeweils 1 × 2 Kacheln. Aus begehbaren, unreservierten Nachbarfeldern wird mit der bestehenden Pfadvorschau der aktuell kürzeste zugängliche Weg gewählt. Host und Domain vergleichen den Standort mit der im gespeicherten Seed hinterlegten Layoutrevision; die Published-Layout-Möbeldaten werden auf Übereinstimmung geprüft.
2. **Historische Journal-Semantik:** Bisherige `LIVELIHOOD_OBSERVE`-Ereignisse (V1) werden unverändert geprüft. Neue, physisch überprüfte Beobachtungen verwenden `LIVELIHOOD_OBSERVE_V2` und die getrennten Ereignisse `LivelihoodMinuteConfirmedV2` und `LivelihoodCompletedV2`. Dadurch ist der Replay-Prüfpfad alter Journale nicht nachträglich umgeschrieben. Die V2-Ereignisse werden im selben WorldStore autorisiert, gespeichert und geprüft. Abgeschlossene V2-Aufträge erzeugen dieselbe private, ereignisgebundene Erinnerung wie V1; das Auswertungswerkzeug zählt beide Versionen.
3. **Essenshilfe mit leeren Händen:** Der voreilige Inventarfilter wurde aus dem Hostpfad entfernt. `proposeFoodSharing` prüft weiterhin selbst, ob der Helfer Nahrung besitzt. `proposePantryAid` lässt eine berechtigte, gesättigte Person stattdessen **am Kühlschrank** zuerst `LIFE_TAKE` ausführen, bevor sie in einer folgenden Runde eine `LIFE_OFFER`-Handlung versuchen kann. Annahme oder Ablehnung bleiben eigenständige Entscheidungen und geprüfte Domain-Kommandos. Der Dispatcher wurde ohne Änderung seiner Aufgabenreihenfolge in ein separates, direkt testbares Modul ausgelagert.
4. **TypeScript-Build:** Eine im gelieferten Stand vorhandene TypeScript-Narrowing-Fehlermeldung bei `GARDEN_HANDOVER` wurde durch zwei explizite Nonnull-Zugriffe behoben (keine Änderung der ausgeführten Gartenregel). `simulation/dist` wurde mit `tsc` neu erzeugt; der Fingerabdruck wurde für die 106 Source/Build-Paare aktualisiert.

## Geprüft

- **P06 und P07:** Ein Bewohner wurde mit einem regulären NPC-`MOVE_LOCAL`-Befehl zum per Pathfinder ermittelten Schreibtischzugang geschickt. Die Simulations-Queue brachte ihn dorthin. Der normale HTTP-Host bestätigte anschließend 25 unterschiedliche Arbeitsminuten, erzeugte einen Abschlussbeleg über **2.400 Cent** und buchte nur diese bestätigten Minuten. Jeder der beiden Läufe wurde in einer temporären SQLite-Datei geschlossen und wieder geöffnet; `world.verify()` lieferte denselben Prüfbeleg.
- Negativfälle für unzutreffende Station, falschen Kontext, fehlende Station, Phantomlohn, abgebrochenen Auftrag und die unveränderte V1-Semantik wurden geprüft.
- Der **tatsächlich vom Host verwendete** Social-Food-Dispatcher wurde unter einem kontrollierten World-Interface mit leerem Inventar und vorhandener Kühlschrankware geprüft: `LIFE_TAKE` → in folgender Runde `LIFE_OFFER` → unabhängige `LIFE_RESPOND/ACCEPT`. Ohne Vorrat, Nähe oder ausreichende eigene Versorgung beginnt dieser Ablauf nicht. Hier handelt es sich um einen Dispatcher-Test mit kontrollierter Weltprojektion, nicht um einen eigenständig abgelaufenen vollständigen sozialen Weltlauf.
- Fokussierter serieller Node-Lauf: **36 Tests bestanden, 0 fehlgeschlagen** (Arbeit, Nahrung, Mind-unabhängige Haushaltsbelege, Gartenpriorität, Arbiter und Restart-Determinismus). Zusätzliche 3 Python-Tests der Langlaufauswertung bestanden. TypeScript-Build, Runtime-Fingerabdruck und die Prüfungen der aktiven Welt und der Paketgrenzen bestanden.

## Nicht erledigt / nicht behauptet

- **Kein** vollständiger 72h-/Multiseed-/14-Tage-Langlauf, kein externer Mind/Provider-Live-Test, keine interaktive Abnahme von React/FastAPI/MongoDB.
- Keine vollständige gemeinsame Priorisierung sämtlicher Bedürfnisse und Aufgaben, kein langjährig erneuerbarer Ernährungskreislauf, keine Entfernung der historischen Speicherobergrenzen, keine dauerhaft wirksamen Neubauten.
- Ein erneuter Realwelt-Nachweis eines **spontan** durch den Host begonnenen und angenommenen Essensangebots zwischen autonom handelnden Bewohnern steht aus. Der isolierte Dispatcher-Test ist kein Ersatz dafür.

## Wiederholen

Im Projektstamm:

```sh
(cd simulation && npm run build && npm run verify:boundary && npm run verify:world)
node tools/check-runtime-build.mjs
node --test --test-concurrency=1 simulation/sandbox-web/livelihood.test.mjs simulation/sandbox-web/social-food-dispatch.test.mjs simulation/sandbox-web/life-social-evidence.test.mjs simulation/sandbox-web/house-experience.test.mjs simulation/sandbox-web/resident-task-arbiter.test.mjs simulation/sandbox-web/garden-need-priority.test.mjs simulation/sandbox-web/restart-determinism.test.mjs
(cd tools && python3 -B -m unittest test_report_longrun_evidence.py)
```

## Sinnvoller nächster Schritt

P1 in einer weiteren kleinen Änderung schließen: Im regulären Hostlauf über einige hundert Simulationsminuten die Zeit zwischen einem **erreichbaren** Lebensmittel und dem tatsächlich bestätigten Verzehr auswerten, einschließlich der Fälle mit parallel laufenden Garten- und Versorgungsaufträgen. Erst aus den konkreten Spuren weitere Prioritäts- oder Abbruchregeln ableiten. Danach P2 mit Ressourcenregeneration und kontrollierter Historienbegrenzung angehen.
