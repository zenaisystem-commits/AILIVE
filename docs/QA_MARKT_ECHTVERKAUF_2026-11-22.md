# QA – Echter Marktverkauf und Kaltstart (22.11.2026)

## Gegenstand

Eine einzige aktive Testwelt. Die vorhandene Haushaltsgruppe baut einen Marktstand auf ihrem gültigen Bauplatz, holt ein Lieferantenangebot ein, beschafft Material, arbeitet am Bau, liefert Lebensmittel, eröffnet freiwillig eine Verkaufsschicht und tätigt einen tatsächlichen Verkauf. Danach werden Waren, Geld, Arbeits- und Verkaufshistorie, späterer Verzehr sowie ein SQLite-Kaltstart geprüft. Keine KI-API. Dieser Test ist **teilweise kontrolliert** (Bauvorschlag, Zustimmungen und Baubereitschaft werden im Test ausgelöst); Käufer, Verkäufer und Verkauf selbst werden nicht von außen befohlen.

## Durchgeführte Ausgangsabnahme (unveränderter Produktionscode)

- `node --test simulation/sandbox-web/local-market-integration.test.mjs`: **1/1 PASS** nach **222,191 Sekunden** (TAP-Gesamtdauer 222,560 Sekunden).
- Verkauf bei Simulationsminute **2318**, `MarketSaleCompletedV1`, echte Journal-Sequence **13289**, Käuferin `mia`, Verkäuferin `sarah`, Lebensmittel `bread`, Preis **225 Cent**, Verkäufervergütung **25 Cent**. (Beleg aus SQLite-Ereignisjournal während des Testlaufs.)
- Die Versorgung hatte eine tatsächliche Marktlieferung; nach dem Verkauf wurde das Brot laut Simulations-Lebenshistorie bei Minute **2645** gegessen.
- Der Test prüft anschließend identische Markt-, Lebens- und Haushaltszustände nach Kaltstart sowie die identische Dashboard-Projektion. **Beide Tests bzw. Zustände wurden im erfolgreichen Lauf geprüft.**

## Verstärkte Regressionsabsicherung

- FULL-Testprofil erhält einen separaten `market-integration`-Schritt mit 360 s Timeout, getrennt vom kurzen `market`-Vertragsschritt. TAP-Auswertung muss den realen Test zählen.
- Die Simulation hat zusätzlich eine **doppelte Kassenbuchung bei Wiederholung derselben ursprünglichen Transaktions-ID** zu verwerfen. Der Test verwendet den echten `causationId`-Wert des Journalereignisses statt eine erfundene zweite Transaktion.
- Ein neuer Test des Testläufers prüft, dass der FULL-Schritt nicht vergessen oder mit den kurzen Unit-Tests verwechselt wird.
- **Finale verschärfte E2E-Abnahme (gleicher Produktionscode, zusätzliche Doppelbuchungs-Gegenprobe):** `npm --prefix simulation run test:local-market:integration` **1/1 PASS**, **296,154 Sekunden** Testdauer (TAP-Gesamt **296,722 Sekunden**). Dieselbe tatsächliche Verkaufskette, Verzehr und ein vollständiger SQLite-Kaltstart inklusive Marktdaten-/Haushalts-/Lebenszustandsvergleich. Der erneute Kauf mit Originalschlüssel lieferte `duplicate: true`; Weltversion, Waren und Konten blieben unverändert.

## Weitere Abnahme auf dieser Ausgabe

- QUICK-Testprofil: **31/31 Schritte, 355/355 Tests PASS**, `test-reports/latest-quick.json` (lokaler Lauf, niemals als FULL umetikettieren).
- TypeScript-Build, Runtime-Fingerabdruck, Architekturgrenzen, Dispatcherbesitz und Projektvertrag: **PASS**.
- Neuer Testläufer-Schutz gegen versehentliches Entfernen des Markt-End-to-End-Schrittes: **5/5 Tests PASS**.

## Grenzen

Dies ist noch **kein** Nachweis für mehrere Startseeds, eine komplett autonome Erstgründung des Marktstands oder ein bestandenes FULL-Gesamtprofil. Auch keine allgemeine Sicherheit gegen fremden Code im Node-Prozess.
