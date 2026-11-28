# AI Living World – Abschnitt 1: bestätigte Alltagserlebnisse (20.11.2026)

## Ziel und Umfang

Die bestehende private `domain-memory.ts`-Domäne verarbeitet nun **ausgewählte tatsächlich bestätigte** Haushaltsereignisse. Keine neue Welt, keine neue Datenbank, keine zusätzliche LLM-Anfrage, keine neue Planung oder Reflexionsmechanik.

## Änderungen im tatsächlichen Code

- `simulation/src/core/house-experience.ts`: reine, begrenzte Zuordnung der **korrekten Event-Typen** zu Erlebnissen:
  - `LifeFoodChangedV1` mit `entry.kind='EAT'` → eigene Mahlzeit;
  - `GardenChangedV1` mit `record.type='ATE'` → Mahlzeit aus Gartenbestand;
  - `GardenChangedV1` mit `record.type='STORED'` → fertig eingelagerte Ernte;
  - `WaterChangedV1` mit `entry.kind='DEPOSITED'` → Wasser tatsächlich im Haushaltstank;
  - `LivelihoodCompletedV1` → abgeschlossener, bezahlter Auftrag.
- `queueExperience` legt die private Episode mit **Source-Event-ID, Evidenz, Besitzer, Zeit, Thema, Wichtigkeit und Valenz** über die bestehenden verpflichtenden `NpcObservedV2`/`PrivateMemoryAddedV2`-Folgeereignisse an. Keine Erinnerung für bloße `TAKE`, `PICKED`, `INTERRUPTED`, `WORKED`, Annäherung oder KI-Absicht.
- `DomainMemoryConfig.ruleVersion=3` wird **nur in neuen V4-Hauswelten** aktiviert. Historische Versionen 1/2 behalten ihr Verhalten. Der V3-Zustand übernimmt die validierte begrenzte Entwicklungsprojektion aus Version 2; personenbezogene Abfragen bleiben privat.
- `house-seed-compat.mjs` erkennt zusätzlich die frühere Navigations-V4-Konfiguration mit Gedächtnis-V1 anhand des **exakten gespeicherten Seeds** und öffnet sie unverändert, statt sie still zu migrieren.
- Die Host-Bundlevalidierung erlaubt neue verpflichtende private Folgeereignisse genau für die V3-Wasser-/Arbeitserfolge; Befehlsursprung und Belegfolge bleiben überprüft.

## Geprüft (bewusst kleiner Testumfang)

1. `npm --prefix simulation run build` – erfolgreich.
2. `node --test simulation/sandbox-web/house-experience.test.mjs` – **4/4**: Ereigniszuordnung inkl. Negativfälle, explizite Regelversion, Wiederöffnung einer historischen V4-SQLite, echte Mahlzeit mit privater Erinnerung und vollständig verifiziertem Journal (Seed 73; erste bestätigte Mahlzeit binnen 120 simulierten Minuten).
3. `node --test simulation/tests/domain-memory.test.mjs` – **7/7** historische Gedächtnisprüfungen. Eine Erwartung wurde nur von der nun erlaubten Version 3 auf die weiterhin ungültige Version 4 angehoben.
4. `node --test simulation/tests/replay-local-cow.test.mjs` – **1/1** gezielte COW-Replay-Parität.

**Nicht getestet**: umfassende Kern-/Dashboard-/Mind-Suiten, 72h × 3 Seeds, über Tage abgeschlossene Garten- und Wasseraufträge sowie längerfristige Gedächtniskonsolidierung im aktiven Alltag. Der Ereignis-Mapping-Test bestätigt die Quellenzuordnung; ein vollendeter mehrtägiger Wasser-/Garten-Durchstich ist noch kein Praxisnachweis. Keine externen Provider-Requests.

## Was ausdrücklich noch fehlt

Die Erinnerungen werden **noch nicht** an Mind-Prompts, Tagesplanung oder Reflexion weitergegeben; ihre spätere Verhaltenswirkung ist deshalb nicht als fertig zu behaupten. Weitere Erlebnisquellen (Fehlschläge, Hygiene, soziale Folgen) bleiben eigene kleine Entwicklungsschritte. Alle bisherigen Spiel-/Testdatenbanken werden unverändert auf ihrer damaligen Semantik gehalten; das Release-ZIP enthält keine Weltdatei.

## Nächster Abschnitt

Gezielter privater Recall im vorhandenen `cognition-bridge.mjs` – nur eigene bestätigte Erfahrungen, streng begrenzt; zuerst ein kurzer Prompt-/Datenschutztest. Anschließend Entscheidungsprioritäten statt wiederholter Kompletttests.
