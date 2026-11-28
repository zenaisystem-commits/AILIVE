# AI Living World – P1c: Grundbedürfnisse unterbrechen laufende Aufgaben

Stand: 20. November 2026 · Ausgangspunkt: `AI_Living_World_P1b_2026-11-20.zip`.

## Ziel und technische Grenze

**Eine begonnene freiwillige Tätigkeit darf eine notwendige Mahlzeit oder Toilettennutzung nicht dauerhaft verhindern, und eine kurze Unterbrechung darf bereits bestätigte Arbeit oder getragene Lebensmittel nicht stillschweigend löschen.** Das gilt für bezahlte Aufträge, Gartenarbeit und Nachschubtransporte. Die Regeln greifen im **bestehenden** Node-Host. Der kanonische `WorldStore` behält die Autorität über Wege, Anwesenheit, Nahrung, Arbeitsminuten, Geld und Journaleinträge. Es wurde keine weitere Welt, kein Task-Speicher und kein neues Domain-Event eingeführt.

## Umsetzung

1. **Gemeinsamer, rein lesender Unterbrechungsgrund** (`simulation/sandbox-web/task-interruption.mjs`): tatsächliche Toilettennutzung/-reservierung, Blasendrang, Hygiene und Hunger bestimmen eine `CARE`- oder `FOOD`-Unterbrechung. Die vorhandene Hungergrenze von 78 wird nicht neu definiert. Eine noch nicht aktive Wegbewegung kann danach neu geplant werden; ein bereits in Ausführung befindlicher `MOVE_LOCAL`-Pfad kann zurzeit nicht mitten im Schritt abgebrochen werden.
2. **Bezahlte Arbeit** (`livelihood-policy.mjs`): Eine kritische Bedarfslage wird nicht mehr automatisch mit `LIVELIHOOD_CANCEL` beantwortet. Die bestätigten Minuten bleiben in `livelihood.active.creditedMinutes`. Solange eine Person noch auf dem Weg zum Schreibtisch ist, haben Grundbedürfnisse Vorrang. Eine **bereits physisch am Arbeitsplatz angekommene** Person darf einen kurzen Auftrag bei nichtkritischem Hunger unter 90, Blasendrang unter 92 und Hygiene über 43 beenden. Ein kritisches Bedürfnis pausiert auch diese Arbeit. Ein tatsächlich nicht mehr erreichbarer Schreibtisch kann nach 180 Minuten ohne bestätigten Fortschritt weiterhin zur autorisierten Stornierung führen. Der Host lässt pausierte Arbeiter bei berechtigtem Bedarf wieder zur Toilette bzw. zum Essen; sie können danach zum Arbeitsplatz zurückkehren.
3. **Garten** (`garden-policy.mjs`): Freiwillige Arbeit pausiert, statt bei Hunger 78 sofort `GARDEN_RELEASE` auszulösen. Die vorhandenen `workedMinutes` bleiben erhalten. Ein ausgelassener Beobachtungsschritt wird bei Rückkehr nicht gutgeschrieben. Bereits getragene Ernte bleibt beim Träger oder wird per normalem `GARDEN_HANDOVER` übergeben. Fehlt **jede andere essbare Nahrung**, wird die Ernte zunächst tatsächlich zur Küche gebracht, statt ihre einzige verfügbare Quelle zu blockieren. Echte dauerhafte Unzugänglichkeit kann weiterhin einen expliziten Abbruch rechtfertigen.
4. **Nachschub** (`food-supply-policy.mjs`): Ein Träger mit bereits abgeholter Ware kann bei erreichbarer eigener Nahrung unterbrechen. Der gebuchte Transportauftrag und die Menge bleiben erhalten. Wenn sonst kein Essen vorhanden ist, muss die ausstehende Lebensmittellieferung weiterlaufen. Die bisherige 120-Minuten-Freigabe für *noch nicht abgeholte* Ware bleibt bestehen.
5. **Host-Zusammenspiel** (`server.mjs`, `resident-food-policy.mjs`): Essen und persönliche Hygiene sind für bewusst pausierende Aufgabenträger nicht mehr pauschal durch den allgemeinen `occupied`-Filter gesperrt. Vorräte werden weiterhin bei der Ausführung vom WorldStore geprüft. Der normale Host darf eine berechtigte Toilettenreservierung trotz bestehendem Arbeitsauftrag vornehmen.

