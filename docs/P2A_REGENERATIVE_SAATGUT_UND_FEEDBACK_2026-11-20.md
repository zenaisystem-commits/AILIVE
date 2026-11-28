# P2a – begrenzter Saatgutkreislauf und Bewertung des externen Reviews

**Stand:** 20.11.2026 · **Basis:** `AI_Living_World_P1d_2026-11-20.zip` · **eine Welt, keine Migration, keine Nutzer-SQLite verändert.**

## 1. Umsetzung: eine reale Portion zu Saatgut umwidmen

Der ursprüngliche Garten startete mit sechs Samen. Nach sechs Aussaaten war Schluss, selbst wenn Ernte im Kühlschrank lag. Jetzt kann ein freier Bewohner **aus einer tatsächlich eingebrachten Gemüseportion genau einen neuen Samen gewinnen**. Es wird kein Lebensmittel und kein Saatgut aus dem Nichts erzeugt.

- Neue NPC-Aktion `GARDEN_SAVE_SEED` verlangt einen gültigen Bewohner, freie Hände bzw. keine laufende konkurrierende Aufgabe, die **echte Anwesenheit am Küchenvorrat**, nichtkritischen Hunger, mindestens **zwei eingelagerte Portionen** und freie Saatgutkapazität.
- Verifiziertes `GardenChangedV2`-Ereignis `SEED_SAVED`: `stored -= 1`, `seeds += 1`. Alte `GardenChangedV1`-Ereignisse bleiben semantisch unverändert.
- Die Gartenbilanz berücksichtigt die tatsächlich verbrauchten Ernteportionen für Saatgut und prüft Ernte, Lager, Konsum, getragene Ware und Samen zusammen. Das zusätzliche Ereignis kann eine eigene private Erinnerung erzeugen.
- Der bestehende Arbiter erkennt die Möglichkeit, **wenn keine Samen mehr übrig sind**, Gemüse vorhanden ist und ein Beet bepflanzt werden könnte. Die Figur wählt über die bestehende Garten-Policy einen erreichbaren Küchenweg und muss dort die Aktion wirklich ausführen. Kein zweiter Planner, keine erzwungene Hausentscheidung.
- Verdeckten Altfehler behoben: Bei `seeds = 0` wurde ein noch gar nicht bepflanztes Beet wegen `null + 30` fälschlich als Pflegeaufgabe angeboten. TEND erfordert jetzt explizit eine vorhandene Aussaat.

**Reale Grenze:** Das macht nur die **Samen** erneuerbar, nicht die Versorgung des Haushalts tragfähig. Bei zwei Beeten, 4 Portionen pro Ernte und 2.880 Minuten Wachstumszeit sind rechnerisch höchstens **4 Bruttopotionen/Tag**, nach einer Saatgutportion pro Ernte **3 essbare Portionen/Tag** (= ca. 84 Hungerpunkte pro Tag). Der nominelle Bedarf der sechs Personen steigt um ca. 288 Hungerpunkte/Tag. Saison, Bodenfruchtbarkeit, Wasserkosten, Verderb und Saatgut-Verarbeitung sind noch nicht simuliert. Außerdem bleibt der harte `garden.records`-Deckel bei 512 – ein *dauerhafter* unendlicher Garten ist damit **noch nicht** möglich. Der normale Markt und die sechs bezahlten Aufträge bleiben ebenfalls endlich.

## 2. Minimaler Testnachweis

Unter Node 22.16.0 (mit `node:sqlite`):

- `garden-seed-cycle.test.mjs`: zwei neue Tests, darunter **sechs tatsächliche** Pflanzen-/Pflege-/Ernte-/Einlagerungszyklen im Domain-Szenario, anschließend ein real bilanziertes Saatgutereignis und eine siebte Ernte. Dazu ein Arbiter-/Garten-Policy-Test mit realer P07-Karte und simulierter Ankunft an der Küche. Dieser Policy-Test mockt die Ausführung; er ist **kein echter 7-Zyklen-Langlauf des Node-Hosts**.
- Dazu gezielt `garden.test.mjs`, `resident-task-arbiter.test.mjs`, `house-experience.test.mjs`, `restart-determinism.test.mjs`: zusammen **15/15 bestandene Tests** (aus dem kombinierten fokussierten Lauf vor der letzten Testpräzisierung; die beiden neuen Tests wurden anschließend einzeln erneut bestanden).
- TypeScript kompiliert; `tools/check-runtime-build.mjs` (**106 Module**), `simulation/scripts/verify-boundary.mjs` und `verify-current-world.mjs` bestanden. Alle Änderungen wurden im ausgelieferten `simulation/dist` und im Fingerabdruck aktualisiert.
- **Nicht durchgeführt:** Gesamt-Testbaseline, automatischer 72h-Langlauf, tatsächlicher 7-Zyklen-Hostlauf, echter Provideraufruf, UI-Abnahme.

## 3. Bewertung des beigefügten Reviews von P1c

