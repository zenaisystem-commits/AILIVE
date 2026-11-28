# P0 · Marktstand – Kaufgelegenheit und Beobachtbarkeit

**Stand: 20. November 2026.** Fortsetzung des gelieferten P07-Stands, keine neue Welt, keine Migration und keine Änderung an gespeicherten SQLite-Dateien.

## Reproduzierbarer Befund im Quellcode

Die bisherige Schichtentscheidung betrachtete Bewohner ab Hungerwert **56** als potenzielle Käufer. `MARKET_BUY` wird durch die automatische Einkaufspolitik aber erst ab **64** erwogen. Hunger steigt nach `HUNGER_POINT_MINUTES=30` nur einen Punkt je 30 Simulationsminuten. Die Lücke beträgt damit im ungünstigen Fall 240 Simulationsminuten, während eine geöffnete Verkaufsschicht nur 90 Minuten dauert. Schichten konnten also beginnen, ohne dass rechtzeitig ein plausibler Kunde zu erwarten war.

## Anpassungen

- Die freiwillige Schicht nutzt nun dieselben **bereits aktuell erfüllten** Käufer-Voraussetzungen wie der Einkauf: Hunger, eigenes Guthaben, freies Inventar, verfügbare Ware, bestehende Tätigkeiten, körperliche Bedürfnisse, erreichbarer Thekenplatz und der Vergleich mit der kostenlosen Küche.
- Kauf und freiwillige Schicht beziehen sich auf denselben read-only Kandidatenplan. Es entstehen dadurch weder Transaktionen noch Reservierungen außerhalb des WorldStore. Echte `MOVE_LOCAL`- und `MARKET_BUY`-Kommandos bleiben unverändert autorisiert und journalisiert.
- Freiwillige werden nur im verfügbaren Zustand vorgeschlagen; Verkäufer müssen weiterhin tatsächlich am Verkaufsplatz ankommen.
- Der Markt-Read-Model liefert zusätzlich `acceptedAt`, `openedAt`, `shiftEndsAt` und `lastSale` aus bestätigten Schichten beziehungsweise Verkäufen. Das Dashboard zeigt dazu ein aufklappbares Prüfdetail.

Die strengere Schichtprüfung kann zu **weniger** Öffnungen führen, wenn niemand gleichzeitig Hunger, Geld und einen sinnvolleren Weg zum Markt besitzt. Das ist kein Fehlernachweis und darf nicht durch künstliche Verkäufe ersetzt werden.

## Tatsächlich ausgeführte Tests

- `npm --prefix simulation run build`: **PASS**.
- `node tools/check-runtime-build.mjs`: **PASS**, 110 Buildmodule.
- `npm --prefix simulation run test:local-market:smoke`: **3/3 PASS**. Verwendet den wirklichen P07-Grundriss und dieselbe Weg-Vorschau; die WorldStore-Submission wird in diesen Tests **nur aufgezeichnet**, nicht journalisiert.
- Zwei vorhandene gezielte Fachtests für Bauvoraussetzungen sowie Waren-/Geldbilanz: **2/2 PASS**.
- `node --test dashboard/semantics.test.mjs`: **3/3 PASS**.

Der längere Test `a P07 household builds, stocks and runs its first market and replays the sale` wurde mit einem Zeitlimit von 180 Sekunden begonnen, aber nicht erfolgreich abgeschlossen. **Damit sind weder ein erster autonomer Haushaltskauf noch SQLite-Kaltstart/Replays des ersten Verkaufs als PASS nachgewiesen.**

## Nächste ehrliche Abnahme

1. P07-Langlauf gezielt instrumentieren: Minuten des Baus, Lieferungen, erste Guthaben, Buyer-/Seller-Positionen und abgeschlossene `MarketSaleCompletedV1`-Ereignisse erfassen, ohne die Welt zu verändern.
2. Wenn unter normalen Entscheidungen keine Käufer-Gelegenheit entsteht, anhand der tatsächlichen Ereignisse prüfen, ob Guthabenverteilung, Aufenthalt im Hof, Bedürfnisse oder die Wegeabwägung die Ursache sind. Keine erzwungenen Verkäufe als Ersatz für Autonomie.
3. Nach erstem bestätigtem Verkauf Inventar, Gemeinschaftskasse, beide Wallets, Lager und Beleg vergleichen und nach SQLite-Kaltstart und vollem Journal-Replay dieselben Werte prüfen.
4. Danach erst P1 für die verknüpfte Karte, Bewohnerinspektion und Chronik fortführen.

**Ausführen:** `npm --prefix simulation run test:local-market:smoke` für den kurzen Check. Der bestehende vollständige Bauszenario-Integrationstest bleibt unter `npm --prefix simulation run test:local-market` erreichbar und ist ausdrücklich die noch offene Abnahme.
