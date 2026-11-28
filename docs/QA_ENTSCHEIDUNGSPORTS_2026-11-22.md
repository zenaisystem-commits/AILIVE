# QA – Zuständigkeitsports für Siedlung und Haushaltsbeschaffung

**Datum:** 22. November 2026 · **Basis:** unveränderte kanonische Welt, keine neue Welt-Version und keine neuen Ereignisschemata.

## Tatsächlich ausgeführt

- `node tools/check-architecture.mjs`: PASS, 272 Produktionsdateien, keine gemeldeten Importgrenzenverletzungen.
- `node tools/check-dispatcher-contract.mjs`: PASS, neun registrierte Entscheidungs-Einstiegspunkte, kein zweiter Produktionsbesitzer.
- `node tools/check-scoped-authority.mjs`: PASS, bestehende Governance-Grenze.
- `node tools/check-decision-ports.mjs`: PASS, Host-Verdrahtung und statische Blattgrenzen für Siedlung und Beschaffung.
- `node --test simulation/sandbox-web/decision-world-ports.test.mjs tools/check-decision-ports.test.mjs`: **10/10 PASS**, inklusive fremder Kategorien, fremder Bewohner, unbekannter Operationen, zusätzlicher Befehlsfelder, ausgedehnter Policies und Umgehungsversuche über den Server.
- `npm --prefix simulation run build`: PASS (TypeScript 5.9.3, unverändertes kanonisches Domain-Modell).
- `node tools/check-runtime-build.mjs`: PASS (125 Runtime-Module).
- `node tools/test-runner.mjs --profile quick`: **29/29 Prüfschritte, 342/342 Tests bestanden, 0 Fehler**; ununterbrochener Lauf, letzter Abschluss 2026-11-21T23:36:46Z. Bericht: `test-reports/latest-quick.json` (lokale Prüfung; Testreports sind aus dem Distributions-ZIP ausgeschlossen).

## Nachgewiesene Laufzeitwirkung

1. Im produktiven Server wird `dispatchSettlementDecisions` ausschließlich mit `settlementPort` aufgerufen, `dispatchHouseholdProcurement` mit `procurementPort`, und `dispatchGovernance` weiterhin mit `governancePort`.
2. Zwei getrennte, kopierte Read-Projektionen, gebundene NPC-Aktionen und konkrete Haushaltskontrollen; nicht freigegebene Methoden existieren auf den Ports nicht.
3. Befehle mit falscher Kategorie, Identität, Aktion, Form oder sachfremdem Gemeinschaftsvorgang werden abgewiesen, bevor das Weltjournal sie sieht. Der kanonische WorldStore entscheidet weiterhin endgültig über Zulässigkeit, Spielstandversion, Ressourcen und Zustimmung.
4. Bestehende Projektvertrags-, Stadt-Initiative-, Eko-/Mind- und Arbeits-Tests bestehen im selben Schnelllauf.

## Nicht nachgewiesen und ausdrücklich offen

- **Keine** universelle Isolation des gesamten `server.mjs`, der lokalen Markttransaktionen, des Bau-Executors, externer Besuchsverwaltung oder aller anderen Dispatcher.
- Keine echte geografische Polizeibezirks-Rechtevergabe, kein neues Händler-Lizenzsystem; die Beispiele sind technische Scope-Tests, keine Spielfeatures.
- Noch keine getrennten minimalen DTOs für sämtliche Settlement-Hilfsfunktionen. Einige lese-spezifische Abfragen benötigen derzeit relativ breite, aber kopierte Projektionen.
- Kein Langzeitbeweis einer neuen gesellschaftlichen Emergenz, kein automatisches Abschalten der bisher aktiven Bau-/Wahl-Automatismen, keine neue Eko-Integration.
- Der **vollständige FULL- und Multi-Seed-/Mehrtagelauf** ist eine eigene ausstehende Abnahme; das QUICK-Ergebnis wird nicht dafür umetikettiert.

Die detaillierte Zugriffsmatrix und die Regeln für zukünftige Zweige stehen in `docs/ZUSTAENDIGKEITSGRENZEN.md`. Quelle der Testzahlen ist der lokal ausgeführte Prüfbericht, nicht ein früherer übernommener QA-Text.

## Zusätzlich bestandener autonomer Bau-Freilauf (finaler Quellstand)

`npm --prefix simulation run test:city-autonomy:freerun`: **1/1 PASS** (52,7 s Laufzeit). Der Test begann mit einer rein als Testvorgabe erschlossenen und vermessenen Stadtfläche; anschließend war **kein Bauvorschlag, keine Stimme, kein Lieferauftrag und kein Arbeitseinsatz manuell ausgelöst**. Die bestehenden Offline-Bewohner erledigten:

- Angebot durch einen Lieferanten und sechs unabhängige Zustimmungen,
- Lieferung tatsächlicher Materialien,
- autonomer Bauvorschlag durch **Mia** und **180 bestätigte Arbeitsminuten** durch Mia,
- Fertigstellung nach **646 Simulationsminuten** auf einem Grundstück im neuen Stadtteil,
- SQLite-Kaltstart mit identischem Weltzustand und identischer, journalbasierter Stadtansicht.

Dies belegt den echten Stadtbau **mit dem neuen Settlement-Port**. Es belegt ausdrücklich **nicht** schon frei entstehende Institutionen oder eine eigenständig beschlossene neue Stadtteilerschließung.