Das Urteil **„solider deterministischer Prototyp, langfristige Gesellschaftssimulation nur teilweise fertig“** ist angemessen. Allerdings wurde ausdrücklich **P1c** untersucht; dieses Review ist **kein Audit von P1d oder P2a**.

| Aussage im Review | Einordnung nach Codeabgleich |
|---|---|
| Start, SQLite-Journal und WorldStore funktional | Durch Code, Build und gezielte Neustarts gestützt; keine pauschale Langzeitgarantie. |
| Aktuelle `MOVE_LOCAL`-Wege nicht unterbrechbar | **Überholt:** P1d implementierte `INTERRUPT_LOCAL` / `LocalMoveInterruptedV1` mit Gründen und Resume-Aufgaben. |
| Nora in altem 540-Minuten-Lauf bei Hunger 100 | Historischer Messpunkt; nach P1b–P1d nicht ungeprüft als aktuelles Ergebnis übernehmen. 72h-Nachweis weiterhin offen. |
| Endliche Nahrung/Ökonomie | **Richtig.** P2a regeneriert nur Saatgut unter Materialverlust; der Haushaltsbedarf ist damit noch nicht gedeckt. |
| Verteilte Dispatcher → gemeinsame Utility-Wahl | **Architektonisch plausibel**, aber kein Anlass für sofortigen großflächigen Umbau. Zuerst beobachtete Zielkonflikte als konkurrierende *ausführbare* Optionen einer Person vereinheitlichen; laufende Aufträge bleiben fachlich autorisiert. |
| Historienlimits / Array-Cursor | **Kritischer Punkt:** Garten 512, Nahrung 1024 und weitere Grenzen bleiben. Vor Rolling Windows sind stabile Cursor und überprüfbare Salden nötig; einfach abschneiden würde Replay bzw. Intent-Zuordnung gefährden. |
| KI-Schicht nur mit Mocks geprüft | Ein Live-Provider-End-to-End-Test ist weiterhin **nicht belegt**. `mind/service.mjs` trägt `inputTokens:0, outputTokens:0` ein, mit explizitem Kommentar: *unmeasured*, nicht kostenlos. Echte Kostenzahlen nicht vortäuschen. |
| Relevanz-Memory, Reflection, Dialog, Skills | Sinnvolle Produktziele, aber erst nach einem robusten Alltag und prüfbaren sozialen Folgen. Erinnerungen müssen in tatsächlichen eigenen Wahrnehmungen/Ereignissen verankert bleiben. |
| Storyteller / künstliche Ereignisse | **Vorsicht:** Ein Regisseur, der gewünschte Ergebnisse erzwingt, widerspräche der offenen Simulation. Nur kausal legitime externe Einflüsse, einschließlich Ausbleiben von Ereignissen. |
| Asynchrone KI und LOD-Stadt | Später nützlich; asynchrone Antworten benötigen Versionsprüfung, Timeout, Idempotenz, Budgetgrenzen. LOD erst bei echtem räumlichem Wachstum. |
| Frontend-/Backend-„Altlasten“ löschen | Nicht ohne Nutzungs-/Startpfad-Audit; die parallele React/FastAPI-Oberfläche ist ein realer optionaler Pfad, keine automatisch zu löschende Altlast. |

### Ab jetzt sinnvolle Reihenfolge (mit kleinen Sicherheitsgates)

1. **P2b – Historien ohne künstlichen Lebenszeit-Stop:** zuerst Garten, dann Nahrung. Stabile Ereignisreferenzen und Salden; alter Replay exakt erhalten. Nur fokussierte Alt-/Neujournal-Tests.
2. **P2c – Engpass quantitativ schließen:** verfügbare Ernährung in Portionen, Zeit und Fläche rechnen; aus vorhandenen Alternativen eine realistisch wiederholbare Versorgung ableiten und auf Material-/Zeitkonkurrenz testen. Keine „magisch“ nachfüllende Marktquelle.
3. **P3 – echte soziale Folge:** Nachweis: Ein bestätigter Kontakt verändert unter gleichem Bedarf die nächste Partner-/Hilfeentscheidung. Nicht nur neue Textdialoge produzieren.
4. **KI-Slice (wenn nutzerseitig Credentials und Kostenlimit bereitstehen):** reale Token-Telemetrie, je ein streng begrenzter Provider-End-to-End-Test und nachvollziehbarer Offline-Fallback. Keine Schlüssel in ZIPs oder Logs.
5. **Nach den konkreten Korrekturen:** 72h-Multiseed-/Cold-Reopen-Gate als separates Integrationsereignis, nicht nach jedem kleinen Commit die gesamte Suite.

### Reproduzieren (Projektstamm)

```sh
node --test --test-concurrency=1 simulation/sandbox-web/garden-seed-cycle.test.mjs simulation/sandbox-web/garden.test.mjs simulation/sandbox-web/resident-task-arbiter.test.mjs simulation/sandbox-web/house-experience.test.mjs simulation/sandbox-web/restart-determinism.test.mjs
node tools/check-runtime-build.mjs
(cd simulation && node scripts/verify-boundary.mjs && node scripts/verify-current-world.mjs)
```
