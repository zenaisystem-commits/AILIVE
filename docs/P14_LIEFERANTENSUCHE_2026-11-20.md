# P14 – Journalisierte Lieferantensuche (20.11.2026)

## Grundlage
Aufbau auf dem gelieferten P13-Stand. Genau eine kanonische Simulationswelt, ein WorldStore und ein SQLite-Journal. Kein Reset, keine neue Stadt-/Handelsdatenbank, keine automatischen Händlerfiguren.

## Umgesetzt
- **Optionale Suche:** Nach einem genehmigten `Haendlerkontakt|v1|...`-Vorschlag kann ein freier, berechtigter Bewohner die Suche selbst anstoßen (`TRADE_SEARCH`). Sie ist nicht verpflichtend; dringende Bedürfnisse und bestehende Aufgaben gehen vor.
- **Kanonischer Event:** `COMMUNITY_SEARCH_SUPPLIER` → `CommunitySupplierSearchRequestedV1`. Daten liegen im optionalen `communityConsent.supplierSearches` und sind per SQLite/Journal-Replay reproduzierbar.
- **Strikte Schranken:** Nur genehmigter Fachhändler-Vorschlag, gültiger Bewohner, aktuell wirklich angebotene Wahl, unveränderte Weltversion, eine Suchanfrage pro genehmigtem Vorschlag. Ungültige Payload, vorzeitige Versuche und Wiederholungen werden abgewiesen.
- **Mind-Bridge:** Das bestehende Entscheidungsmodell kann `TRADE_SEARCH` wählen. Lokal geprüfter Mock; **kein echter Provideraufruf** und keine API-Kosten.
- **Readmodel:** `/api/settlement/development` zeigt Initiator, Simulationsminute und `SEARCH_REQUESTED_NO_VERIFIED_LEAD`.
- **HTTP:** `POST /api/settlement/traders/search` mit `actorId`, `proposalId`, `expectedVersion`, `idempotencyKey` (`trade-search-...`).

## Wichtige Grenzen
- `SEARCH_REQUESTED_NO_VERIFIED_LEAD` bedeutet **nur**, dass ein Bewohner einen dokumentierten Suchauftrag begonnen hat. Es ist **keine** tatsächliche Kontaktaufnahme oder bestätigte Händlerantwort.
- Es existiert weiterhin **kein Lieferant mit eigenen Entscheidungen oder Angeboten**. Kein Händlerbestand, Preisangebot, Materialzugang, Transportsystem, Baurezept oder neuer Bauzustand wurde erzeugt.
- **Keine autonomen Kontaktversuche im Offline-Regelmodus**: Ohne Mind-Provider entstehen diese freiwilligen Handelsentscheidungen nicht selbsttätig.
- Die bisherige Abstimmung setzt weiterhin Zustimmung aller Bewohner voraus; eine spätere Governance-Entwicklung ist ein eigener Schritt.

## Gezielte Prüfung
- TypeScript-Kompilierung erfolgreich.
- Runtime-Fingerprint aktualisiert, danach erfolgreich geprüft (105 Module).
- `cd simulation && node scripts/verify-current-world.mjs` erfolgreich.
- `node --test simulation/sandbox-web/supplier-search.test.mjs simulation/sandbox-web/trade-deliberation.test.mjs simulation/sandbox-web/settlement-development.test.mjs simulation/sandbox-web/market-projects.test.mjs simulation/sandbox-web/current-world.test.mjs`: 14/14 Tests bestanden.
- Durchgängiger Suchablauf (mit lokalem Mind-Mock), negativer Vorabversuch, keine erfundenen Waren/Anbieter, SQLite-Cold-Reopen und identischer State-Hash geprüft.
- Kein 72-Stunden-Multiseed-Langlauf und kein externer Provider-E2E in P14.

## Nächste sinnvolle Lieferung
Ein echter, zeitlich modellierter **Lieferantenfund** benötigt verifizierbare Informationsquellen: entweder eine kanonische, begrenzte Bevölkerung mit autonomem Händler und eigenen Beständen/Preisen **oder** eine explizite externe Gegenpartei. Erst darauf darf ein verbindliches Angebot und nach tatsächlicher Annahme eine wirtschaftliche Transaktion folgen. Die P14-Suche ist die journalisierte Vorstufe, nicht die Antwort.
