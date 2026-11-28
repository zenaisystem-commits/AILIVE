# AI Living World – Auftragsalternativen und belegte Abbrüche (20.11.2026)

## Geltungsbereich

Fokussierter Anschluss an die vorhandenen Wasser-, Garten- und Haushaltsrichtlinien der **einen** kanonischen Welt. Keine zweite Welt, keine neue Geometrie, keine neuen KI-Provider, keine Migration und keine Veränderung an regulären Datenbanken.

## Änderungen im Code

1. **Garten, `simulation/sandbox-web/garden-policy.mjs`:** Die Zuordnung und Ausführung eines Beetauftrags akzeptieren jetzt eine vom bestehenden Pfadsucher als erreichbar bestätigte, freie Nachbarkachel. Vor `GARDEN_STEP` wird weiterhin die Distanz zum **wirklichen Beet** geprüft, nicht nur zu einer ausgewählten Zielkachel. Eine bereits besetzte Beetzelle kann einen Arbeitsauftrag nicht allein blockieren. Ist ein nicht liefernder Auftrag trotz fehlender Fortschritte mindestens 180 Minuten lang nicht erreichbar, wird `GARDEN_RELEASE` als autorisierte Aktion vorgeschlagen; ein mit Ernte beladener Lieferauftrag wird nie auf diesem Wege abgebrochen. Die bisherige allgemeine 720-Minuten-Frist bleibt bestehen.
2. **Wasser, `simulation/sandbox-web/house-supply-policy.mjs`:** Wenn die Quelle während Phase `SOURCE` tatsächlich `WELL_EMPTY` oder `DAILY_LIMIT` meldet, schlägt der Host sofort eine begründete `WATER_CANCEL`-Aktion vor, anstatt 180 Minuten sinnlos zu wiederholen. Nach `ROUTE_TIMEOUT` erhält derselbe Auftragnehmer bei nichtkritischem Tankstand eine begrenzte 45-Minuten-Wiederholsperre statt 15 Minuten. Ein anderer verfügbarer Bewohner darf übernehmen; wenn keine Alternative verfügbar ist, wird der normale Wartemechanismus genutzt. In akuten Wasserengpässen wird nicht wegen dieser Sperre gewartet.
3. **Wasser-Domain, `simulation/src/core/domain-water.ts`:** `WATER_CANCEL` darf optional eine der beiden **mit `waterBlock(s)` überprüften** Ursachen `WELL_EMPTY` oder `DAILY_LIMIT` tragen. Der Grund wird im Journal-Ereignis als `PAUSED.reason` abgelegt. Gefälschte Angaben werden abgelehnt. Historische `WATER_CANCEL`-Aktionen ohne Grund bleiben unverändert zulässig und behalten dieselbe Replay-Berechnung.
4. **Gemeinsame Zugangsprüfung, `simulation/sandbox-web/water-station-approach.mjs`:** Eine freie Stations-/Beet-Nachbarkachel wird nur gewählt, wenn sie nicht bereits ein reserviertes Bewegungsziel eines anderen Bewohners ist.
5. **Haushalt, `simulation/sandbox-web/household-procurement-policy.mjs`:** Wenn die erste Bestellung mit einem definierten, tolerierten Verfügbarkeits-/Autorisierungsfehler abgelehnt wird, wird eine alternative vorhandene, bezahlbare Lebensmittelsorte geprüft. Jede einzelne Bestellung läuft weiterhin über die kanonische `HOUSEHOLD_ORDER`-Autorisierung; ein abgelehnter Antrag ändert keine Bestände.

## Minimaler Nachweis

- `npm run build`: **bestanden**.
- `node --test sandbox-web/task-recovery-policy.test.mjs`: **7/7** neue gezielte Tests bestanden (besetztes Beet, Ankunftsprüfung, Vergabe über Nachbarkachel, reservierter Zugang, Brunnenabbruch, unbegründbarer Fehlergrund abgelehnt/Legacy-Verhalten erhalten, Bestellalternative, Freigabe nach unerreichbarer Arbeitsstelle).
- `node --test sandbox-web/water-station-access.test.mjs`: **6/6** bisherige Nachbartests bestanden.
- `node --test sandbox-web/garden.test.mjs sandbox-web/household-procurement.test.mjs sandbox-web/action-recovery.test.mjs`: **10/10** betroffene bestehende Tests bestanden.
- `node scripts/verify-long-run.mjs --minutes 6 --seeds 17 --chunk-minutes 6`: **bestanden**, 73 journalisierte Ereignisse, Replay-Audit und Cold-Reopen.

## Grenzen / Nächster Schritt

Dies ist eine **regelbasierte, verifizierte Auftragsalternative** und noch kein universeller Planner oder „denkender“ KI-Agent. Insbesondere wird ein abgelehnter Einkaufsversuch noch nicht als eigenes gescheitertes Ereignis journalisiert; nur autorisierte, ausgeführte Aktionen bilden die persistente Wahrheit. Der kurze Weltlauf beweist auch noch keine wiederholte Tagesversorgung, keinen generellen Mehrtage-Erfolg und keine echte Provider-End-to-End-Integration. Die volle Test-Suite und der 72-Stunden-Langlauf wurden **bewusst nicht** ausgeführt.

Empfehlung: Als nächstes das vorhandene Intent-Feedback (`ACTIVE`/`FAILED`/`CONFIRMED`) mit **konkreten Aktionsausgängen** aus Wasser-, Garten- und Haushaltsjournal verbinden, ohne unbestätigte Handlungen als ausgeführt zu melden.