## Ausgeführte fokussierte Prüfungen

- `task-interruption.test.mjs`: vier neue Prüfungen, darunter **echter 60-Minuten-P07-Hostlauf** mit autorisierter Arbeitsannahme, tatsächlich gegessener Mahlzeit, beibehaltenem aktiven Auftrag und bitgenau gleichem `world.verify()`-Beleg nach kaltem Wiederöffnen. Ein separater Fachtest führt drei geleistete Gartenminuten über eine belegte Mahlzeit hinaus fort, ohne ausgefallene Minuten fälschlich zu kreditieren. Weitere Tests prüfen die beibehaltenen Arbeitsminuten im Policy-Zweig und die Lieferung der **letzten** Lebensmittel bei leerem Kühlschrank.
- `livelihood.test.mjs`: sechs Tests; beide realen Grundrisse P06 und P07 liefern weiterhin 25 bestätigte Minuten, 24 € und identische Prüfergebnisse nach Wiederöffnen.
- Ergänzend: `garden-need-priority.test.mjs` (15), `garden-handover.test.mjs` (5), `task-recovery-policy.test.mjs` (7), `resident-task-arbiter.test.mjs` (4), `social-food-dispatch.test.mjs` (2), `food-supply-priority.test.mjs` (2), `restart-determinism.test.mjs` (1). **46 fokussierte Tests bestanden, 0 fehlgeschlagen**, in separaten gezielten Läufen einschließlich der finalen Wiederholungen.
- Build-Fingerabdruck sowie Prüfung der Paketgrenze und aktiven Welt werden unverändert kontrolliert. Keine Änderung an TypeScript-Fachdomänen oder ausgeliefertem `simulation/dist`.

## Bewusste Grenzen

- „Pause“ ist hier ein **aus den aktuellen Bedürfnissen abgeleiteter Hostzustand**, kein eigenes persistiertes Pausen-Event oder neuer Domain-Auftrag. Die bestätigten Fachzustände und Journaleinträge sind weiterhin dauerhaft. Ein abgebrochener Auftrag erzeugt nach wie vor das vorhandene Abbruchereignis; bisherige alte Events werden nicht uminterpretiert.
- Eine **bereits gestartete** lange lokale Wegbewegung ist noch nicht vorzeitig umleitbar; die Person kann erst nach Ende oder Scheitern des aktuellen Weges neu reagieren. Eine echte navigationsseitige Unterbrechung benötigt eine eigene autorisierte Bewegungskorrektur samt Journal-/Replay-Test.
- Kein allgemeiner Fairness-/Langlaufbeweis: Weiterhin offen sind fehlende regenerative Nahrungsquellen, blockierte Sanitärzugänge, Lebenszeitgrenzen in Historien und dauerhafte wirtschaftliche Selbstversorgung. Für P2 sollte die Simulation insbesondere Verzögerungen zwischen erreichbarer Mahlzeit und Verzehr sowie bei mehrfach unterbrochenen Aufträgen messen.
- Es wurden **keine vorhandenen Nutzerdatenbanken geöffnet, überschrieben oder migriert**; der Persistenztest verwendet ausschließlich eine eigene temporäre SQLite-Welt. Kein 72h-Multiseed- oder Provider-Test.

## Tests reproduzieren (im Projektstamm)

```bash
node --test --test-concurrency=1 simulation/sandbox-web/task-interruption.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/livelihood.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/garden-need-priority.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/garden-handover.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/task-recovery-policy.test.mjs
node --test --test-concurrency=1 simulation/sandbox-web/food-supply-priority.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```
